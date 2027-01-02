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
  const panel = find(".left > .graph")
  if (panel) setupGraphPanel(panel, signal)
  const pane = find("#quartz-body > .center")
  if (toc && pane) setupReadingScale(pane, signal)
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
  const defaultZoom = 110
  function setZoom(value: number) {
    const zoom = Math.min(130, Math.max(80, value || defaultZoom))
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
  let shifts: Animation[] = []
  function toggleLibrary() {
    shifts.forEach((a) => a.cancel())
    // Avoid compositing a document-sized layer for long articles.
    const animateBody = pane && pane.scrollHeight < window.innerHeight * 3
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      toggle("compact")
      return
    }
    if (!animateBody) {
      toggle("compact")
      if (toc) shifts = [toc.animate([{ opacity: 0.75 }, { opacity: 1 }], { duration: 160 })]
      return
    }
    const items = Array.from(
      page!.querySelectorAll<HTMLElement>(
        ".center > article,.page-header > .popover-hint,.right > .toc",
      ),
    )
    const before = items.map((item) => item.getBoundingClientRect().left)
    toggle("compact")
    const shiftsX = items.map(
      (item, i) => ((before[i] - item.getBoundingClientRect().left) * 100) / zoom,
    )
    shifts = items.map((item, i) => {
      const dx = shiftsX[i]
      return item.animate([{ translate: dx + "px 0" }, { translate: "0 0" }], {
        duration: 220,
        easing: "cubic-bezier(.22,1,.36,1)",
      })
    })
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
    const next = find('[data-menu="' + action + '"]')
    if (next) {
      open(button, next)
      if (e.detail === 0) next.querySelector<HTMLElement>("button,a")?.focus()
      return
    }
    if (["in", "out", "reset"].includes(action)) {
      zoom = setZoom(action === "reset" ? defaultZoom : zoom + (action === "in" ? 10 : -10))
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
        else toggleLibrary()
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

function setupReadingScale(pane: HTMLElement, signal: AbortSignal) {
  const scale = document.createElement("div")
  scale.className = "reading-scale"
  scale.setAttribute("role", "scrollbar")
  scale.setAttribute("aria-label", "正文阅读进度")
  scale.setAttribute("aria-controls", "reading-pane")
  scale.tabIndex = 0
  pane.id = "reading-pane"
  pane.after(scale)

  let frame = 0
  let active: Element | null = null
  function update() {
    frame = 0
    const range = pane.scrollHeight - pane.clientHeight
    const count = range > 1 ? Math.round(scale.clientHeight / 9) : 0
    if (count !== scale.childElementCount) {
      scale.replaceChildren(...Array.from({ length: count }, () => document.createElement("i")))
    }
    if (!count) return
    const progress = Math.max(0, Math.min(1, pane.scrollTop / range))
    const tick = scale.children[Math.round(progress * (count - 1))]
    if (tick !== active) {
      active?.classList.remove("current")
      tick.classList.add("current")
      active = tick
    }
    scale.setAttribute("aria-valuenow", String(Math.round(progress * 100)))
  }
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update)
  }
  const observer = new ResizeObserver(schedule)
  for (const el of [pane, scale, ...pane.children]) observer.observe(el)
  pane.addEventListener("scroll", schedule, { signal, passive: true })
  function seek(e: PointerEvent) {
    const bounds = scale.getBoundingClientRect()
    pane.scrollTop =
      ((e.clientY - bounds.top) / bounds.height) * (pane.scrollHeight - pane.clientHeight)
  }
  scale.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button !== 0) return
      scale.setPointerCapture(e.pointerId)
      seek(e)
    },
    { signal },
  )
  scale.addEventListener(
    "pointermove",
    (e) => {
      if (scale.hasPointerCapture(e.pointerId)) seek(e)
    },
    { signal },
  )
  scale.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey) return
      e.preventDefault()
      pane.scrollTop +=
        e.deltaY * (e.deltaMode === 1 ? 20 : e.deltaMode === 2 ? pane.clientHeight : 1)
    },
    { signal, passive: false },
  )
  scale.addEventListener(
    "keydown",
    (e) => {
      const offsets: Record<string, number> = {
        ArrowUp: -40,
        ArrowDown: 40,
        PageUp: -pane.clientHeight,
        PageDown: pane.clientHeight,
        Home: -pane.scrollHeight,
        End: pane.scrollHeight,
      }
      if (!(e.key in offsets)) return
      e.preventDefault()
      pane.scrollTop += offsets[e.key]
    },
    { signal },
  )
  signal.addEventListener(
    "abort",
    () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      scale.remove()
      pane.removeAttribute("id")
    },
    { once: true },
  )
  update()
}

function setupGraphPanel(panel: HTMLElement, signal: AbortSignal) {
  const divider = panel.querySelector<HTMLElement>(".graph-divider")!
  const button = panel.querySelector<HTMLButtonElement>(".section-toggle")!
  const rail = panel.parentElement!
  const mobile = matchMedia("(max-width: 760px)")
  let preferred = Number(localStorage.getItem("maple.graphHeight"))
  let folded = localStorage.getItem("maple.graphFolded") === "1"
  let override: boolean | undefined
  let size = 0
  function resize() {
    const h = rail.clientHeight
    const max = Math.max(96, Math.min(h - 300, Math.floor(h * 0.5)))
    size = Math.round(
      Math.max(96, Math.min(max, preferred || (h >= 900 ? 220 : h >= 650 ? 180 : 140))),
    )
    panel.style.setProperty("--graph-height", size + "px")
    const collapsed = h < 380 || (override ?? (mobile.matches || h < 500 || folded))
    button.setAttribute("aria-expanded", String(!collapsed))
    divider.setAttribute("aria-valuemin", "0")
    divider.setAttribute("aria-valuemax", String(max))
    divider.setAttribute("aria-valuenow", String(collapsed ? 0 : size))
  }
  function fold() {
    override = button.getAttribute("aria-expanded") === "true"
    if (!mobile.matches) {
      folded = override
      localStorage.setItem("maple.graphFolded", String(Number(folded)))
    }
    resize()
  }
  button.addEventListener(
    "click",
    (event) => {
      event.stopPropagation()
      fold()
    },
    { signal },
  )
  divider.addEventListener("dblclick", fold, { signal })
  let start = 0,
    initial = 0
  divider.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button !== 0) return
      divider.setPointerCapture(e.pointerId)
      start = e.clientY
      initial = button.getAttribute("aria-expanded") === "true" ? size : 0
    },
    { signal },
  )
  function adjust(value: number) {
    if (button.getAttribute("aria-expanded") === "false") fold()
    preferred = Math.max(96, value)
    resize()
    preferred = size
  }
  divider.addEventListener(
    "pointermove",
    (e) => {
      if (!divider.hasPointerCapture(e.pointerId) || Math.abs(start - e.clientY) < 2) return
      adjust(
        initial + ((start - e.clientY) * rail.offsetHeight) / rail.getBoundingClientRect().height,
      )
    },
    { signal },
  )
  const save = () => localStorage.setItem("maple.graphHeight", String(preferred))
  divider.addEventListener("lostpointercapture", save, { signal })
  divider.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Enter") fold()
      else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault()
        adjust(size + (e.key === "ArrowUp" ? 12 : -12))
        save()
      }
    },
    { signal },
  )
  mobile.addEventListener(
    "change",
    () => {
      override = undefined
      resize()
    },
    { signal },
  )
  const observer = new ResizeObserver(resize)
  observer.observe(rail)
  signal.addEventListener("abort", () => observer.disconnect(), { once: true })
  resize()
}
