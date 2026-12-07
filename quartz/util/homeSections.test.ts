import assert from "node:assert/strict"
import test from "node:test"
import { Element, Root } from "hast"
import { homeSections } from "./homeSections"
import { squirclePath } from "./squircle"

test("homepage groups Markdown sections without losing content or resolved links", () => {
  const text = (value: string) => ({ type: "text" as const, value })
  const heading: Element = {
    type: "element",
    tagName: "h2",
    properties: { id: "network" },
    children: [
      text("计算机基础"),
      {
        type: "element",
        tagName: "a",
        properties: { href: "#network", role: "anchor" },
        children: [text("anchor")],
      },
    ],
  }
  const content: Element = {
    type: "element",
    tagName: "p",
    properties: {},
    children: [
      text("先读 "),
      {
        type: "element",
        tagName: "a",
        properties: { href: "./00_计算机基础/TCP-IP" },
        children: [text("TCP/IP")],
      },
      text("，再读 "),
      {
        type: "element",
        tagName: "a",
        properties: { href: "./00_计算机基础/TCP-IP" },
        children: [text("同一篇笔记")],
      },
    ],
  }
  const root: Root = {
    type: "root",
    children: [
      { type: "element", tagName: "h1", properties: {}, children: [text("知识导航")] },
      heading,
      content,
      { type: "element", tagName: "h2", properties: {}, children: [text("阅读路线")] },
      { type: "element", tagName: "p", properties: {}, children: [text("网络到实战")] },
    ],
  }
  const original = JSON.stringify(root)
  const sections = homeSections(root)
  assert.equal(sections.length, 2)
  assert.equal(sections[0].title, "计算机基础")
  assert.equal(sections[0].id, "network")
  assert.deepEqual(sections[0].links, [{ href: "./00_计算机基础/TCP-IP", title: "TCP/IP" }])
  assert.equal(sections[0].nodes[0], content)
  assert.equal(sections[1].title, "阅读路线")
  assert.equal(JSON.stringify(root), original)
})

test("Bezier cards have eight cubic segments, close correctly and handle narrow sizes", () => {
  for (const [width, height] of [
    [800, 420],
    [340, 250],
    [20, 15],
    [0, 0],
  ]) {
    const curve = squirclePath(width, height)
    assert.equal((curve.match(/C /g) ?? []).length, 8)
    assert.ok(curve.endsWith("Z"))
    assert.ok(!/NaN|Infinity/.test(curve))
    const numbers = curve.match(/[\d.]+/g)?.map(Number) ?? []
    assert.ok(numbers.every((value) => value >= 0 && value <= Math.max(width, height)))
  }
})
