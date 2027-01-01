// Keep Quartz's search, reader mode, theme and explorer as the owners of their state.
document.addEventListener("nav", () => {
  const root = document.documentElement
  const page = document.querySelector<HTMLElement>("#quartz-root")
  if (!page?.querySelector(".maple-top")) return
  const mobile = matchMedia("(max-width: 760px)")
  const find = (selector: string) => page.querySelector<HTMLElement>(selector)
  const toc = find(".right .toc")
  const outlineList = find(".right .toc-content")
  const abort = new AbortController()
  const { signal } = abort
  let trigger: HTMLElement | null = null
  let menu: HTMLElement | null = null
  const preferences = ["compact", "quiet", "large", "nopeek", "latest"]
  for (const key of preferences)
    root.classList.toggle("maple-" + key, localStorage.getItem("maple." + key) === "1")
  if (toc instanceof HTMLDetailsElement) {
    toc.open = true
    root.classList.remove("maple-quiet")
  }
  function toggle(key: string) {
    const enabled = root.classList.toggle("maple-" + key)
    localStorage.setItem("maple." + key, enabled ? "1" : "0")
  }
  function setZoom(value: number) {
    const zoom = Math.min(130, Math.max(80, value || 100))
    root.style.setProperty("--maple-scale", String(zoom / 100))
    const reset = find('[data-action="reset"]')!
    reset.textContent = zoom + "%"
    reset.title = reset.ariaLabel = "恢复默认缩放"
    for (const [action, limit] of [
      ["in", 130],
      ["out", 80],
    ]) {
      find('[data-action="' + action + '"]')?.toggleAttribute("disabled", zoom === limit)
    }
    return zoom
  }
  let zoom = setZoom(Number(localStorage.getItem("maple.zoom")))
  function close() {
    if (toc && outlineList && menu?.contains(outlineList)) toc.append(outlineList)
    if (menu) menu.hidden = true
    trigger?.setAttribute("aria-expanded", "false")
    trigger = menu = null
  }
  function position() {
    if (!menu || !trigger) return
    const scale = zoom / 100
    const rect = trigger.getBoundingClientRect()
    const account = trigger.closest(".maple-user")
    const width = root.clientWidth / scale
    const height = window.innerHeight / scale
    menu.classList.toggle("maple-account", !!account)
    const x = account ? 10 : rect.left / scale
    const below = rect.bottom / scale + 4
    const top =
      account || (below + menu.offsetHeight > height - 6 && rect.top / scale > height / 2)
        ? rect.top / scale - menu.offsetHeight - 5
        : below
    menu.style.left = Math.max(5, Math.min(width - menu.offsetWidth - 6, x)) + "px"
    menu.style.top = Math.max(5, Math.min(height - menu.offsetHeight - 6, top)) + "px"
  }
  function outline(target: HTMLElement) {
    // Move the native list so the same links, folds and scroll tracking work in both views.
    if (outlineList) {
      target.replaceChildren(outlineList)
      return
    }
    target.replaceChildren()
    const headings = page!.querySelectorAll<HTMLElement>(
      ".center > article :is(h1,h2,h3)[id],.center > article > details > summary",
    )
    for (const h of headings) {
      const button = document.createElement("button")
      button.textContent = h.textContent?.trim() ?? ""
      button.style.paddingLeft = h.tagName === "H3" ? "22px" : "9px"
      button.onclick = () => {
        if (h.parentElement instanceof HTMLDetailsElement) h.parentElement.open = true
        h.scrollIntoView()
        close()
      }
      target.append(button)
    }
    if (!headings.length) target.textContent = "本页没有小标题"
  }
  const reader = () => root.getAttribute("reader-mode") === "on"
  const showLeft = () =>
    mobile.matches
      ? root.classList.contains("maple-drawer")
      : !root.classList.contains("maple-compact")
  function open(el: HTMLElement, next: HTMLElement) {
    if (next === menu) return close()
    const anchor = menu?.contains(el) ? trigger : el
    close()
    trigger = anchor
    menu = next
    if (menu.dataset.menu === "outline") outline(menu)
    const labels: Record<string, string> = {
      focus: reader() ? "退出专注" : "专注阅读",
      side: showLeft() ? "收起笔记库" : "展开笔记库",
      right: mobile.matches
        ? "跳至图谱"
        : root.classList.contains("maple-quiet")
          ? "展开右侧栏"
          : "收起右侧栏",
      theme: root.getAttribute("saved-theme") === "dark" ? "浅色模式" : "深色模式",
      size: root.classList.contains("maple-large") ? "标准字号" : "增大字号",
      peek: root.classList.contains("maple-nopeek") ? "开启链接预览" : "关闭链接预览",
    }
    for (const item of menu.querySelectorAll<HTMLElement>("button[data-action]")) {
      const label = labels[item.dataset.action!]
      const caption = item.querySelector("span")
      if (label && caption) caption.textContent = label
    }
    menu.hidden = false
    trigger?.setAttribute("aria-expanded", "true")
    position()
  }
  function dismissDrawer() {
    root.classList.remove("maple-drawer")
  }
  function click(e: MouseEvent) {
    const el = e.target as Element
    const button = el.closest<HTMLElement>("button[data-action]")
    if (!button) {
      if (!menu?.contains(el) || el.closest("a")) close()
      if (!el.closest(".left,.maple-menu,.maple-top")) dismissDrawer()
      return
    }
    const action = button.dataset.action!
    if (action === "outline" && toc && !mobile.matches) {
      close()
      if (reader()) find(".readermode")?.click()
      else root.classList.toggle("maple-quiet")
      return
    }
    const next = find('[data-menu="' + action + '"]')
    if (next) {
      open(button, next)
      if (e.detail === 0) next.querySelector<HTMLElement>("button,a")?.focus()
      return
    }
    if (["in", "out", "reset"].includes(action)) {
      zoom = setZoom(action === "reset" ? 100 : zoom + (action === "in" ? 10 : -10))
      localStorage.setItem("maple.zoom", String(zoom))
      position()
      return
    }
    close()
    if (["side", "right"].includes(action) && reader()) find(".readermode")?.click()
    switch (action) {
      case "section":
        button.setAttribute(
          "aria-expanded",
          String(button.getAttribute("aria-expanded") !== "true"),
        )
        break
      case "back":
        history.back()
        break
      case "forward":
        history.forward()
        break
      case "find":
        find(".search-button")?.click()
        break
      case "side":
        if (mobile.matches) root.classList.toggle("maple-drawer")
        else toggle("compact")
        break
      case "right":
        if (mobile.matches) {
          dismissDrawer()
          if (root.classList.contains("maple-quiet")) toggle("quiet")
          find(".right")?.scrollIntoView()
        } else toggle("quiet")
        break
      case "theme":
        find(".darkmode")?.click()
        break
      case "focus":
        dismissDrawer()
        find(".readermode")?.click()
        break
      case "size":
        toggle("large")
        break
      case "peek":
        toggle("nopeek")
        break
      case "latest":
      case "tree":
      case "fold":
        if ((action === "latest") !== root.classList.contains("maple-latest")) toggle("latest")
        if (action === "fold") {
          for (const icon of page!.querySelectorAll(
            ".folder-container:has(+ .open) .folder-icon",
          )) {
            icon.dispatchEvent(new MouseEvent("click", { bubbles: true }))
          }
        }
        break
    }
  }
  document.addEventListener("click", click, { signal })
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape") {
        if (menu) {
          trigger?.focus()
          close()
        } else if (!find(".search-container.active,.global-graph-outer.active")) dismissDrawer()
      }
      if ((e.metaKey || e.ctrlKey) && ["k", "g"].includes(e.key.toLowerCase())) close()
    },
    { signal, capture: true },
  )
  mobile.addEventListener(
    "change",
    () => {
      close()
      dismissDrawer()
    },
    { signal },
  )
  window.addEventListener("resize", position, { signal })
  window.addCleanup(() => {
    abort.abort()
    close()
    dismissDrawer()
  })
})
