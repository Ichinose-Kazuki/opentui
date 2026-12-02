// Word segmentation shared by the editor's word motions. The native boundary
// scan groups a run of CJK characters into one word, so a Japanese sentence
// jumps as a single step; the ICU segmenter instead splits it into the words a
// reader sees, which is how editors with dictionary-based segmentation behave.

export interface WordLikeRange {
  /** Half-open [start, end) UTF-16 indexes into the segmented text. */
  start: number
  end: number
}

const numberLike = /\p{N}/u

let cachedSegmenter: Intl.Segmenter | null | undefined

function wordSegmenter(): Intl.Segmenter | null {
  // A runtime without full ICU has no segmenter; word motion falls back to the
  // native boundary scan there.
  if (cachedSegmenter === undefined) {
    cachedSegmenter =
      typeof Intl.Segmenter === "function" ? new Intl.Segmenter(undefined, { granularity: "word" }) : null
  }
  return cachedSegmenter
}

/**
 * Returns the half-open UTF-16 ranges of the text's word-like segments: the
 * segments the segmenter marks as words, plus numeric ones, which it leaves
 * unmarked. Returns null when the runtime has no word segmenter.
 */
export function getWordLikeRanges(text: string): WordLikeRange[] | null {
  const segmenter = wordSegmenter()
  if (!segmenter) return null
  const ranges: WordLikeRange[] = []
  for (const segment of segmenter.segment(text)) {
    if (segment.isWordLike || numberLike.test(segment.segment)) {
      ranges.push({ start: segment.index, end: segment.index + segment.segment.length })
    }
  }
  return ranges
}
