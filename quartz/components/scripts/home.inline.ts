import { squirclePath } from "../../util/squircle"

document.addEventListener("nav", () => {
  const home = document.querySelector<HTMLElement>(".home-panels")
  if (!home) return
  const observer = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const card = entry.target as HTMLElement
      card.style.setProperty(
        "--home-shape",
        `path('${squirclePath(card.offsetWidth, card.offsetHeight, 16)}')`,
      )
      card.style.setProperty("--home-radius", "0px")
    }
  })
  for (const card of home.querySelectorAll<HTMLElement>(".home-panel")) observer.observe(card)
  window.addCleanup(() => observer.disconnect())
})
