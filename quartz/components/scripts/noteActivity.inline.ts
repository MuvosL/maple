document.addEventListener("nav", () => {
  for (const root of document.querySelectorAll<HTMLElement>(".note-activity")) {
    const select = root.querySelector<HTMLSelectElement>(".note-activity-year")
    if (!select) continue
    const panels = root.querySelectorAll<HTMLElement>(".note-activity-panel")
    const buttons = root.querySelectorAll<HTMLButtonElement>("[data-year-step]")
    const update = () => {
      for (const panel of panels) panel.hidden = panel.dataset.year !== select.value
      for (const button of buttons) {
        button.disabled =
          Number(button.dataset.yearStep) < 0
            ? select.selectedIndex === 0
            : select.selectedIndex === select.options.length - 1
      }
    }
    const step = (event: Event) => {
      const button = event.currentTarget as HTMLButtonElement
      select.selectedIndex = Math.max(
        0,
        Math.min(select.options.length - 1, select.selectedIndex + Number(button.dataset.yearStep)),
      )
      update()
    }
    select.addEventListener("change", update)
    for (const button of buttons) button.addEventListener("click", step)
    update()
    window.addCleanup(() => {
      select.removeEventListener("change", update)
      for (const button of buttons) button.removeEventListener("click", step)
    })
  }
})
