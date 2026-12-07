import { execFileSync } from "node:child_process"
import { realpathSync } from "node:fs"
import path from "node:path"

const dayMs = 24 * 60 * 60 * 1000

// Use the same calendar on local Windows builds and GitHub's UTC runners.
export function activityDate(date: Date): string {
  return new Date(date.getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

export interface ActivityDay {
  date: string
  count: number
  inRange: boolean
}

export interface NoteActivity {
  days: ActivityDay[]
  total: number
  activeDays: number
  available: boolean
}

export function activityCalendar(
  counts: Map<string, Set<string>>,
  now = new Date(),
): ActivityDay[] {
  const end = new Date(`${activityDate(now)}T00:00:00Z`).getTime()
  const start = end - 364 * dayMs
  const gridStart = start - new Date(start).getUTCDay() * dayMs
  const gridEnd = end + (6 - new Date(end).getUTCDay()) * dayMs
  const days: ActivityDay[] = []
  for (let time = gridStart; time <= gridEnd; time += dayMs) {
    const date = new Date(time).toISOString().slice(0, 10)
    const inRange = time >= start && time <= end
    days.push({ date, count: inRange ? (counts.get(date)?.size ?? 0) : 0, inRange })
  }
  return days
}

export function readNoteActivity(
  directory: string,
  publishedPaths: string[],
  now = new Date(),
): NoteActivity {
  const counts = new Map<string, Set<string>>()
  let available = false
  try {
    const git = (args: string[]) =>
      execFileSync("git", args, {
        cwd: directory,
        encoding: "utf8",
        maxBuffer: 32 * 1024 * 1024,
        stdio: ["ignore", "pipe", "pipe"],
      })
    const root = realpathSync(git(["rev-parse", "--show-toplevel"]).trim())
    // CI builds the pushed commit. Local previews use the last known remote main,
    // never HEAD, so local commits and working-tree edits cannot add activity.
    const revision =
      process.env.GITHUB_ACTIONS === "true" && process.env.GITHUB_SHA
        ? process.env.GITHUB_SHA
        : "refs/remotes/origin/main"
    git(["rev-parse", "--verify", `${revision}^{commit}`])
    if (git(["rev-parse", "--is-shallow-repository"]).trim() === "true") {
      throw new Error("完整统计需要完整的 Git 历史（fetch-depth: 0）")
    }
    const relative = (fp: string) => path.relative(root, realpathSync(fp)).split(path.sep).join("/")
    const allowed = new Set(publishedPaths.map(relative))
    const contentPath = path.relative(root, realpathSync(directory)).split(path.sep).join("/")
    const log = git([
      "log",
      "--first-parent",
      "--root",
      "--diff-merges=first-parent",
      "--no-renames",
      "--diff-filter=AM",
      "--format=%x00commit:%ct%x00",
      "--name-only",
      "-z",
      revision,
      "--",
      `:(top,literal)${contentPath || "."}`,
    ])
    let date = ""
    for (const token of log.split("\0")) {
      const value = token.replace(/^\n/, "")
      if (/^commit:\d+$/.test(value)) {
        date = activityDate(new Date(Number(value.slice(7)) * 1000))
      } else if (date && value.endsWith(".md") && allowed.has(value)) {
        const files = counts.get(date) ?? new Set<string>()
        files.add(value)
        counts.set(date, files)
      }
    }
    available = true
  } catch (error) {
    console.warn("[NoteActivity] 无法读取已推送的笔记历史，热力图将显示暂无数据。", error)
  }
  const days = activityCalendar(counts, now)
  return {
    days,
    total: days.reduce((total, day) => total + day.count, 0),
    activeDays: days.filter((day) => day.count > 0).length,
    available,
  }
}
