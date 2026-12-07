import assert from "node:assert/strict"
import test from "node:test"
import { viewportGraphPoint } from "./graphViewport"

test("full-screen graph keeps the simulation centered on the original sidebar", () => {
  assert.deepEqual(
    viewportGraphPoint(
      1600,
      400,
      { left: 1400, top: 100, width: 400, height: 600 },
      { x: 0, y: 0, k: 1 },
    ),
    { x: 0, y: 0 },
  )
})

test("zoomed and panned nodes can lie outside the sidebar while retaining correct hit coordinates", () => {
  const bounds = { left: 1400, top: 100, width: 400, height: 600 }
  const transform = { x: -300, y: -250, k: 2 }
  const node = { x: -400, y: -100 }
  const clientX = bounds.left + transform.x + (node.x + bounds.width / 2) * transform.k
  const clientY = bounds.top + transform.y + (node.y + bounds.height / 2) * transform.k
  assert.ok(clientX < bounds.left)
  assert.deepEqual(viewportGraphPoint(clientX, clientY, bounds, transform), node)
})

test("scroll and responsive sidebar size are included in viewport-to-graph conversion", () => {
  const bounds = { left: 500, top: -80, width: 300, height: 400 }
  assert.deepEqual(viewportGraphPoint(650, 120, bounds, { x: 0, y: 0, k: 1 }), { x: 0, y: 0 })
})
