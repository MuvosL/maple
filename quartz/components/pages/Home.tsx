import { Root } from "hast"
import { ComponentChildren } from "preact"
import { QuartzComponent, QuartzComponentConstructor } from "../types"
import { htmlToJsx } from "../../util/jsx"
import { homeSections } from "../../util/homeSections"
import { concatenateResources } from "../../util/resources"
import GraphConstructor from "../Graph"
import NoteActivity from "../NoteActivity"
import { notes, recent } from "../Desktop"
import style from "../styles/home.scss"

const Graph = GraphConstructor({
  title: "星辰大海",
  localGraph: {
    depth: -1,
    labelsOnHoverOnly: true,
    showTags: false,
    scale: 1,
    fontSize: 0.75,
    repelForce: 0.32,
    linkDistance: 35,
    centerForce: 0.25,
    focusOnHover: true,
    initialZoom: 0.62,
  },
})
const Activity = NoteActivity()

export const HomeGraph: QuartzComponent = (props) => {
  const files = notes(props)
  const areas = new Set(files.map((f) => f.slug!.split("/")[0]))
  return (
    <div class="home-sidebar-graph">
      <Graph {...props} />
      <div class="maple-sea" aria-hidden="true">
        <svg
          viewBox="0 -13 160 51"
          fill="none"
          stroke="currentColor"
          stroke-width="0.9"
          stroke-linecap="round"
        >
          <path d="M1 21q23-5 50 0t50 0 58 0M41 28q18-3 37 0t47 0M64 34q15 2 32 0" />
          <g transform="translate(96 5) rotate(-13)">
            <path d="M6 14q22 8 25-7q1-5-3-7" stroke="#121d28" stroke-width="6" />
            <ellipse cx="8" cy="12" rx="15" ry="10" fill="#121d28" stroke="none" />
            <path
              d="M-14-4L-17-16-6-10Q-1-11 4-9L14-15 13-3Q21 11 0 11T-14-4"
              fill="#101b25"
              stroke="#526878"
            />
            <g stroke="#c2e8db" stroke-width="2.1">
              <circle cx="-7" cy="0" r="4.7" />
              <circle cx="6" cy="0" r="4.7" />
            </g>
            <path d="M-2 5h2M-13 4l-7 1m31 0 8 2" />
          </g>
        </svg>
      </div>
      <div class="maple-count">
        {files.length} 篇笔记　·　{areas.size} 个领域
      </div>
      <h3>最近耕耘</h3>
      {recent(props, 4)}
    </div>
  )
}
HomeGraph.css = Graph.css
HomeGraph.afterDOMLoaded = Graph.afterDOMLoaded

// The links still come from the resolved Markdown tree. Only shorten their labels here.
const labels: Record<string, string> = {
  "TCP-IP": "TCP/IP",
  DNS协议: "DNS",
  Linux基础: "Linux",
  MySQL学习笔记: "MySQL",
  "C++基础": "C++",
  java基础: "Java",
  python基础: "Python",
  Spring: "Spring",
  漏洞总结: "漏洞总结",
  读书笔记: "读书笔记",
  docker基础: "Docker",
  k8s基础: "Kubernetes",
  "信息安全概论-课程梳理与复习重点": "信息安全概论",
  ai概念浅知: "大模型",
  重新认识AI: "Agent",
  AI安全攻防实战全景: "AI 安全",
}
export default (() => {
  const Home: QuartzComponent = (props) => {
    const { fileData, tree } = props
    const root = tree as Root
    const sections = homeSections(root)
    const categories = sections.filter((s) => !/路线|约定/.test(s.title))
    const settings = fileData.frontmatter?.home as { cards?: Record<string, string> } | undefined
    const renderNodes = (children: Root["children"]) =>
      htmlToJsx(fileData.filePath!, { type: "root", children } as Root) as ComponentChildren
    const start = root.children.findIndex((n) => n.type === "element" && n.tagName === "h2")
    const links = categories
      .flatMap((s) => s.links)
      .map((link) => {
        const name = link.href.split("/").pop()!
        return { ...link, label: labels[name] ?? link.title, featured: name in labels }
      })
    const route = (names: string[]) => {
      const items = names
        .map((n) => links.find((l) => l.label === n))
        .filter((l) => l !== undefined)
      return (
        items.length > 1 && (
          <div class="maple-route">
            {items.map((l, i) => (
              <>
                {i > 0 && <span>→</span>}
                <a class="internal" href={l.href}>
                  {l.label}
                </a>
              </>
            ))}
          </div>
        )
      )
    }
    return (
      <article class="popover-hint home-panels">
        <img
          class="home-cover"
          src="./static/home-fireworks.jpg"
          width="736"
          decoding="async"
          alt="烟花映亮夜空，朋友们围在书桌前合影"
        />
        <div class="home-intro">
          {renderNodes(root.children.slice(0, start < 0 ? undefined : start))}
        </div>
        {categories.map((section) => {
          const folder = section.links.find((l) => l.href.startsWith("./"))?.href.split("/")[1]
          const targets = links.filter((link) => section.links.some((l) => l.href === link.href))
          const featured = targets.filter((l) => l.featured)
          return (
            <section class="maple-topic" key={section.id}>
              <h2 id={section.id}>
                {folder ? <a href={"./" + folder + "/"}>{section.title}</a> : section.title}
              </h2>
              <div>
                {(featured.length ? featured : targets.slice(0, 3)).map((link) => (
                  <a class="internal" href={link.href} title={link.title}>
                    {link.label}
                  </a>
                ))}
              </div>
              <details>
                <summary title="全部条目" aria-label={section.title + "全部条目"}>
                  ⌄
                </summary>
                {settings?.cards?.[section.title] && <p>{settings.cards[section.title]}</p>}
                {renderNodes(section.nodes)}
              </details>
            </section>
          )
        })}
        <Activity {...props} />
        <h2 id="reading-paths">阅读路线</h2>
        {route(["Java", "Spring", "MySQL", "Docker"])}
        {route(["TCP/IP", "DNS", "信息安全概论"])}
        {sections
          .filter((s) => /路线|约定/.test(s.title))
          .map((s) => (
            <details class="maple-extra" key={s.id}>
              <summary id={s.id}>{s.title}</summary>
              {renderNodes(s.nodes)}
            </details>
          ))}
      </article>
    )
  }
  Home.css = concatenateResources(style, Activity.css)
  Home.afterDOMLoaded = Activity.afterDOMLoaded
  return Home
}) satisfies QuartzComponentConstructor
