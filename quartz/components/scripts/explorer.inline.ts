import { FileTrieNode } from "../../util/fileTrie"
import { FullSlug, resolveRelative, simplifySlug } from "../../util/path"
import { ContentDetails } from "../../plugins/emitters/contentIndex"

type MaybeHTMLElement = HTMLElement | undefined

interface ParsedOptions {
  folderClickBehavior: "collapse" | "link"
  folderDefaultState: "collapsed" | "open"
  useSavedState: boolean
  sortFn: (a: FileTrieNode, b: FileTrieNode) => number
  filterFn: (node: FileTrieNode) => boolean
  mapFn: (node: FileTrieNode) => void
  order: "sort" | "filter" | "map"[]
}

type FolderState = {
  path: string
  collapsed: boolean
}

let currentExplorerState: Array<FolderState>
function toggleExplorer(this: HTMLElement) {
  const nearestExplorer = this.closest(".explorer") as HTMLElement
  if (!nearestExplorer) return
  const explorerCollapsed = nearestExplorer.classList.toggle("collapsed")
  nearestExplorer.setAttribute(
    "aria-expanded",
    nearestExplorer.getAttribute("aria-expanded") === "true" ? "false" : "true",
  )

  if (!explorerCollapsed) {
    // Stop <html> from being scrollable when mobile explorer is open
    document.documentElement.classList.add("mobile-no-scroll")
  } else {
    document.documentElement.classList.remove("mobile-no-scroll")
  }
}

function toggleFolder(evt: MouseEvent) {
  evt.stopPropagation()
  const target = evt.target as MaybeHTMLElement
  if (!target) return

  const folderContainer = target.closest<HTMLElement>(".folder-container")
  if (!folderContainer) return
  const childFolderContainer = folderContainer.nextElementSibling as MaybeHTMLElement
  if (!childFolderContainer) return

  childFolderContainer.classList.toggle("open")

  // Collapse folder container
  const isCollapsed = !childFolderContainer.classList.contains("open")
  folderContainer.querySelector(".folder-icon")?.setAttribute("aria-expanded", String(!isCollapsed))
  setFolderState(childFolderContainer, isCollapsed)

  const currentFolderState = currentExplorerState.find(
    (item) => item.path === folderContainer.dataset.folderpath,
  )
  if (currentFolderState) {
    currentFolderState.collapsed = isCollapsed
  } else {
    currentExplorerState.push({
      path: folderContainer.dataset.folderpath as FullSlug,
      collapsed: isCollapsed,
    })
  }

  if (folderContainer.closest('[data-savestate="true"]')) {
    localStorage.setItem("fileTree", JSON.stringify(currentExplorerState))
  }
}

function createFileNode(currentSlug: FullSlug, node: FileTrieNode): HTMLLIElement {
  const template = document.getElementById("template-file") as HTMLTemplateElement
  const clone = template.content.cloneNode(true) as DocumentFragment
  const li = clone.querySelector("li") as HTMLLIElement
  const a = li.querySelector("a") as HTMLAnchorElement
  a.href = resolveRelative(currentSlug, node.slug)
  a.dataset.for = node.slug
  a.textContent = node.displayName
  a.title = node.displayName

  if (currentSlug === node.slug) {
    a.classList.add("active")
  }

  return li
}

