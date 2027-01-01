document.addEventListener("nav", () => {
  const list = document.querySelector<HTMLElement>(".right .toc-content")
  const article = document.querySelector(".center > article")
  if (!list || !article) return

  // Only match article headings. Search and popovers may contain the same IDs.
  const headings = new Map(
    Array.from(article.querySelectorAll<HTMLElement>(":is(h1,h2,h3,h4,h5,h6)[id]"), (h) => [
      h.id,
      h,
    ]),
  )
  const entries = Array.from(list.querySelectorAll<HTMLAnchorElement>("a[data-for]")).flatMap(
    (link) => {
      const heading = headings.get(link.dataset.for!)
      return heading ? [{ heading, link }] : []
    },
  )
  if (!entries.length) return

  const pane = article.closest<HTMLElement>(".center")!
  const header = document.querySelector(".maple-head")
  let active: HTMLAnchorElement | undefined
  let frame = 0
  function follow() {
    if (!active || !list || !list.clientHeight) return
    // Never scroll the document when bringing an outline row into view.
    const bounds = list.getBoundingClientRect()
    const row = active.getBoundingClientRect()
    if (!row.height) return
    if (row.top < bounds.top || row.bottom > bounds.bottom) {
      list.scrollTop +=
        ((row.top - bounds.top + row.height / 2) * list.offsetHeight) / bounds.height -
        list.clientHeight / 2
    }
  }

  function update() {
    frame = 0
    const independent =
      pane.scrollHeight > pane.clientHeight && getComputedStyle(pane).overflowY === "auto"
    const line = independent
      ? pane.getBoundingClientRect().top + 24
      : (header?.getBoundingClientRect().bottom ?? 0) + 24
    let low = 0,
      high = entries.length
    while (low < high) {
      const mid = (low + high) >>> 1
      if (entries[mid].heading.getBoundingClientRect().top <= line) low = mid + 1
      else high = mid
    }
    const bottom = independent
      ? pane.scrollTop + pane.clientHeight >= pane.scrollHeight - 2
      : window.scrollY > 0 &&
        window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2
    const link = entries[bottom ? entries.length - 1 : Math.max(0, low - 1)].link
    if (active === link) return
    active?.removeAttribute("aria-current")
    active = link
    link.setAttribute("aria-current", "location")
    // Reveal a new chapter, but respect a manual fold until the section changes.
    for (
      let parent = link.parentElement;
      parent && parent !== list;
      parent = parent.parentElement
    ) {
      if (
        parent instanceof HTMLDetailsElement &&
        !parent.querySelector(":scope > summary")?.contains(link)
      )
        parent.open = true
    }
    follow()
  }
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update)
  }
  const abort = new AbortController()
  const { signal } = abort
  pane.addEventListener("scroll", schedule, { passive: true, signal })
  window.addEventListener("scroll", schedule, { passive: true, signal })
  window.addEventListener("resize", schedule, { signal })
  const observer = new ResizeObserver((changes) => {
    schedule()
    if (changes.some((entry) => entry.target === list)) follow()
  })
  observer.observe(article)
  observer.observe(list)

  list.addEventListener(
    "keydown",
    (event) => {
      if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return
      const target = event.target as HTMLElement
      const item = target.closest("li")
      if (!item) return
      const branch = item.querySelector<HTMLDetailsElement>(":scope > details")
      const links = Array.from(list.querySelectorAll<HTMLAnchorElement>("a")).filter(
        (a) => a.getClientRects().length,
      )
      const index = links.indexOf(item.querySelector("a")!)
      switch (event.key) {
        case "ArrowDown":
          links[index + 1]?.focus()
          break
        case "ArrowUp":
          links[index - 1]?.focus()
          break
        case "ArrowRight":
          if (branch && !branch.open) branch.open = true
          else if (branch) links[index + 1]?.focus()
          break
        case "ArrowLeft":
          if (branch?.open) branch.open = false
          else
            item.parentElement
              ?.closest("details")
              ?.querySelector<HTMLAnchorElement>(":scope > summary a")
              ?.focus()
          break
        default:
          return
      }
      event.preventDefault()
    },
    { signal },
  )
  update()
  window.addCleanup(() => {
    abort.abort()
    cancelAnimationFrame(frame)
    observer.disconnect()
  })
})
