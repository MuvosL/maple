import { PageLayout, SharedLayout } from "./quartz/cfg"
import * as Component from "./quartz/components"
import { Desktop, Library, Profile } from "./quartz/components/Desktop"

export const sharedPageComponents: SharedLayout = {
  head: Component.Head(),
  header: [Desktop],
  afterBody: [
    Component.ConditionalRender({
      component: Component.Backlinks(),
      condition: ({ fileData }) =>
        fileData.slug !== "index" &&
        !fileData.slug?.endsWith("/index") &&
        !fileData.slug?.startsWith("tags/"),
    }),
    Component.Feedback({ repo: "MuvosL/maple" }),
  ],
  footer: Component.Footer({ links: { GitHub: "https://github.com/MuvosL/maple" } }),
}

const left = [
  Library,
  Component.Search(),
  Component.Explorer({
    title: "笔记库",
    folderClickBehavior: "collapse",
    useSavedState: false,
    order: ["filter", "sort", "map"],
    // These functions are serialized and executed in the browser.
    filterFn: (node) => node.slugSegment !== "tags" && node.slug !== "index",
    mapFn: (node) => {
      if (node.isFolder) {
        const name = node.displayName.replace(/^\d+_/, "")
        node.displayName = name === "AI" ? "人工智能" : name === "书写" ? "阅读与写作" : name
      }
    },
  }),
  Profile,
  Component.Darkmode(),
  Component.ReaderMode(),
]

export const defaultContentPageLayout: PageLayout = {
  beforeBody: [
    Component.ConditionalRender({
      component: Component.Breadcrumbs(),
      condition: (page) => page.fileData.slug !== "index",
    }),
    Component.ArticleTitle(),
    Component.ContentMeta(),
    Component.TagList(),
  ],
  left: [
    ...left,
    Component.ConditionalRender({
      component: Component.Graph(),
      condition: ({ fileData }) => fileData.slug !== "index",
    }),
  ],
  right: [Component.TableOfContents()],
}

export const defaultListPageLayout: PageLayout = {
  beforeBody: [Component.Breadcrumbs(), Component.ArticleTitle(), Component.ContentMeta()],
  left,
  right: [],
}
