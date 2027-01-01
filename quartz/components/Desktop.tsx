import { QuartzComponent, QuartzComponentProps } from "./types"
import { getDate } from "./Date"
import { byDateAndAlphabetical } from "./PageList"
import { pathToRoot, resolveRelative } from "../util/path"
// @ts-ignore
import script from "./scripts/desktop.inline"

const paths = {
  panel: "M6 4h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V7q0-3 3-3z M9 4v16",
  left: "M15 6l-6 6 6 6",
  next: "M9 6l6 6-6 6",
  down: "M6 9l6 6 6-6",
  search: "M18 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M16 15l5 6",
  fold: "M3 6h18M6 11h12M9 16h6",
  home: "M3 10l9-7 9 7v10h-6v-6H9v6H3z",
  folder: "M3 17V6q0-2 2-2h4l3 3h7q2 0 2 2v8q0 2-2 2H5q-2 0-2-2ZM3 10h18",
  right: "M6 4h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V7q0-3 3-3z M15 4v16",
  list: "M10 5h11M10 12h11M10 19h11M6.5 5a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 1 1 3.6 0M6.5 12a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 1 1 3.6 0M6.5 19a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 1 1 3.6 0",
  book: "M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14",
  tune: "M3 7h6m4 0h8M3 17h10m4 0h4M13 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
  moon: "M20.8 13.5A9 9 0 0 1 10.5 3.2 9 9 0 1 0 20.8 13.5Z",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
  help: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 5 2.2Q12 12.5 12 14m0 3v.3",
  keys: "M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM6 9h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M6 12h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M8 15.5h8",
  size: "M3 19 9 5l6 14M5 14h8m4-6h5m-2.5 0v11",
  eye: "M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  code: "M7 7 2 12l5 5M17 7l5 5-5 5M14 4l-4 16",
  external: "M6 18 18 6M8 6h10v10",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2",
  minus: "M5 12h14",
  plus: "M5 12h14M12 5v14",
}
function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      class="maple-icon"
      viewBox="0 0 24 24"
      stroke="currentColor"
      fill="none"
      stroke-linejoin="round"
      stroke-linecap="round"
      stroke-width="1.45"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  )
}

function control(action: string, label: string, name?: keyof typeof paths, menu = false) {
  return (
    <button
      type="button"
      data-action={action}
      title={label}
      aria-label={label}
      aria-expanded={menu ? false : undefined}
    >
      {name ? <Icon name={name} /> : label}
    </button>
  )
}
function row(action: string, label: string, name: keyof typeof paths, hint?: string) {
  return (
    <button type="button" data-action={action}>
      <Icon name={name} />
      <span>{label}</span>
      {hint && <small>{hint}</small>}
    </button>
  )
}
function avatar(base: string) {
  return <img width="19" height="19" src={base + "/static/maple-avatar.png"} alt="" />
}
export function notes({ allFiles, cfg }: QuartzComponentProps) {
  return allFiles
    .filter(
      (f) =>
        f.slug && f.slug !== "index" && !f.slug.endsWith("/index") && !f.slug.startsWith("tags/"),
    )
    .sort(byDateAndAlphabetical(cfg))
}
export function recent(props: QuartzComponentProps, limit?: number) {
  return notes(props)
    .slice(0, limit)
    .map((f) => {
      const date = getDate(props.cfg, f)
      const title = f.frontmatter?.title ?? f.slug
      return (
        <a class="maple-note" href={resolveRelative(props.fileData.slug!, f.slug!)} title={title}>
          <span>{title}</span>
          {date && (
            <time dateTime={date.toISOString()}>
              {date
                .toLocaleDateString("en-GB", {
                  month: "2-digit",
                  day: "2-digit",
                  timeZone: "Asia/Shanghai",
                })
                .split("/")
                .reverse()
                .join("/")}
            </time>
          )}
        </a>
      )
    })
}

export const Library: QuartzComponent = ({ fileData }) => (
  <div class="maple-library">
    <div class="maple-brand">
      <button data-action="page" aria-expanded="false">
        Maple
        <Icon name="down" />
      </button>
      {control("sort", "目录排列", "fold", true)}
    </div>
    <a
      class="maple-home"
      href={pathToRoot(fileData.slug!) + "/"}
      aria-current={fileData.slug === "index" ? "page" : undefined}
    >
      <Icon name="home" />
      首页
    </a>
  </div>
)
export const Profile: QuartzComponent = (props) => (
  <>
    <div class="maple-latest">
      <div>最近更新</div>
      {recent(props)}
    </div>
    <div class="maple-user">
      <button data-action="profile" aria-expanded="false">
        {avatar(pathToRoot(props.fileData.slug!))}Maple
      </button>
      <button data-action="theme" aria-label="切换明暗主题" title="切换明暗主题">
        <Icon name="moon" />
        <Icon name="sun" />
      </button>
      {control("prefs", "阅读偏好", "tune", true)}
    </div>
  </>
)