function createFolderNode(
  currentSlug: FullSlug,
  node: FileTrieNode,
  opts: ParsedOptions,
): HTMLLIElement {
  const template = document.getElementById("template-folder") as HTMLTemplateElement
  const clone = template.content.cloneNode(true) as DocumentFragment
  const li = clone.querySelector("li") as HTMLLIElement
  const folderContainer = li.querySelector(".folder-container") as HTMLElement
  const titleContainer = folderContainer.querySelector("div") as HTMLElement
  const folderOuter = li.querySelector(".folder-outer") as HTMLElement
  const ul = folderOuter.querySelector("ul") as HTMLUListElement

  const folderPath = node.slug
  folderContainer.dataset.folderpath = folderPath

  if (currentSlug === folderPath) {
    folderContainer.classList.add("active")
  }

  if (opts.folderClickBehavior === "link") {
    // Replace button with link for link behavior
    const button = titleContainer.querySelector(".folder-button") as HTMLElement
    const a = document.createElement("a")
    a.href = resolveRelative(currentSlug, folderPath)
    a.dataset.for = folderPath
    a.className = "folder-title"
    a.textContent = node.displayName
    button.replaceWith(a)
  } else {
    const span = titleContainer.querySelector(".folder-title") as HTMLElement
    span.textContent = node.displayName
  }

  // if the saved state is collapsed or the default state is collapsed
  const isCollapsed =
    currentExplorerState.find((item) => item.path === folderPath)?.collapsed ??
    opts.folderDefaultState === "collapsed"

  // if this folder is a prefix of the current path we
  // want to open it anyways
  const simpleFolderPath = simplifySlug(folderPath)
  const folderIsPrefixOfCurrentSlug =
    currentSlug === folderPath ||
    currentSlug.startsWith(
      simpleFolderPath.endsWith("/") ? simpleFolderPath : simpleFolderPath + "/",
    )

  if (!isCollapsed || folderIsPrefixOfCurrentSlug) {
    folderOuter.classList.add("open")
  }
  const icon = folderContainer.querySelector(".folder-icon")!
  icon.setAttribute("role", "button")
  icon.setAttribute("tabindex", "0")
  icon.setAttribute("aria-label", "展开或折叠" + node.displayName)
  icon.setAttribute("aria-expanded", String(folderOuter.classList.contains("open")))
  if (!opts.useSavedState && !folderIsPrefixOfCurrentSlug) {
    let timer: number | undefined
    const cancel = () => window.clearTimeout(timer)
    function schedule(open: boolean) {
      cancel()
      timer = window.setTimeout(
        () => {
          const tree = li.closest<HTMLElement>(".explorer-ul")
          if (!tree || tree.classList.contains("scrolling")) return
          if (
            open
              ? !folderContainer.matches(":hover")
              : li.matches(":hover, :focus-within:has(:focus-visible)")
          )
            return
          if (folderOuter.classList.contains("open") === open) return
          folderOuter.classList.toggle("open", open)
          icon.setAttribute("aria-expanded", String(open))
          if (open) {
            // Wait for the first rows to exist before revealing them.
            timer = window.setTimeout(() => {
              if (!li.matches(":hover") || tree.classList.contains("scrolling")) return
              const bounds = tree.getBoundingClientRect()
              const row = folderContainer.getBoundingClientRect()
              const reveal = Math.min(folderOuter.getBoundingClientRect().height, row.height * 2)
              const delta = Math.min(row.top - bounds.top, row.bottom + reveal - bounds.bottom)
              if (delta > 0) tree.scrollTop += (delta * tree.clientHeight) / bounds.height
            }, 220)
          }
        },
        open ? 120 : 300,
      )
    }
    li.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "mouse") cancel()
    })
    folderContainer.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "mouse" && !folderOuter.classList.contains("open")) schedule(true)
    })
    li.addEventListener("pointerleave", (e) => {
      if (e.pointerType === "mouse") schedule(false)
    })
    folderContainer.addEventListener("click", cancel, true)
    li.addEventListener("resume-hover", () => schedule(li.matches(":hover")))
    window.addCleanup(cancel)
  }
  icon.addEventListener("keydown", (event) => {
    const e = event as KeyboardEvent
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault()
      icon.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    }
  })

  for (const child of node.children) {
    const childNode = child.isFolder
      ? createFolderNode(currentSlug, child, opts)
      : createFileNode(currentSlug, child)
    ul.appendChild(childNode)
  }

  return li
}

// Keep only geometry across SPA swaps, never references to the old tree.
let selectedRow: { top: number; left: number; width: number; folder?: string } | undefined
function rowGeometry(row: HTMLElement) {
  const rect = row.getBoundingClientRect()
  return {
    top: rect.top,
    left: rect.left,
    width: rect.width,
    folder:
      row.closest(".folder-outer")?.previousElementSibling?.getAttribute("data-folderpath") ??
      undefined,
  }
}

