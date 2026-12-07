import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import test from "node:test"
import { activityCalendar, activityDate, readNoteActivity } from "./noteActivity"

test("activity uses Beijing dates at midnight, regardless of the build timezone", () => {
  assert.equal(activityDate(new Date("2026-12-06T15:59:59Z")), "2026-12-06")
  assert.equal(activityDate(new Date("2026-12-06T16:00:00Z")), "2026-12-07")
})

test("calendar has exactly 365 real days and pads complete Sunday-first weeks", () => {
  const days = activityCalendar(new Map(), new Date("2024-03-01T00:00:00Z"))
  assert.equal(days.filter((day) => day.inRange).length, 365)
  assert.equal(days.length % 7, 0)
  assert.equal(new Date(`${days[0].date}T00:00:00Z`).getUTCDay(), 0)
  assert.ok(days.some((day) => day.date === "2024-02-29" && day.inRange))
  assert.equal(days.filter((day) => day.inRange).at(-1)?.date, "2024-03-01")
})

test("Git statistics deduplicate daily notes and exclude unpushed commits and working-tree edits", () => {
  const root = mkdtempSync(path.join(os.tmpdir(), "maple-activity-"))
  const previousActions = process.env.GITHUB_ACTIONS
  const previousSha = process.env.GITHUB_SHA
  const git = (args: string[], date?: string) =>
    execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      env: { ...process.env, ...(date ? { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } : {}) },
      stdio: ["ignore", "pipe", "pipe"],
    }).trim()
  const write = (file: string, text: string) => writeFileSync(path.join(root, file), text)
  const commit = (date: string) => {
    git(["add", "."])
    git(["commit", "-m", "fixture"], date)
  }
  try {
    delete process.env.GITHUB_ACTIONS
    delete process.env.GITHUB_SHA
    git(["init", "-b", "main"])
    git(["config", "user.name", "Activity test"])
    git(["config", "user.email", "test@example.invalid"])
    mkdirSync(path.join(root, "content"))
    const note = "content/中文 笔记.md"
    write(note, "first")
    write("content/draft.md", "not published")
    write("content/image.png", "image")
    commit("2026-12-04T23:30:00+08:00")
    write(note, "second")
    commit("2026-12-04T23:50:00+08:00")
    write(note, "third")
    write("content/another.md", "another")
    commit("2026-12-05T00:10:00+08:00")
    git(["update-ref", "refs/remotes/origin/main", "HEAD"])
    write(note, "unpushed commit")
    commit("2026-12-06T12:00:00+08:00")
    write(note, "uncommitted change")
    write("content/local.md", "untracked")
    const files = [note, "content/another.md", "content/local.md"].map((file) =>
      path.join(root, file),
    )
    const now = new Date("2026-12-07T12:00:00+08:00")
    const local = readNoteActivity(path.join(root, "content"), files, now)
    assert.equal(local.available, true)
    assert.equal(local.total, 3)
    assert.equal(local.activeDays, 2)
    assert.equal(local.days.find((day) => day.date === "2026-12-04")?.count, 1)
    assert.equal(local.days.find((day) => day.date === "2026-12-05")?.count, 2)
    assert.equal(local.days.find((day) => day.date === "2026-12-06")?.count, 0)
    assert.equal(local.days.find((day) => day.date === "2026-12-07")?.count, 0)

    // In Actions, only the exact commit being deployed is used, even if the
    // remote-tracking branch is absent or points at an older commit.
    process.env.GITHUB_ACTIONS = "true"
    process.env.GITHUB_SHA = git(["rev-parse", "HEAD"])
    git(["update-ref", "-d", "refs/remotes/origin/main"])
    const deployed = readNoteActivity(path.join(root, "content"), files, now)
    assert.equal(deployed.total, 4)
    assert.equal(deployed.days.find((day) => day.date === "2026-12-07")?.count, 0)
  } finally {
    if (previousActions === undefined) delete process.env.GITHUB_ACTIONS
    else process.env.GITHUB_ACTIONS = previousActions
    if (previousSha === undefined) delete process.env.GITHUB_SHA
    else process.env.GITHUB_SHA = previousSha
    rmSync(root, { recursive: true, force: true })
  }
})