export const Desktop: QuartzComponent = (props) => {
  const { fileData, cfg } = props
  if (fileData.slug === "404") return null
  const base = pathToRoot(fileData.slug!)
  const home = (
    <a href={base + "/"}>
      <Icon name="home" />
      首页
    </a>
  )
  const find = row("find", "搜索笔记", "search", "Ctrl K")
  const theme = row("theme", "切换明暗主题", "moon")
  const focus = row("focus", "专注阅读", "book")
  const keys = row("keys", "键盘快捷键", "keys", "〉")
  const repo = (
    <a href="https://github.com/MuvosL/maple" target="_blank" rel="noopener noreferrer">
      <Icon name="code" />
      GitHub 仓库
      <small>
        <Icon name="external" />
      </small>
    </a>
  )
  const prefs = (
    <>
      {row("size", "增大字号", "size")}
      {row("peek", "关闭链接预览", "eye")}
      {theme}
    </>
  )
  const menus = {
    go: (
      <>
        {home}
        {find}
        <hr />
        {row("page", "最近更新", "clock", "〉")}
        <a href={base + "/tags/"}>
          <Icon name="list" />
          全部标签
        </a>
      </>
    ),
    view: (
      <>
        {row("side", "收起笔记库", "panel")}
        {row("right", "收起右侧栏", "right")}
        {row("outline", "本页目录", "list", "〉")}
        <hr />
        <div class="maple-zoom">
          缩放{control("out", "缩小", "minus")}
          {control("reset", "110%")}
          {control("in", "放大", "plus")}
        </div>
        <hr />
        {theme}
      </>
    ),
    reading: (
      <>
        {focus}
        {prefs}
      </>
    ),
    help: (
      <>
        {keys}
        {repo}
      </>
    ),
    page: (
      <>
        {home}
        <hr />
        <div class="maple-caption">最近更新</div>
        {recent(props, 5)}
      </>
    ),
    sort: (
      <>
        {row("tree", "按文件夹", "folder")}
        {row("latest", "最近更新", "clock")}
        <hr />
        {row("fold", "折叠全部", "fold")}
      </>
    ),
    profile: (
      <>
        <div class="maple-id">
          {avatar(base)}
          <div>
            Maple<small>{cfg.pageTitle}</small>
          </div>
        </div>
        <hr />
        {find}
        {focus}
        {theme}
        {row("prefs", "阅读偏好", "tune", "〉")}
        <hr />
        {keys}
        {repo}
      </>
    ),
    prefs,
    keys: (
      <>
        <div class="maple-caption">键盘快捷键</div>
        <hr />
        {[
          ["搜索笔记", "Ctrl K"],
          ["搜索标签", "Ctrl Shift K"],
          ["选择结果", "↑ ↓"],
          ["打开笔记", "Enter"],
          ["关闭浮层", "Esc"],
          ["全局图谱", "Ctrl G"],
        ].map(([text, key]) => (
          <div class="maple-key">
            {text}
            <small>{key}</small>
          </div>
        ))}
      </>
    ),
    outline: null,
  }
  return (
    <>
      <nav class="maple-top" aria-label="站点工具">
        {control("side", "切换笔记库", "panel")}
        {control("back", "后退", "left")}
        {control("forward", "前进", "next")}
        {control("go", "前往", undefined, true)}
        {control("view", "视图", undefined, true)}
        {control("reading", "阅读", undefined, true)}
        {control("help", "帮助", undefined, true)}
      </nav>
      <div class="maple-head">
        <button type="button" data-action="page" aria-expanded="false">
          <span>{fileData.frontmatter?.title || cfg.pageTitle}</span>
          <Icon name="down" />
        </button>
        {control("focus", "专注阅读", "book")}
        {control("outline", "本页目录", "list", true)}
        {control("right", "切换右侧栏", "right")}
      </div>
      {Object.entries(menus).map(([key, content]) => (
        <div class="maple-menu" data-menu={key} hidden>
          {content}
        </div>
      ))}
    </>
  )
}
Desktop.afterDOMLoaded = script
