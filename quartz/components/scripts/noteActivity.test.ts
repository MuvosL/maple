import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { transform } from "esbuild"

test("year navigation supports arrows, direct selection, boundaries and SPA cleanup", async () => {
  const documentEvents = new EventTarget()
  const select = Object.assign(new EventTarget(), {
    value: "",
    selectedIndex: 2,
    options: [{ value: "2024" }, { value: "2025" }, { value: "2026" }],
  })
  Object.defineProperty(select, "value", {
    get: () => select.options[select.selectedIndex].value,
  })
  const panels = [2024, 2025, 2026].map((year) => ({
    dataset: { year: String(year) },
    hidden: false,
  }))
  const buttons = [-1, 1].map((step) =>
    Object.assign(new EventTarget(), { dataset: { yearStep: String(step) }, disabled: false }),
  )
  const cleanup: (() => void)[] = []
  const root = {
    querySelector: () => select,
    querySelectorAll: (selector: string) =>
      selector === ".note-activity-panel" ? panels : buttons,
  }
  const source = readFileSync(new URL("./noteActivity.inline.ts", import.meta.url), "utf8")
  const { code } = await transform(source, { loader: "ts" })
  const document = {
    addEventListener: documentEvents.addEventListener.bind(documentEvents),
    querySelectorAll: () => [root],
  }
  new Function("document", "window", code)(document, {
    addCleanup: (fn: () => void) => cleanup.push(fn),
  })
  documentEvents.dispatchEvent(new Event("nav"))
  assert.deepEqual(
    panels.map((panel) => panel.hidden),
    [true, true, false],
  )
  assert.equal(buttons[1].disabled, true)

  buttons[0].dispatchEvent(new Event("click"))
  assert.equal(select.value, "2025")
  assert.deepEqual(
    panels.map((panel) => panel.hidden),
    [true, false, true],
  )
  buttons[0].dispatchEvent(new Event("click"))
  assert.equal(select.value, "2024")
  assert.equal(buttons[0].disabled, true)
  buttons[0].dispatchEvent(new Event("click"))
  assert.equal(select.value, "2024")
  buttons[1].dispatchEvent(new Event("click"))
  assert.equal(select.value, "2025")

  select.selectedIndex = 2
  select.dispatchEvent(new Event("change"))
  assert.deepEqual(
    panels.map((panel) => panel.hidden),
    [true, true, false],
  )
  assert.equal(buttons[1].disabled, true)
  cleanup.splice(0).forEach((fn) => fn())
  buttons[0].dispatchEvent(new Event("click"))
  assert.equal(select.value, "2026")

  // Returning to the homepage registers exactly one fresh set of handlers.
  documentEvents.dispatchEvent(new Event("nav"))
  buttons[0].dispatchEvent(new Event("click"))
  assert.equal(select.value, "2025")
  cleanup.forEach((fn) => fn())
})
