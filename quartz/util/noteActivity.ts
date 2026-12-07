import { execFileSync } from "node:child_process"
import { realpathSync } from "node:fs"
import path from "node:path"
import { diffChars } from "diff"

const dayMs = 24 * 60 * 60 * 1000

// Keep the calendar identical on Windows and GitHub's UTC runners.
export function activityDate(date: Date): string {
  return new Date(date.getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

export interface CharacterChange {
  added: number
  deleted: number
}

export interface ActivityDay extends CharacterChange {
  date: string
  total: number
  inYear: boolean
  future: boolean
}

export interface ActivityYear extends CharacterChange {
  year: number
  days: ActivityDay[]
  total: number
  activeDays: number
}

export interface NoteActivity {
  years: ActivityYear[]
  available: boolean
}

// Compare Unicode code points, not bytes or changed lines. Rewrapping alone
// does not increase activity because whitespace is removed before comparison.
export function countCharacterChanges(before: string, after: string): CharacterChange {
  const result = { added: 0, deleted: 0 }
  for (const change of diffChars(before.replace(/\s/gu, ""), after.replace(/\s/gu, ""))) {
    if (change.added) result.added += change.count
    if (change.removed) result.deleted += change.count
  }
  return result
}

export function activityCalendar(
  changes: Map<string, CharacterChange>,
  year: number,
  now = new Date(),
): ActivityYear {
  const start = Date.UTC(year, 0, 1)
  const end = Date.UTC(year, 11, 31)
  const today = activityDate(now)
  const gridStart = start - new Date(start).getUTCDay() * dayMs
  const gridEnd = end + (6 - new Date(end).getUTCDay()) * dayMs
  const days: ActivityDay[] = []
  for (let time = gridStart; time <= gridEnd; time += dayMs) {
    const date = new Date(time).toISOString().slice(0, 10)
    const inYear = time >= start && time <= end
    const future = date > today
    const { added, deleted } =
      inYear && !future ? (changes.get(date) ?? { added: 0, deleted: 0 }) : { added: 0, deleted: 0 }
    days.push({ date, added, deleted, total: added + deleted, inYear, future })
  }
  const added = days.reduce((total, day) => total + day.added, 0)
  const deleted = days.reduce((total, day) => total + day.deleted, 0)
  return {
    year,
    days,
    added,
    deleted,
    total: added + deleted,
    activeDays: days.filter((day) => day.total > 0).length,
  }
}

export function readNoteActivity(
  directory: string,
  publishedPaths: string[],
  now = new Date(),
): NoteActivity {
  try {
    const git = (args: string[]) =>
      execFileSync("git", args, {
        cwd: directory,
        encoding: "utf8",
        maxBuffer: 64 * 1024 * 1024,
        stdio: ["ignore", "pipe", "pipe"],
      })
    const root = realpathSync(git(["rev-parse", "--show-toplevel"]).trim())
    // Never use local HEAD or working-tree timestamps as published activity.
    const revision =
      process.env.GITHUB_ACTIONS === "true" && process.env.GITHUB_SHA
        ? process.env.GITHUB_SHA
        : "refs/remotes/origin/main"
    git(["rev-parse", "--verify", `${revision}^{commit}`])
    if (git(["rev-parse", "--is-shallow-repository"]).trim() === "true") {
      throw new Error("完整统计需要完整的 Git 历史（fetch-depth: 0）")
    }
    const paths = publishedPaths
      .filter((fp) => fp.endsWith(".md"))
      .map(
        (fp) => `:(top,literal)${path.relative(root, realpathSync(fp)).split(path.sep).join("/")}`,
      )
    if (paths.length === 0) return { years: [], available: true }
    // Count merged content once on the mainline. Git finds changed hunks;
    // Unicode-aware JS then measures additions and deletions within each hunk.
    const log = git([
      "log",
      "--first-parent",
      "--root",
      "--diff-merges=first-parent",
      "--no-renames",
      "--diff-filter=AMD",
      "--no-color",
      "--no-ext-diff",
      "--no-textconv",
      "--format=%x00commit:%ct%x00",
      "--patch",
      "--unified=0",
      revision,
      "--",
      ...paths,
    ])
    const changes = new Map<string, CharacterChange>()
    const currentYear = Number(activityDate(now).slice(0, 4))
    const commitYears = git(["log", "--first-parent", "--format=%ct", revision])
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((timestamp) => Number(activityDate(new Date(Number(timestamp) * 1000)).slice(0, 4)))
    const firstYear = Math.min(currentYear, ...commitYears)
    let date = ""
    for (const token of log.split("\0")) {
      const value = token.replace(/^\n/, "")
      if (/^commit:\d+$/.test(value)) {
        date = activityDate(new Date(Number(value.slice(7)) * 1000))
        continue
      }
      if (!date) continue
      let before = ""
      let after = ""
      let inHunk = false
      const flush = () => {
        const delta = countCharacterChanges(before, after)
        const total = changes.get(date) ?? { added: 0, deleted: 0 }
        total.added += delta.added
        total.deleted += delta.deleted
        changes.set(date, total)
        before = after = ""
      }
      for (const line of value.split(/\r?\n/)) {
        if (line.startsWith("diff --git ") || line.startsWith("@@ ")) {
          flush()
          inHunk = line.startsWith("@@ ")
        } else if (inHunk && line.startsWith("-")) {
          before += line.slice(1) + "\n"
        } else if (inHunk && line.startsWith("+")) {
          after += line.slice(1) + "\n"
        }
      }
      flush()
    }
    return {
      years: Array.from({ length: currentYear - firstYear + 1 }, (_, index) =>
        activityCalendar(changes, firstYear + index, now),
      ),
      available: true,
    }
  } catch (error) {
    console.warn("[NoteActivity] 无法读取已推送的笔记历史，热力图将显示暂无数据。", error)
    return { years: [], available: false }
  }
}
