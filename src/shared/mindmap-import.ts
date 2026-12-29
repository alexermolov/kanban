import { translate } from './i18n'
import type { Language, Mindmap, MindmapNode, MindmapSide } from './types'
import { newId } from './utils'

/** A plain tree produced by a Markdown or OPML import. */
export interface OutlineNode {
  text: string
  children: OutlineNode[]
}

export type MindmapImportFormat = 'markdown' | 'opml'

/** Upper bound on imported nodes so a huge file cannot freeze the app. */
const MAX_NODES = 5000

/** Guesses the format from the content: OPML tags or Markdown headings. */
export function detectImportFormat(text: string): MindmapImportFormat | null {
  if (/<opml[\s>]/i.test(text) || /<outline[\s>]/i.test(text)) return 'opml'
  if (/^\s{0,3}#{1,6}\s+\S/m.test(text)) return 'markdown'
  return null
}

function cleanInlineMarkdown(value: string): string {
  return value
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/~~(.*?)~~/g, '$1')
    .trim()
}

/**
 * Parses Markdown ATX headings (`#`, `##`, …) into a tree. Heading levels define
 * nesting; skipped levels attach to the nearest shallower heading. Fenced code
 * blocks are ignored.
 */
export function parseMarkdownOutline(text: string): OutlineNode[] {
  const roots: OutlineNode[] = []
  const stack: { level: number; node: OutlineNode }[] = []
  let inFence = false
  let total = 0

  for (const rawLine of text.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(rawLine)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue

    // The closing `#` sequence counts only when separated from the text by spaces,
    // so headings like `# C#` keep their trailing `#`.
    const match = /^\s{0,3}(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/.exec(rawLine)
    if (!match) continue
    const level = match[1]?.length ?? 1
    const heading = cleanInlineMarkdown(match[2] ?? '')
    if (!heading) continue
    if (total >= MAX_NODES) break
    total += 1

    const node: OutlineNode = { text: heading, children: [] }
    while (stack.length > 0 && (stack[stack.length - 1]?.level ?? 0) >= level) {
      stack.pop()
    }
    const parent = stack[stack.length - 1]
    if (parent) parent.node.children.push(node)
    else roots.push(node)
    stack.push({ level, node })
  }

  return roots
}

function decodeEntities(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_match, hex: string) => {
      const code = parseInt(hex, 16)
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : ''
    })
    .replace(/&#(\d+);/g, (_match, dec: string) => {
      const code = Number(dec)
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : ''
    })
    .replace(/&amp;/g, '&')
}

function parseAttributes(source: string): Record<string, string> {
  const result: Record<string, string> = {}
  const attrRe = /([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g
  let match: RegExpExecArray | null
  while ((match = attrRe.exec(source)) !== null) {
    const name = match[1]?.toLowerCase()
    if (!name) continue
    const raw = match[2] ?? match[3] ?? match[4] ?? ''
    result[name] = decodeEntities(raw)
  }
  return result
}

/** Parses OPML `<outline>` elements into a tree using their `text`/`title` attributes. */
export function parseOpmlOutline(text: string): OutlineNode[] {
  const roots: OutlineNode[] = []
  const stack: OutlineNode[] = []
  const tagRe = /<\s*(\/?)\s*outline\b([^>]*?)(\/?)\s*>/gi
  let total = 0
  let match: RegExpExecArray | null

  while ((match = tagRe.exec(text)) !== null) {
    if (match[1] === '/') {
      stack.pop()
      continue
    }
    if (total >= MAX_NODES) break
    total += 1

    const attributes = parseAttributes(match[2] ?? '')
    const label = (attributes.text ?? attributes.title ?? '').trim()
    const node: OutlineNode = { text: label, children: [] }
    const parent = stack[stack.length - 1]
    if (parent) parent.children.push(node)
    else roots.push(node)
    if (match[3] !== '/') stack.push(node)
  }

  return roots
}

/** Extracts the document title from an OPML `<head>` when present. */
export function extractOpmlTitle(text: string): string | null {
  const match = /<title>([\s\S]*?)<\/title>/i.exec(text)
  if (!match) return null
  const unwrapped = (match[1] ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  const title = decodeEntities(unwrapped).trim()
  return title || null
}

export interface BuildMindmapOptions {
  title?: string | null
  language: Language
}

/**
 * Converts an outline tree into a mind map. A single top-level node becomes the
 * central topic; several top-level nodes are attached under a synthetic root.
 * Root branches alternate right/left so the balanced layout stays even.
 */
export function buildMindmapFromOutline(
  roots: OutlineNode[],
  options: BuildMindmapOptions
): Mindmap | null {
  if (roots.length === 0) return null

  const now = new Date().toISOString()
  const nodes: Record<string, MindmapNode> = {}

  const addBranch = (outline: OutlineNode, side: MindmapSide): MindmapNode => {
    const node: MindmapNode = {
      id: newId(),
      text: outline.text.trim() || translate(options.language, 'default.newBranch'),
      color: null,
      side,
      collapsed: false,
      done: false,
      url: null,
      children: [],
      createdAt: now,
      updatedAt: now
    }
    nodes[node.id] = node
    for (const child of outline.children) {
      const childNode = addBranch(child, side)
      node.children.push(childNode.id)
    }
    return node
  }

  let rootOutline: OutlineNode
  if (roots.length === 1 && roots[0]) {
    rootOutline = roots[0]
  } else {
    rootOutline = {
      text: options.title?.trim() || translate(options.language, 'default.centralTopic'),
      children: roots
    }
  }

  const root: MindmapNode = {
    id: newId(),
    text:
      rootOutline.text.trim() ||
      options.title?.trim() ||
      translate(options.language, 'default.centralTopic'),
    color: null,
    side: 'right',
    collapsed: false,
    done: false,
    url: null,
    children: [],
    createdAt: now,
    updatedAt: now
  }
  nodes[root.id] = root

  rootOutline.children.forEach((childOutline, index) => {
    const side: MindmapSide = index % 2 === 0 ? 'right' : 'left'
    const childNode = addBranch(childOutline, side)
    root.children.push(childNode.id)
  })

  const title =
    options.title?.trim() ||
    rootOutline.text.trim() ||
    translate(options.language, 'default.mindmapTitle')

  return {
    id: newId(),
    title,
    layout: 'balanced',
    rootId: root.id,
    nodes,
    createdAt: now,
    updatedAt: now
  }
}