function animateTree(tree: HTMLElement) {
  const controller = new AbortController()
  const { signal } = controller
  const motion = matchMedia("(prefers-reduced-motion: no-preference)")
  function slide(row: HTMLElement, from: typeof selectedRow, selected: boolean) {
    const item = row.parentElement!
    if (!motion.matches || !from) return
    const to = rowGeometry(row)
    if (!to.width || !from.width) return
    const nearby = (!selected || from.folder === to.folder) && Math.abs(from.top - to.top) < 180
    const scale = row.offsetWidth / to.width
    const start = nearby
      ? {
          transform: `translate(${(from.left - to.left) * scale}px,${(from.top - to.top) * scale}px) scaleX(${from.width / to.width})`,
        }
      : { opacity: 0 }
    item.animate([start, { transform: "none", opacity: 1 }], {
      duration: selected ? 190 : 110,
      easing: "cubic-bezier(.22,1,.36,1)",
      pseudoElement: "::before",
    })
  }
  const current = tree.querySelector<HTMLElement>(".active")
  if (current) slide(current, selectedRow, true)
  selectedRow = undefined
  let mouse = false
  let previous: HTMLElement | null = null
  let hoverTimer = 0,
    scrollTimer = 0,
    fadeTimer = 0
  let preview: string | undefined
  function highlight(id?: string) {
    if (preview === id) return
    preview = id
    tree.dispatchEvent(new CustomEvent("maple-note-hover", { bubbles: true, detail: id ?? null }))
  }
  function hover(row: HTMLElement | null) {
    if (previous === row) return
    window.clearTimeout(hoverTimer)
    if (row && !row.classList.contains("active") && previous)
      slide(row, rowGeometry(previous), false)
    previous = row
    if (row?.dataset.for && motion.matches)
      hoverTimer = window.setTimeout(() => highlight(row.dataset.for), 120)
    else highlight()
  }
  tree.addEventListener(
    "pointerover",
    (e) => {
      mouse = e.pointerType === "mouse"
      if (mouse && !tree.classList.contains("scrolling"))
        hover((e.target as Element).closest<HTMLElement>(".folder-container,li > a"))
    },
    { signal },
  )
  tree.addEventListener("pointerleave", () => hover(null), { signal })
  tree.addEventListener(
    "scroll",
    () => {
      tree.classList.add("scrolling", "show-thumb")
      hover(null)
      window.clearTimeout(scrollTimer)
      window.clearTimeout(fadeTimer)
      scrollTimer = window.setTimeout(() => {
        tree.classList.remove("scrolling")
        if (!mouse) return
        tree
          .querySelectorAll(
            ".folder-container:hover, li:not(:hover) > .folder-container:has(+ .open)",
          )
          .forEach((row) => row.parentElement?.dispatchEvent(new Event("resume-hover")))
        hover(tree.querySelector("li > a:hover"))
      }, 150)
      fadeTimer = window.setTimeout(() => tree.classList.remove("show-thumb"), 600)
    },
    { signal, passive: true },
  )
  window.addCleanup(() => {
    controller.abort()
    for (const timer of [hoverTimer, scrollTimer, fadeTimer]) window.clearTimeout(timer)
  })
}

