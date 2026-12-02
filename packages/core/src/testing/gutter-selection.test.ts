import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { BoxRenderable } from "../renderables/Box.js"
import { TextRenderable } from "../renderables/Text.js"
import { createTestRenderer, type MockMouse, type TestRenderer } from "./test-renderer.js"

// A press in a container's blank margin anchors the selection on the selectable content in the
// row it lines up with, so a drag that starts in a message's left gutter still selects text.
describe("renderer gutter selection", () => {
  let renderer: TestRenderer
  let renderOnce: () => Promise<void>
  let mockMouse: MockMouse

  beforeEach(async () => {
    ;({ renderer, renderOnce, mockMouse } = await createTestRenderer({ width: 24, height: 2 }))
  })

  afterEach(() => {
    renderer.destroy()
  })

  test("a drag that starts in a box's left padding selects the row's text", async () => {
    const box = new BoxRenderable(renderer, { paddingLeft: 3 })
    const text = new TextRenderable(renderer, { content: "alpha beta gamma", selectable: true })
    box.add(text)
    renderer.root.add(box)
    await renderOnce()

    // Columns 0..2 are the box's left padding; the text starts at column 3. The press anchors on
    // the text, so the drag selects from the text start through the release column.
    await mockMouse.drag(1, 0, 9, 0)
    await renderOnce()

    expect(renderer.getSelection()?.getSelectedText() ?? "").toContain("alpha")
  })

  test("a press on a selectable renderable still anchors on it directly", async () => {
    const text = new TextRenderable(renderer, { content: "alpha beta gamma", selectable: true })
    renderer.root.add(text)
    await renderOnce()

    // The press at column 1 anchors directly, so the first column stays unselected; cell
    // occupancy includes the grapheme at the selection's larger endpoint.
    await mockMouse.drag(1, 0, 9, 0)
    await renderOnce()

    expect(renderer.getSelection()?.getSelectedText() ?? "").toBe("lpha beta")
  })

  test("a press with no selectable content in the row starts no selection", async () => {
    const box = new BoxRenderable(renderer, { paddingLeft: 3 })
    const text = new TextRenderable(renderer, { content: "alpha beta gamma", selectable: false })
    box.add(text)
    renderer.root.add(box)
    await renderOnce()

    await mockMouse.drag(1, 0, 9, 0)
    await renderOnce()

    expect(renderer.getSelection()?.getSelectedText() ?? "").toBe("")
  })
})
