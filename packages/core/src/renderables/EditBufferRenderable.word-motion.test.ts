import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { TextareaRenderable } from "./Textarea.js"
import { createTestRenderer, type TestRenderer } from "../testing/test-renderer.js"

// Word motion runs on ICU segmentation, so these tests pin the stops for text
// the native CJK-run scan moves in one step.
describe("EditBufferRenderable word motion", () => {
  let renderer: TestRenderer
  let renderOnce: () => Promise<void>

  beforeEach(async () => {
    ;({ renderer, renderOnce } = await createTestRenderer({ width: 40, height: 20 }))
  })

  afterEach(() => {
    renderer.destroy()
  })

  const makeEditor = async (text: string) => {
    const editor = new TextareaRenderable(renderer, { width: 40, height: 4, initialValue: text })
    renderer.root.add(editor)
    await renderOnce()
    return editor
  }

  const setCursor = (editor: TextareaRenderable, index: number) => {
    editor.editBuffer.setCursorByOffset(editor.editBuffer.stringIndexToCellOffset(index))
  }

  const cursorIndex = (editor: TextareaRenderable) =>
    editor.editBuffer.cellOffsetToStringIndex(editor.editBuffer.getCursorPosition().offset)

  test("moves through a Japanese sentence word by word", async () => {
    const editor = await makeEditor("日本語のテキスト編集")
    // The segmenter yields 日本語|の|テキスト|編集, then the buffer end.
    for (const expected of [3, 4, 8, 10]) {
      editor.moveWordForward()
      expect(cursorIndex(editor)).toBe(expected)
    }
    editor.moveWordForward()
    expect(cursorIndex(editor)).toBe(10)
  })

  test("moves backward word by word and stops at the start", async () => {
    const editor = await makeEditor("日本語のテキスト編集")
    setCursor(editor, 10)
    for (const expected of [8, 4, 3, 0]) {
      editor.moveWordBackward()
      expect(cursorIndex(editor)).toBe(expected)
    }
    editor.moveWordBackward()
    expect(cursorIndex(editor)).toBe(0)
  })

  test("a cursor inside a word moves to that word's start", async () => {
    const editor = await makeEditor("日本語のテキスト")
    setCursor(editor, 1)
    editor.moveWordBackward()
    expect(cursorIndex(editor)).toBe(0)
    editor.moveWordForward()
    expect(cursorIndex(editor)).toBe(3)
  })

  test("moves between Latin and Japanese words", async () => {
    const editor = await makeEditor("chatGPTで日本語を入力")
    for (const expected of [7, 8, 11, 12, 14]) {
      editor.moveWordForward()
      expect(cursorIndex(editor)).toBe(expected)
    }
  })

  test("skips punctuation between words", async () => {
    const editor = await makeEditor("更新して、修正する")
    // The segmenter splits して into し|て; the ideographic comma is not
    // word-like, so the stop after て lands on 修正.
    setCursor(editor, 3)
    editor.moveWordForward()
    expect(cursorIndex(editor)).toBe(5)
    editor.moveWordBackward()
    expect(cursorIndex(editor)).toBe(3)
  })

  test("keeps readline-like stops on Latin text and ends at the buffer end", async () => {
    const editor = await makeEditor("hello world")
    editor.moveWordForward()
    expect(cursorIndex(editor)).toBe(6)
    editor.moveWordForward()
    expect(cursorIndex(editor)).toBe(11)
    editor.moveWordForward()
    expect(cursorIndex(editor)).toBe(11)
  })

  test("crosses lines to the next word", async () => {
    const editor = await makeEditor("first\nsecond third")
    editor.moveWordForward()
    expect(cursorIndex(editor)).toBe(6)
    editor.moveWordForward()
    expect(cursorIndex(editor)).toBe(13)
  })

  test("select extends to the moved cursor", async () => {
    const editor = await makeEditor("hello world")
    editor.moveWordForward({ select: true })
    expect(cursorIndex(editor)).toBe(6)
    // Cell occupancy includes the grapheme at the selection's larger endpoint,
    // the same text the native boundary scan selected.
    expect(editor.getSelectedText()).toBe("hello w")
    editor.moveWordForward({ select: true })
    expect(editor.getSelectedText()).toBe("hello world")
  })

  test("deletes forward to the next word start", async () => {
    const editor = await makeEditor("ファイル名を更新して")
    setCursor(editor, 4)
    editor.deleteWordForward()
    expect(editor.plainText).toBe("ファイルを更新して")
  })

  test("deletes backward from the previous word start", async () => {
    const editor = await makeEditor("ファイル名を更新して")
    setCursor(editor, 5)
    editor.deleteWordBackward()
    expect(editor.plainText).toBe("ファイルを更新して")
  })

  test("deletes forward to the buffer end past the last word", async () => {
    const editor = await makeEditor("日本語です")
    setCursor(editor, 3)
    editor.deleteWordForward()
    expect(editor.plainText).toBe("日本語")
  })
})
