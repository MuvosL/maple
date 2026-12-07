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
    querySelectorAll: () => [],
  }))
  const buttons = [-1, 1].map((step) =>
    Object.assign(new EventTarget(), { dataset: { yearStep: String(step) }, disabled: false }),
  )
  const cleanup: (() => void)[] = []
  const root = {
    querySelector: (selector: string) => (selector === ".note-activity-year" ? select : null),
    querySelectorAll: (selector: string) =>
      selector === ".note-activity-panel" ? panels : selector === "[data-year-step]" ? buttons : [],
  }
  const source = readFileSync(new URL("./noteActivity.inline.ts", import.meta.url), "utf8")
  const { code } = await transform(source, { loader: "ts" })
  const document = Object.assign(documentEvents, {
    querySelectorAll: () => [root],
  })
  new Function("document", "window", code)(
    document,
    Object.assign(new EventTarget(), {
      addCleanup: (fn: () => void) => cleanup.push(fn),
    }),
  )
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

test("single-year calendar supports mouse, touch and keyboard details with cleanup", async () => {
  const cleanup: (() => void)[] = []
  const tooltip = {
    id: "note-activity-tooltip",
    hidden: true,
    textContent: "",
    offsetWidth: 120,
    offsetHeight: 60,
    style: { left: "", top: "" },
  }
  const days = ["11 月 9 日\n改动 2,480 字", "11 月 10 日\n暂无记录"].map((label) => {
    const attrs = new Map<string, string>()
    const day = Object.assign(new EventTarget(), {
      dataset: { activityLabel: label },
      tabIndex: -1,
      setAttribute: (name: string, value: string) => attrs.set(name, value),
      removeAttribute: (name: string) => attrs.delete(name),
      getBoundingClientRect: () => ({ left: 300, top: 20, bottom: 30, width: 10 }),
      focus: () => day.dispatchEvent(new Event("focus")),
    })
    return day
  })
  const scroller = new EventTarget()
  const panel = { querySelectorAll: () => days }
  const root = {
    querySelector: (selector: string) => (selector === ".note-activity-tooltip" ? tooltip : null),
    querySelectorAll: (selector: string) =>
      selector === ".note-activity-panel"
        ? [panel]
        : selector === ".note-activity-scroll"
          ? [scroller]
          : [],
  }
  const document = Object.assign(new EventTarget(), { querySelectorAll: () => [root] })
  const window = Object.assign(new EventTarget(), {
    innerWidth: 320,
    addCleanup: (fn: () => void) => cleanup.push(fn),
  })
  const { code } = await transform(
    readFileSync(new URL("./noteActivity.inline.ts", import.meta.url), "utf8"),
    { loader: "ts" },
  )
  new Function("document", "window", code)(document, window)
  document.dispatchEvent(new Event("nav"))

  days[0].dispatchEvent(Object.assign(new Event("pointerenter"), { pointerType: "mouse" }))
  assert.equal(tooltip.hidden, false)
  assert.equal(tooltip.textContent, "11 月 9 日\n改动 2,480 字")
  assert.equal(tooltip.style.left, "192px")
  assert.equal(tooltip.style.top, "40px")
  days[0].dispatchEvent(Object.assign(new Event("pointerleave"), { pointerType: "mouse" }))
  assert.equal(tooltip.hidden, true)
  days[0].dispatchEvent(Object.assign(new Event("pointerenter"), { pointerType: "touch" }))
  assert.equal(tooltip.hidden, true)
  days[0].dispatchEvent(new Event("click"))
  assert.equal(tooltip.hidden, false)
  document.dispatchEvent(new Event("pointerdown"))
  assert.equal(tooltip.hidden, true)
  days[0].dispatchEvent(Object.assign(new Event("keydown"), { key: "ArrowDown" }))
  assert.equal(days[1].tabIndex, 0)
  assert.equal(tooltip.textContent, "11 月 10 日\n暂无记录")
  document.dispatchEvent(Object.assign(new Event("keydown"), { key: "Escape" }))
  assert.equal(tooltip.hidden, true)
  days[0].dispatchEvent(new Event("click"))
  scroller.dispatchEvent(new Event("scroll"))
  assert.equal(tooltip.hidden, true)
  cleanup.forEach((fn) => fn())
  days[0].dispatchEvent(new Event("click"))
  assert.equal(tooltip.hidden, true)
})