async function setupExplorer(currentSlug: FullSlug) {
  const allExplorers = document.querySelectorAll("div.explorer") as NodeListOf<HTMLElement>

  for (const explorer of allExplorers) {
    const dataFns = JSON.parse(explorer.dataset.dataFns || "{}")
    const opts: ParsedOptions = {
      folderClickBehavior: (explorer.dataset.behavior || "collapse") as "collapse" | "link",
      folderDefaultState: (explorer.dataset.collapsed || "collapsed") as "collapsed" | "open",
      useSavedState: explorer.dataset.savestate === "true",
      order: dataFns.order || ["filter", "map", "sort"],
      sortFn: new Function("return " + (dataFns.sortFn || "undefined"))(),
      filterFn: new Function("return " + (dataFns.filterFn || "undefined"))(),
      mapFn: new Function("return " + (dataFns.mapFn || "undefined"))(),
    }

    // Get folder state from local storage
    const storageTree = localStorage.getItem("fileTree")
    const serializedExplorerState = storageTree && opts.useSavedState ? JSON.parse(storageTree) : []
    const oldIndex = new Map<string, boolean>(
      serializedExplorerState.map((entry: FolderState) => [entry.path, entry.collapsed]),
    )
    if (currentSlug === "index" && !storageTree) {
      for (const folder of JSON.parse(explorer.dataset.initialFolders ?? "[]")) {
        oldIndex.set(folder, false)
      }
    }

    const data = await fetchData
    const entries = [...Object.entries(data)] as [FullSlug, ContentDetails][]
    const trie = FileTrieNode.fromEntries(entries)

    // Apply functions in order
    for (const fn of opts.order) {
      switch (fn) {
        case "filter":
          if (opts.filterFn) trie.filter(opts.filterFn)
          break
        case "map":
          if (opts.mapFn) trie.map(opts.mapFn)
          break
        case "sort":
          if (opts.sortFn) trie.sort(opts.sortFn)
          break
      }
    }

    // Get folder paths for state management
    const folderPaths = trie.getFolderPaths()
    currentExplorerState = folderPaths.map((path) => {
      const previousState = oldIndex.get(path)
      return {
        path,
        collapsed:
          previousState === undefined ? opts.folderDefaultState === "collapsed" : previousState,
      }
    })

    const explorerUl = explorer.querySelector(".explorer-ul")
    if (!explorerUl) continue

    // Create and insert new content
    const fragment = document.createDocumentFragment()
    for (const child of trie.children) {
      const node = child.isFolder
        ? createFolderNode(currentSlug, child, opts)
        : createFileNode(currentSlug, child)

      fragment.appendChild(node)
    }
    explorerUl.insertBefore(fragment, explorerUl.firstChild)

    // restore explorer scrollTop position if it exists
    const scrollTop = sessionStorage.getItem("explorerScrollTop")
    if (scrollTop && opts.useSavedState) {
      explorerUl.scrollTop = parseInt(scrollTop)
    } else {
      // try to scroll to the active element if it exists
      const activeElement = explorerUl.querySelector(".active")
      if (activeElement) {
        activeElement.scrollIntoView({ block: "nearest" })
      }
    }

    if (explorerUl instanceof HTMLElement) animateTree(explorerUl)

    // Set up event handlers
    const explorerButtons = explorer.getElementsByClassName(
      "explorer-toggle",
    ) as HTMLCollectionOf<HTMLElement>
    for (const button of explorerButtons) {
      button.addEventListener("click", toggleExplorer)
      window.addCleanup(() => button.removeEventListener("click", toggleExplorer))
    }

    // Set up folder click handlers
    if (opts.folderClickBehavior === "collapse") {
      const folderButtons = explorer.getElementsByClassName(
        "folder-button",
      ) as HTMLCollectionOf<HTMLElement>
      for (const button of folderButtons) {
        button.addEventListener("click", toggleFolder)
        window.addCleanup(() => button.removeEventListener("click", toggleFolder))
      }
    }

    const folderIcons = explorer.getElementsByClassName(
      "folder-icon",
    ) as HTMLCollectionOf<HTMLElement>
    for (const icon of folderIcons) {
      icon.addEventListener("click", toggleFolder)
      window.addCleanup(() => icon.removeEventListener("click", toggleFolder))
    }
  }
}

document.addEventListener("prenav", async () => {
  // save explorer scrollTop position
  const explorer = document.querySelector(".explorer-ul")
  if (!explorer) return
  const active = explorer.querySelector<HTMLElement>(".active")
  selectedRow = active ? rowGeometry(active) : undefined
  sessionStorage.setItem("explorerScrollTop", explorer.scrollTop.toString())
})

document.addEventListener("nav", async (e: CustomEventMap["nav"]) => {
  const currentSlug = e.detail.url
  await setupExplorer(currentSlug)

  // if mobile hamburger is visible, collapse by default
  for (const explorer of document.getElementsByClassName("explorer")) {
    const mobileExplorer = explorer.querySelector(".mobile-explorer")
    if (!mobileExplorer) return

    if (mobileExplorer.checkVisibility()) {
      explorer.classList.add("collapsed")
      explorer.setAttribute("aria-expanded", "false")

      // Allow <html> to be scrollable when mobile explorer is collapsed
      document.documentElement.classList.remove("mobile-no-scroll")
    }

    mobileExplorer.classList.remove("hide-until-loaded")
  }
})

window.addEventListener("resize", function () {
  // Desktop explorer opens by default, and it stays open when the window is resized
  // to mobile screen size. Applies `no-scroll` to <html> in this edge case.
  const explorer = document.querySelector(".explorer")
  if (explorer && !explorer.classList.contains("collapsed")) {
    document.documentElement.classList.add("mobile-no-scroll")
    return
  }
})

function setFolderState(folderElement: HTMLElement, collapsed: boolean) {
  return collapsed ? folderElement.classList.remove("open") : folderElement.classList.add("open")
}
