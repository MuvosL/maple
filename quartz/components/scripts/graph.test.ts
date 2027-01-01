import assert from "node:assert/strict"
import path from "node:path"
import test from "node:test"
import { build } from "esbuild"
import { zoomIdentity as identity } from "d3"

// Exercise the actual event handlers without requiring a GPU. Rendering/force
// adapters are replaced; the graph's lifecycle, zoom and theme code is bundled.
test("homepage labels stay hover-only and theme changes preserve canvas, zoom and layout", async () => {
  class Point {
    x = 0
    y = 0
    set(x: number, y = x) {
      this.x = x
      this.y = y
    }
  }
  class Display {
    [key: string]: any
    scale = new Point()
    position = new Point()
    children: Display[] = []
    style: Record<string, unknown> = {}
    alpha = 1
    constructor(options = {}) {
      Object.assign(this, options)
    }
    addChild(...children: Display[]) {
      this.children.push(...children)
    }
    circle() {
      return this
    }
    fill(options: unknown) {
      this.lastFill = options
      return this
    }
    stroke() {
      return this
    }
    on() {
      return this
    }
    clear() {
      return this
    }
    moveTo() {
      return this
    }
    lineTo() {
      return this
    }
  }
  const applications: Application[] = []
  const simulations: any[][] = []
  const canvases: any[] = []
  const frames: ((time: number) => void)[] = []
  const cleanups: (() => void)[] = []
  class Application {
    stage = new Display()
    canvas = {
      classList: { add() {} },
      setAttribute() {},
      remove: () => canvases.splice(canvases.indexOf(this.canvas), 1),
    }
    renderer = { render() {}, resize() {} }
    destroyed = false
    async init() {
      applications.push(this)
    }
    destroy() {
      this.destroyed = true
    }
  }
  class Tween {
    constructor(private target: any) {}
    private values = {}
    to(values: object) {
      this.values = values
      return this
    }
    start() {
      Object.assign(this.target, this.values)
    }
    stop() {}
  }
  class Group {
    private values: Tween[] = []
    add(tween: Tween) {
      this.values.push(tween)
      return this
    }
    getAll() {
      return this.values
    }
    update() {}
  }
  const behavior = (kind: string) => {
    const listeners: Record<string, any> = {}
    const fn: any = (element: any) => {
      if (kind === "zoom") {
        element.zoomHandler = listeners.zoom
        element.__zoom = identity
      }
    }
    for (const name of ["container", "subject", "extent", "scaleExtent"]) fn[name] = () => fn
    fn.on = (name: string, callback: any) => {
      listeners[name] = callback
      return fn
    }
    fn.transform = (element: any, transform: unknown) => {
      element.__zoom = transform
      listeners.zoom({ transform })
    }
    return fn
  }
  const force = () => ({
    strength() {
      return this
    },
    distance() {
      return this
    },
    iterations() {
      return this
    },
  })
  const mocks = {
    d3: {
      zoomIdentity: identity,
      select: (element: unknown) => ({
        call(fn: any, ...args: unknown[]) {
          fn(element, ...args)
          return this
        },
        on() {
          return this
        },
      }),
      zoom: () => behavior("zoom"),
      drag: () => behavior("drag"),
      forceManyBody: force,
      forceCenter: force,
      forceLink: force,
      forceCollide: force,
      forceRadial: force,
      forceSimulation: (nodes: any[]) => {
        nodes.forEach((node, index) =>
          Object.assign(node, { x: 20 + index * 60, y: 30 + index * 60 }),
        )
        simulations.push(nodes)
        return {
          force() {
            return this
          },
          on() {
            return this
          },
          stop() {},
          alphaTarget() {
            return this
          },
          restart() {
            return this
          },
        }
      },
    },
    "pixi.js": {
      Application,
      Text: Display,
      Graphics: Display,
      Container: Display,
      Circle: Display,
    },
    "@tweenjs/tween.js": { Group, Tween },
  }
  const cfg = {
    drag: true,
    zoom: true,
    depth: -1,
    scale: 1,
    repelForce: 0.65,
    centerForce: 0.25,
    linkDistance: 48,
    fontSize: 0.75,
    opacityScale: 1,
    removeTags: [],
    showTags: false,
    viewportCanvas: true,
    enableNavigation: false,
    labelsOnHoverOnly: true,
    initialZoom: 3,
  }
  const graph = Object.assign(new EventTarget(), {
    dataset: { cfg: JSON.stringify(cfg) },
    offsetWidth: 200,
    offsetHeight: 250,
    isConnected: true,
    getBoundingClientRect: () => ({ left: 100, top: 0, width: 200, height: 250 }),
    zoomHandler: (_: any) => {},
    __zoom: { x: 0, y: 0, k: 1 },
  })
  const document = Object.assign(new EventTarget(), {
    documentElement: {},
    body: { appendChild: (canvas: unknown) => canvases.push(canvas) },
    getElementsByClassName: (name: string) => (name === "graph-container" ? [graph] : []),
  })
  const window = Object.assign(new EventTarget(), {
    innerWidth: 1200,
    innerHeight: 800,
    devicePixelRatio: 1,
    addCleanup: (fn: () => void) => cleanups.push(fn),
  })
  let dark = false
  const getComputedStyle = () => ({
    getPropertyValue: (key: string) =>
      key === "--bodyFont" ? "sans-serif" : dark ? "#dddddd" : "#222222",
  })
  const result = await build({
    entryPoints: [path.resolve("quartz/components/scripts/graph.inline.ts")],
    bundle: true,
    write: false,
    format: "iife",
    platform: "browser",
    plugins: [
      {
        name: "graph-test-adapters",
        setup(plugin) {
          plugin.onResolve({ filter: /^(d3|pixi\.js|@tweenjs\/tween\.js)$/ }, (args) => ({
            path: args.path,
            namespace: "adapters",
          }))
          plugin.onLoad({ filter: /.*/, namespace: "adapters" }, (args) => ({
            contents: `module.exports = __mocks[${JSON.stringify(args.path)}]`,
            loader: "js",
          }))
        },
      },
    ],
  })
  new Function(
    "__mocks",
    "document",
    "window",
    "localStorage",
    "getComputedStyle",
    "fetchData",
    "requestAnimationFrame",
    "cancelAnimationFrame",
    result.outputFiles[0].text,
  )(
    mocks,
    document,
    window,
    { getItem: () => "[]", setItem() {} },
    getComputedStyle,
    Promise.resolve({
      index: { title: "首页", tags: [], links: ["note"] },
      note: { title: "笔记", tags: [], links: [] },
    }),
    (callback: (time: number) => void) => frames.push(callback),
    () => frames.pop(),
  )
  document.dispatchEvent(Object.assign(new Event("nav"), { detail: { url: "index" } }))
  await new Promise<void>((resolve) => setImmediate(resolve))
  const app = applications[0]
  assert.ok(app)
  const labels = app.stage.children[1].children
  assert.equal(app.stage.scale.x, 3)
  assert.equal(graph.__zoom.k, 3)
  assert.equal(graph.__zoom.x + (graph.offsetWidth / 2) * graph.__zoom.k, graph.offsetWidth / 2)
  assert.equal(graph.__zoom.y + (graph.offsetHeight / 2) * graph.__zoom.k, graph.offsetHeight / 2)
  assert.ok(labels.every((label) => label.alpha === 0))
  const transform = { x: -50, y: -60, k: 2 }
  graph.__zoom = transform
  graph.zoomHandler({ transform })
  frames.shift()?.(0)
  assert.ok(labels.every((label) => label.alpha === 0))
  const frame = { x: app.stage.position.x, y: app.stage.position.y, scale: app.stage.scale.x }
  const positions = simulations[0].map(({ x, y }) => ({ x, y }))

  // First node is at sidebar-local (120,155), after the saved transform.
  graph.dispatchEvent(Object.assign(new Event("pointermove"), { clientX: 290, clientY: 250 }))
  assert.deepEqual(
    labels.map((label) => label.alpha),
    [1, 0],
  )
  graph.dispatchEvent(new Event("pointerleave"))
  assert.ok(labels.every((label) => label.alpha === 0))
  for (const theme of [true, false, true]) {
    dark = theme
    document.dispatchEvent(new Event("themechange"))
    await new Promise<void>((resolve) => setImmediate(resolve))
    assert.equal(applications.length, 1)
    assert.equal(simulations.length, 1)
    assert.equal(canvases.length, 1)
    assert.equal(app.destroyed, false)
    assert.equal(graph.__zoom, transform)
    assert.deepEqual(
      { x: app.stage.position.x, y: app.stage.position.y, scale: app.stage.scale.x },
      frame,
    )
    assert.deepEqual(
      simulations[0].map(({ x, y }) => ({ x, y })),
      positions,
    )
    assert.ok(labels.every((label) => label.alpha === 0))
    assert.equal(labels[0].style.fill, dark ? "#dddddd" : "#222222")
  }
  assert.equal(frames.length, 1)
  frames.shift()?.(performance.now() + 500)
  assert.equal(frames.length, 0, "idle graph should stop scheduling frames")
  window.dispatchEvent(new Event("scroll"))
  assert.equal(frames.length, 1)
  cleanups.forEach((fn) => fn())
  assert.equal(frames.length, 0)
  assert.equal(app.destroyed, true)
  assert.equal(canvases.length, 0)
})
