document.addEventListener("nav", () => {
  for (const root of document.querySelectorAll<HTMLElement>(".note-activity")) {
    const cleanup: (() => void)[] = []
    const listen = (
      target: Pick<EventTarget, "addEventListener" | "removeEventListener">,
      type: string,
      handler: EventListener,
    ) => {
      target.addEventListener(type, handler)
      cleanup.push(() => target.removeEventListener(type, handler))
    }
    const tooltip = root.querySelector<HTMLElement>(".note-activity-tooltip")
    let active: HTMLButtonElement | undefined
    const hide = () => {
      if (tooltip) tooltip.hidden = true
      active?.removeAttribute("aria-describedby")
      active = undefined
    }
    const show = (day: HTMLButtonElement) => {
      if (!tooltip) return
      active?.removeAttribute("aria-describedby")
      active = day
      tooltip.textContent = day.dataset.activityLabel ?? ""
      tooltip.hidden = false
      day.setAttribute("aria-describedby", tooltip.id)
      const bounds = day.getBoundingClientRect()
      tooltip.style.left = `${Math.max(8, Math.min(window.innerWidth - tooltip.offsetWidth - 8, bounds.left + bounds.width / 2 - tooltip.offsetWidth / 2))}px`
      const top = bounds.top - tooltip.offsetHeight - 10
      tooltip.style.top = `${top >= 8 ? top : bounds.bottom + 10}px`
    }

    const select = root.querySelector<HTMLSelectElement>(".note-activity-year")
    if (select) {
      const panels = root.querySelectorAll<HTMLElement>(".note-activity-panel")
      const buttons = root.querySelectorAll<HTMLButtonElement>("[data-year-step]")
      const update = () => {
        hide()
        for (const panel of panels) panel.hidden = panel.dataset.year !== select.value
        for (const button of buttons)
          button.disabled =
            Number(button.dataset.yearStep) < 0
              ? select.selectedIndex === 0
              : select.selectedIndex === select.options.length - 1
      }
      listen(select, "change", update)
      for (const button of buttons)
        listen(button, "click", () => {
          select.selectedIndex = Math.max(
            0,
            Math.min(
              select.options.length - 1,
              select.selectedIndex + Number(button.dataset.yearStep),
            ),
          )
          update()
        })
      update()
    }

    for (const panel of root.querySelectorAll<HTMLElement>(".note-activity-panel")) {
      const days = Array.from(panel.querySelectorAll<HTMLButtonElement>(".note-activity-day"))
      for (const [index, day] of days.entries()) {
        listen(day, "pointerenter", (event) => {
          if ((event as PointerEvent).pointerType !== "touch") show(day)
        })
        listen(day, "pointerleave", (event) => {
          if ((event as PointerEvent).pointerType !== "touch" && document.activeElement !== day)
            hide()
        })
        listen(day, "focus", () => show(day))
        listen(day, "blur", hide)
        listen(day, "click", () => show(day))
        listen(day, "keydown", (event) => {
          const key = (event as KeyboardEvent).key
          const offset: Record<string, number> = {
            ArrowUp: -1,
            ArrowDown: 1,
            ArrowLeft: -7,
            ArrowRight: 7,
          }
          if (!(key in offset) && key !== "Home" && key !== "End") return
          event.preventDefault()
          const next =
            key === "Home"
              ? 0
              : key === "End"
                ? days.length - 1
                : Math.max(0, Math.min(days.length - 1, index + offset[key]))
          for (const cell of days) cell.tabIndex = -1
          days[next].tabIndex = 0
          days[next].focus()
        })
      }
    }
    listen(document, "pointerdown", (event) => {
      if (event.target !== active) hide()
    })
    listen(document, "keydown", (event) => {
      if ((event as KeyboardEvent).key === "Escape") hide()
    })
    listen(window, "resize", hide)
    listen(window, "scroll", hide)
    for (const scroller of root.querySelectorAll<HTMLElement>(".note-activity-scroll"))
      listen(scroller, "scroll", hide)
    // A single-year calendar still needs its tooltip handlers and SPA cleanup.
    window.addCleanup(() => {
      hide()
      cleanup.forEach((remove) => remove())
    })
  }
})
