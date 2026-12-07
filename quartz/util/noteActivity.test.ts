import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import test from "node:test"
import {
  activityCalendar,
  activityDate,
  countCharacterChanges,
  readNoteActivity,
} from "./noteActivity"

test("activity uses Beijing dates at midnight, regardless of the build timezone", () => {
  assert.equal(activityDate(new Date("2026-12-06T15:59:59Z")), "2026-12-06")
  assert.equal(activityDate(new Date("2026-12-06T16:00:00Z")), "2026-12-07")
})

test("character changes handle Chinese, emoji, replacements and whitespace", () => {
  assert.deepEqual(countCharacterChanges("", "中文😀 abc"), { added: 6, deleted: 0 })
  assert.deepEqual(countCharacterChanges("学习网络😀", "学习系统😎"), { added: 3, deleted: 3 })
  assert.deepEqual(countCharacterChanges("甲乙丙", "甲丙"), { added: 0, deleted: 1 })
  assert.deepEqual(countCharacterChanges("甲 乙\n丙", "甲乙丙\n\t"), { added: 0, deleted: 0 })
})

test("calendar covers complete natural years, leap day and Sunday-first padding", () => {
  for (const [year, length] of [
    [2024, 366],
    [2025, 365],
    [2028, 366],
  ]) {
    const calendar = activityCalendar(new Map(), year, new Date("2029-01-01T00:00:00Z"))
    const days = calendar.days.filter((day) => day.inYear)
    assert.equal(days.length, length)
    assert.equal(calendar.days.length % 7, 0)
    assert.equal(new Date(`${calendar.days[0].date}T00:00:00Z`).getUTCDay(), 0)
    assert.equal(days[0].date, `${year}-01-01`)
    assert.equal(days.at(-1)?.date, `${year}-12-31`)
    assert.equal(
      days.some((day) => day.date.endsWith("02-29")),
      length === 366,
    )
  }
})

test("future days stay empty and padding never contributes to annual totals", () => {
  const changes = new Map([
    ["2025-12-31", { added: 99, deleted: 99 }],
    ["2026-01-01", { added: 4, deleted: 2 }],
    ["2026-12-31", { added: 99, deleted: 99 }],
  ])
  const calendar = activityCalendar(changes, 2026, new Date("2026-01-01T12:00:00+08:00"))
  assert.equal(calendar.total, 6)
  assert.equal(calendar.activeDays, 1)
  assert.equal(calendar.days.find((day) => day.date === "2026-12-31")?.future, true)
  assert.equal(calendar.days.find((day) => day.date === "2026-12-31")?.total, 0)
})

test("Git history measures characters across years and excludes unpushed or unpublished content", (t) => {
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
    write("README.md", "repository started before the first note")
    commit("2023-06-01T12:00:00+08:00")
    mkdirSync(path.join(root, "content"))
    const note = "content/中文 笔记.md"
    write(note, "甲乙")
    write("content/draft.md", "not published")
    write("content/image.png", "image")
    commit("2024-12-31T23:30:00+08:00")
    write(note, "甲乙丙")
    commit("2024-12-31T23:50:00+08:00")
    write(note, "甲丁丙")
    write("content/another.md", "AB")
    commit("2025-01-01T00:10:00+08:00")
    write(note, "甲丙")
    commit("2025-01-01T12:00:00+08:00")
    write(note, "甲 \n丙\n")
    commit("2025-01-02T12:00:00+08:00")
    git(["update-ref", "refs/remotes/origin/main", "HEAD"])
    write(note, "甲丙戊")
    commit("2026-12-06T12:00:00+08:00")
    write(note, "uncommitted change")
    write("content/local.md", "untracked")
    const files = [note, "content/another.md", "content/local.md"].map((file) =>
      path.join(root, file),
    )
    const now = new Date("2026-12-07T12:00:00+08:00")
    const local = readNoteActivity(path.join(root, "content"), files, now)
    assert.equal(local.available, true)
    assert.deepEqual(
      local.years.map((year) => year.year),
      [2023, 2024, 2025, 2026],
    )
    assert.equal(local.years[0].total, 0)
    assert.equal(local.years[1].total, 3)
    assert.equal(local.years[1].activeDays, 1)
    assert.equal(local.years[2].total, 5)
    assert.equal(local.years[2].added, 3)
    assert.equal(local.years[2].deleted, 2)
    assert.equal(local.years[2].activeDays, 1)
    assert.equal(local.years[3].total, 0)

    // Actions builds the exact pushed SHA even without a remote-tracking ref.
    process.env.GITHUB_ACTIONS = "true"
    process.env.GITHUB_SHA = git(["rev-parse", "HEAD"])
    git(["update-ref", "-d", "refs/remotes/origin/main"])
    const deployed = readNoteActivity(path.join(root, "content"), files, now)
    assert.equal(deployed.years[3].total, 1)
    assert.equal(deployed.years[3].days.find((day) => day.date === "2026-12-07")?.total, 0)

    delete process.env.GITHUB_ACTIONS
    const warn = t.mock.method(console, "warn", () => {})
    const missing = readNoteActivity(path.join(root, "content"), files, now)
    assert.equal(missing.available, false)
    assert.deepEqual(missing.years, [])
    assert.equal(warn.mock.callCount(), 1)
  } finally {
    if (previousActions === undefined) delete process.env.GITHUB_ACTIONS
    else process.env.GITHUB_ACTIONS = previousActions
    if (previousSha === undefined) delete process.env.GITHUB_SHA
    else process.env.GITHUB_SHA = previousSha
    rmSync(root, { recursive: true, force: true })
  }
})
