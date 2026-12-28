/**
 * Canvas-based text measurement. The mindmap layout uses it to compute node
 * sizes before rendering, so nodes and connectors are positioned exactly once.
 *
 * Wrapping is done here (word by word) instead of by CSS, so the DOM, the
 * inline editor and the SVG export all agree on where lines break.
 */

export interface TextBlockMetrics {
  /** Width of the widest wrapped line in pixels. */
  maxLineWidth: number
  /** Total number of wrapped lines (at least 1). */
  lineCount: number
}

export interface WrapOptions {
  /**
   * Allow breaking a single word that is wider than `maxWidth`. Off by
   * default: words are only split at spaces.
   */
  breakLongWords?: boolean
}

let context: CanvasRenderingContext2D | null = null

function getContext(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null
  if (!context) {
    const canvas = document.createElement('canvas')
    context = canvas.getContext('2d')
  }
  return context
}

/** Splits a word into chunks that each fit `maxWidth` (only for oversized words). */
function breakWord(ctx: CanvasRenderingContext2D, word: string, maxWidth: number): string[] {
  const chunks: string[] = []
  let chunk = ''
  for (const char of word) {
    const nextChunk = chunk + char
    if (chunk && ctx.measureText(nextChunk).width > maxWidth) {
      chunks.push(chunk)
      chunk = char
    } else {
      chunk = nextChunk
    }
  }
  if (chunk) chunks.push(chunk)
  return chunks.length > 0 ? chunks : ['']
}

function wrapParagraph(
  ctx: CanvasRenderingContext2D,
  paragraph: string,
  maxWidth: number,
  options: WrapOptions
): string[] {
  if (paragraph.trim() === '') return ['']
  const words = paragraph.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let current = ''

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate
      continue
    }
    if (current) {
      lines.push(current)
      current = ''
    }
    if (ctx.measureText(word).width <= maxWidth || !options.breakLongWords) {
      // A word wider than the line stays intact rather than losing letters.
      current = word
      continue
    }
    const chunks = breakWord(ctx, word, maxWidth)
    lines.push(...chunks.slice(0, -1))
    current = chunks[chunks.length - 1] ?? ''
  }

  if (current) lines.push(current)
  return lines.length > 0 ? lines : ['']
}

function runOnParagraphs(
  text: string,
  font: string,
  maxWidth: number,
  options: WrapOptions,
  visit: (ctx: CanvasRenderingContext2D, paragraph: string, lines: string[]) => void
): void {
  const ctx = getContext()
  if (!ctx) return
  ctx.font = font
  for (const paragraph of text.split(/\r?\n/)) {
    visit(ctx, paragraph, wrapParagraph(ctx, paragraph, maxWidth, options))
  }
}

/**
 * Measures how `text` wraps inside `maxWidth` using the given CSS font string.
 * Explicit newlines are preserved.
 */
export function measureTextLines(
  text: string,
  font: string,
  maxWidth: number,
  options: WrapOptions = {}
): TextBlockMetrics {
  const paragraphs = text.split(/\r?\n/)
  const ctx = getContext()
  if (!ctx) {
    // Extreme fallback (no canvas): estimate so layout stays usable.
    return { maxLineWidth: Math.min(maxWidth, text.length * 7), lineCount: paragraphs.length }
  }

  let maxLineWidth = 0
  let lineCount = 0
  runOnParagraphs(text, font, maxWidth, options, (measureCtx, _paragraph, lines) => {
    lineCount += lines.length
    for (const line of lines) {
      maxLineWidth = Math.max(maxLineWidth, measureCtx.measureText(line).width)
    }
  })
  return { maxLineWidth, lineCount }
}

/**
 * Wraps `text` into visual lines using the exact same rules as
 * `measureTextLines`, so exported SVG matches the on-screen layout.
 */
export function wrapTextLines(
  text: string,
  font: string,
  maxWidth: number,
  options: WrapOptions = {}
): string[] {
  const ctx = getContext()
  if (!ctx) return text.split(/\r?\n/)

  const lines: string[] = []
  runOnParagraphs(text, font, maxWidth, options, (_measureCtx, _paragraph, paragraphLines) => {
    lines.push(...paragraphLines)
  })
  return lines.length > 0 ? lines : ['']
}