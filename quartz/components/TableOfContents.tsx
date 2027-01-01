import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
import legacyStyle from "./styles/legacyToc.scss"
import modernStyle from "./styles/toc.scss"
import { classNames } from "../util/lang"

// @ts-ignore
import script from "./scripts/toc.inline"
import { i18n } from "../i18n"
import type { QuartzPluginData } from "../plugins/vfile"

interface Options {
  layout: "modern" | "legacy"
}

type Entry = NonNullable<QuartzPluginData["toc"]>[number]
type Branch = Entry & { children: Branch[] }

// Attach skipped heading levels to their nearest preceding parent.
function branches(entries: Entry[]) {
  const roots: Branch[] = []
  const stack: Branch[] = []
  for (const entry of entries) {
    while (stack.length && stack.at(-1)!.depth >= entry.depth) stack.pop()
    const node = { ...entry, children: [] }
    const siblings = stack.at(-1)?.children ?? roots
    siblings.push(node)
    stack.push(node)
  }
  return roots
}

function OutlineItem({ node }: { node: Branch }) {
  const link = (
    <a href={"#" + node.slug} data-for={node.slug} title={node.text}>
      {node.text}
    </a>
  )
  return (
    <li>
      {node.children.length ? (
        <details open>
          <summary>{link}</summary>
          <ul>
            {node.children.map((child) => (
              <OutlineItem key={child.slug} node={child} />
            ))}
          </ul>
        </details>
      ) : (
        link
      )}
    </li>
  )
}

export default ((opts?: Partial<Options>) => {
  const layout = opts?.layout ?? "modern"
  const TableOfContents: QuartzComponent = ({ fileData, displayClass, cfg }) => {
    const title = i18n(cfg.locale).components.tableOfContents.title
    return (
      <details class={classNames(displayClass, "toc")} open={!fileData.collapseToc}>
        <summary class="toc-header">
          <h3>{title}</h3>
        </summary>
        <ul class="toc-content" aria-label={title}>
          {!fileData.toc?.length && (
            <li class="empty-outline">
              <strong>{fileData.frontmatter?.title}</strong>
              <div>暂无章节</div>
            </li>
          )}
          {branches(fileData.toc ?? []).map((node) => (
            <OutlineItem key={node.slug} node={node} />
          ))}
        </ul>
      </details>
    )
  }

  TableOfContents.css = modernStyle
  TableOfContents.afterDOMLoaded = script

  const LegacyTableOfContents: QuartzComponent = ({ fileData, cfg }: QuartzComponentProps) => {
    if (!fileData.toc) {
      return null
    }
    return (
      <details class="toc" open={!fileData.collapseToc}>
        <summary>
          <h3>{i18n(cfg.locale).components.tableOfContents.title}</h3>
        </summary>
        <ul>
          {fileData.toc.map((tocEntry) => (
            <li key={tocEntry.slug} class={`depth-${tocEntry.depth}`}>
              <a href={`#${tocEntry.slug}`} data-for={tocEntry.slug}>
                {tocEntry.text}
              </a>
            </li>
          ))}
        </ul>
      </details>
    )
  }
  LegacyTableOfContents.css = legacyStyle

  return layout === "modern" ? TableOfContents : LegacyTableOfContents
}) satisfies QuartzComponentConstructor
