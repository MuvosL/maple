import { Root } from "hast"
import { ComponentChildren } from "preact"
import { toString } from "hast-util-to-string"
import { QuartzComponent, QuartzComponentConstructor } from "../types"
import { htmlToJsx } from "../../util/jsx"
import { homeSections } from "../../util/homeSections"
import { pathToRoot } from "../../util/path"
import GraphConstructor from "../Graph"
import style from "../styles/home.scss"
// @ts-ignore
import script from "../scripts/home.inline"

const Graph = GraphConstructor({
  title: "星辰大海",
  enableGlobalGraph: false,
  localGraph: {
    viewportCanvas: true,
    enableNavigation: false,
    labelsOnHoverOnly: true,
    initialZoom: 3,
    depth: -1,
    showTags: false,
    scale: 1,
    fontSize: 0.75,
    repelForce: 0.65,
    linkDistance: 48,
    centerForce: 0.25,
    focusOnHover: true,
  },
})

export const HomeGraph: QuartzComponent = (props) => (
  <div class="home-sidebar-graph">
    <Graph {...props} />
  </div>
)
HomeGraph.css = Graph.css
HomeGraph.afterDOMLoaded = Graph.afterDOMLoaded

export default (() => {
  const Home: QuartzComponent = ({ fileData, tree }) => {
    const root = tree as Root
    const base = pathToRoot(fileData.slug!)
    const sections = homeSections(root)
    const categories = sections.filter((section) => !/路线|约定/.test(section.title))
    const otherSections = sections.filter((section) => /路线|约定/.test(section.title))
    const settings = fileData.frontmatter?.home as { cards?: Record<string, string> } | undefined
    const renderNodes = (nodes: Root["children"]) =>
      htmlToJsx(fileData.filePath!, { type: "root", children: nodes } as Root) as ComponentChildren
    const start = root.children.findIndex(
      (node) => node.type === "element" && node.tagName === "h2",
    )
    return (
      <article class="popover-hint home-panels">
        <div class="home-panel-intro">
          {renderNodes(start < 0 ? root.children : root.children.slice(0, start))}
        </div>
        <div class="home-panel-grid">
          {categories.map((section) => {
            const paragraph = section.nodes.find(
              (node) => node.type === "element" && node.tagName === "p",
            )
            const description =
              settings?.cards?.[section.title] ?? (paragraph ? toString(paragraph) : undefined)
            const firstPath = section.links
              .find((link) => link.href.startsWith("."))
              ?.href.split("/")
              .filter((part) => part && part !== ".")[0]
            const categoryHref = firstPath ? `${base}/${firstPath}/` : section.links[0]?.href
            const pending = /尚无正文|待补充/.test(section.nodes.map(toString).join(""))
            return (
              <section class="home-panel" key={section.id} aria-labelledby={section.id}>
                <div class="home-panel-heading">
                  <h2 id={section.id}>{section.title}</h2>
                  {categoryHref && (
                    <a
                      href={categoryHref}
                      aria-label={`浏览${section.title}`}
                      class="home-category-arrow"
                    >
                      ↗
                    </a>
                  )}
                </div>
                {description && <p class="home-panel-description">{description}</p>}
                <div class="home-panel-links">
                  {pending ? (
                    <span class="home-pending">待补充</span>
                  ) : (
                    section.links.slice(0, 4).map((link) => (
                      <a href={link.href} key={link.href}>
                        {link.title}
                      </a>
                    ))
                  )}
                </div>
                <details class="home-panel-details">
                  <summary>全部条目</summary>
                  <div>{renderNodes(section.nodes)}</div>
                </details>
              </section>
            )
          })}
        </div>
        {otherSections.map((section) => (
          <section class="home-panel home-panel-wide" key={section.id}>
            <h2 id={section.id}>{section.title}</h2>
            {renderNodes(section.nodes)}
          </section>
        ))}
      </article>
    )
  }
  Home.css = style
  Home.afterDOMLoaded = script
  return Home
}) satisfies QuartzComponentConstructor
