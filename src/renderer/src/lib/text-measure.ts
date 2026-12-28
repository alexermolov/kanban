/**
 * Canvas-based text measurement. The mindmap layout uses it to compute node
 * sizes before rendering, so nodes and connectors are positioned exactly once.
 */

export interface TextBlockMetrics {
  /** Width of the widest wrapped line in pixels. */
  maxLineWidth: number
  /** Total number of wrapped lines (at least 1). */
  lineCount: number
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

function wrapParagraph(
  ctx: CanvasRenderingContext2D,
  paragraph: string,
  maxWidth: number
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
    if (ctx.measureText(word).width <= maxWidth) {
      current = word
      continue
    }
    // A single word longer than the line: break it into character chunks.
    let chunk = ''
    for (const char of word) {
      const nextChunk = chunk + char
      if (chunk && ctx.measureText(nextChunk).width > maxWidth) {
        lines.push(chunk)
        chunk = char
      } else {
        chunk = nextChunk
      }
    }
    current = chunk
  }

  if (current) lines.push(current)
  return lines.length > 0 ? lines : ['']
}

/**
 * Measures how `text` wraps inside `maxWidth` using the given CSS font string.
 * Explicit newlines are preserved.
 */
export function measureTextLines(text: string, font: string, maxWidth: number): TextBlockMetrics {
  const paragraphs = text.split(/\r?\n/)
  const ctx = getContext()
  if (!ctx) {
    // Extreme fallback (no canvas): estimate so layout stays usable.
    return { maxLineWidth: Math.min(maxWidth, text.length * 7), lineCount: paragraphs.length }
  }

  ctx.font = font
  let maxLineWidth = 0
  let lineCount = 0
  for (const paragraph of paragraphs) {
    const lines = wrapParagraph(ctx, paragraph, maxWidth)
    lineCount += lines.length
    for (const line of lines) {
      maxLineWidth = Math.max(maxLineWidth, ctx.measureText(line).width)
    }
  }
  return { maxLineWidth, lineCount }
}

/**
 * Wraps `text` into visual lines using the exact same rules as
 * `measureTextLines`, so exported SVG matches the on-screen layout.
 */
export function wrapTextLines(text: string, font: string, maxWidth: number): string[] {
  const paragraphs = text.split(/\r?\n/)
  const ctx = getContext()
  if (!ctx) return paragraphs

  ctx.font = font
  const lines: string[] = []
  for (const paragraph of paragraphs) {
    lines.push(...wrapParagraph(ctx, paragraph, maxWidth))
  }
  return lines.length > 0 ? lines : ['']
}
