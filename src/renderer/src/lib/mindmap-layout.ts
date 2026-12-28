import { MINDMAP_COLORS } from '@shared/constants'
import { findParentId } from '@shared/mindmap-tree'
import type { Mindmap, MindmapSide } from '@shared/types'
import { measureTextLines, wrapTextLines } from './text-measure'

export type LayoutSide = MindmapSide | 'center'

/** Visual parameters of one depth tier; shared by measurement and rendering. */
export interface NodeSpec {
  paddingX: number
  paddingY: number
  fontSize: number
  fontWeight: number
  lineHeight: number
  maxTextWidth: number
  minWidth: number
}

const NODE_SPECS: readonly NodeSpec[] = [
  // Root
  {
    paddingX: 20,
    paddingY: 12,
    fontSize: 15.5,
    fontWeight: 650,
    lineHeight: 22,
    maxTextWidth: 240,
    minWidth: 120
  },
  // Depth 1 (branches)
  {
    paddingX: 15,
    paddingY: 10,
    fontSize: 13.5,
    fontWeight: 600,
    lineHeight: 19,
    maxTextWidth: 210,
    minWidth: 64
  },
  // Depth 2 and deeper
  {
    paddingX: 13,
    paddingY: 8,
    fontSize: 13,
    fontWeight: 500,
    lineHeight: 18,
    maxTextWidth: 200,
    minWidth: 48
  }
]

const FONT_FAMILY =
  '"Inter Variable", Inter, "Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, sans-serif'

/** Wrapping is word-based everywhere: nodes only break at spaces. */
export const NODE_WRAP_OPTIONS = { breakLongWords: false } as const

const SIBLING_GAP = 14
const H_GAP_ROOT = 68
const H_GAP = 48

/** Root nodes are painted with the accent gradient; CSS variable works in SVG too. */
export const ROOT_ACCENT_COLOR = 'var(--accent)'

export function nodeSpecForDepth(depth: number): NodeSpec {
  const index = Math.min(depth, NODE_SPECS.length - 1)
  return NODE_SPECS[index] ?? NODE_SPECS[0]!
}

export function nodeFontCss(spec: NodeSpec): string {
  return `${spec.fontWeight} ${spec.fontSize}px ${FONT_FAMILY}`
}

export interface PositionedNode {
  id: string
  x: number
  y: number
  width: number
  height: number
  depth: number
  side: LayoutSide
  color: string
  hasChildren: boolean
  /** Number of all descendants, shown on a collapsed node. */
  hiddenDescendants: number
}

export interface Connector {
  id: string
  fromId: string
  toId: string
  path: string
  color: string
  strokeWidth: number
}

export interface CompiledLayout {
  nodes: PositionedNode[]
  nodeById: Record<string, PositionedNode>
  connectors: Connector[]
  width: number
  height: number
}

interface MeasuredSize {
  width: number
  height: number
}

const measureCache = new Map<string, MeasuredSize>()
const linesCache = new Map<string, string[]>()

/** Drops cached text sizes, e.g. after web fonts have finished loading. */
export function clearMindmapMeasureCache(): void {
  measureCache.clear()
  linesCache.clear()
}

function measureNode(text: string, depth: number): MeasuredSize {
  const spec = nodeSpecForDepth(depth)
  const tier = Math.min(depth, NODE_SPECS.length - 1)
  const key = `${tier}\u0000${text}`
  const cached = measureCache.get(key)
  if (cached) return cached

  const metrics = measureTextLines(text || ' ', nodeFontCss(spec), spec.maxTextWidth, NODE_WRAP_OPTIONS)
  const width = Math.max(spec.minWidth, Math.ceil(metrics.maxLineWidth) + 2 + spec.paddingX * 2)
  const height = metrics.lineCount * spec.lineHeight + spec.paddingY * 2
  const size: MeasuredSize = { width, height }
  measureCache.set(key, size)
  return size
}

function round(value: number): number {
  return Math.round(value * 100) / 100
}

/**
 * Visual lines of a node's text, wrapped by the same rules used to measure it.
 * Rendering these lines keeps the DOM in sync with the layout: words are never
 * split mid-way, so no single letters end up on their own line.
 */
export function nodeTextLines(text: string, depth: number): string[] {
  const spec = nodeSpecForDepth(depth)
  const tier = Math.min(depth, NODE_SPECS.length - 1)
  const key = `${tier}\u0000${text}`
  const cached = linesCache.get(key)
  if (cached) return cached

  const lines = wrapTextLines(text || ' ', nodeFontCss(spec), spec.maxTextWidth, NODE_WRAP_OPTIONS)
  linesCache.set(key, lines)
  return lines
}

const EMPTY_LAYOUT: CompiledLayout = {
  nodes: [],
  nodeById: {},
  connectors: [],
  width: 0,
  height: 0
}

interface Box {
  id: string
  x: number
  y: number
  width: number
  height: number
  depth: number
  side: LayoutSide
  color: string
}

/**
 * Computes absolute positions for every visible node and curved connectors.
 * The result is laid out inside a `width × height` box with the origin at the
 * top-left corner, so the canvas only has to apply pan/zoom.
 */
export function compileMindmapLayout(mindmap: Mindmap): CompiledLayout {
  const nodeMap = mindmap.nodes
  const rootId = mindmap.rootId
  const root = nodeMap[rootId]
  if (!root) return EMPTY_LAYOUT

  const visibleChildren = (id: string): string[] => {
    const node = nodeMap[id]
    if (!node || node.collapsed) return []
    return node.children.filter((childId) => nodeMap[childId] !== undefined)
  }

  const rootChildren = visibleChildren(rootId)

  // Top-level branches pick colors from the palette in their own order;
  // deeper nodes inherit the branch color unless they override it.
  const branchColors = new Map<string, string>()
  rootChildren.forEach((childId, index) => {
    const fallback = MINDMAP_COLORS[index % MINDMAP_COLORS.length] ?? '#6366f1'
    const child = nodeMap[childId]
    if (child) branchColors.set(childId, child.color ?? fallback)
  })

  const heightCache = new Map<string, number>()
  const subtreeHeight = (id: string, depth: number): number => {
    const cached = heightCache.get(id)
    if (cached !== undefined) return cached
    const node = nodeMap[id]
    if (!node) return 0
    const size = measureNode(node.text, depth)
    const children = visibleChildren(id)
    let total = size.height
    if (children.length > 0) {
      let stacked = 0
      for (const childId of children) stacked += subtreeHeight(childId, depth + 1)
      stacked += SIBLING_GAP * (children.length - 1)
      total = Math.max(total, stacked)
    }
    heightCache.set(id, total)
    return total
  }

  const descendantCountCache = new Map<string, number>()
  const countDescendants = (id: string): number => {
    const cached = descendantCountCache.get(id)
    if (cached !== undefined) return cached
    const node = nodeMap[id]
    let count = 0
    if (node) {
      for (const childId of node.children) {
        if (nodeMap[childId]) count += 1 + countDescendants(childId)
      }
    }
    descendantCountCache.set(id, count)
    return count
  }

  const boxes = new Map<string, Box>()

  const place = (
    id: string,
    depth: number,
    color: string,
    side: MindmapSide,
    x: number,
    y: number
  ): void => {
    const node = nodeMap[id]
    if (!node) return
    const size = measureNode(node.text, depth)
    boxes.set(id, { id, x, y, width: size.width, height: size.height, depth, side, color })

    const children = visibleChildren(id)
    if (children.length === 0) return

    let stacked = 0
    for (const childId of children) stacked += subtreeHeight(childId, depth + 1)
    stacked += SIBLING_GAP * (children.length - 1)

    let cursor = y + size.height / 2 - stacked / 2
    const gap = depth === 0 ? H_GAP_ROOT : H_GAP
    for (const childId of children) {
      const child = nodeMap[childId]
      if (!child) continue
      const childHeight = subtreeHeight(childId, depth + 1)
      const childSize = measureNode(child.text, depth + 1)
      const childColor = child.color ?? color
      const childX = side === 'right' ? x + size.width + gap : x - gap - childSize.width
      const childY = cursor + (childHeight - childSize.height) / 2
      place(childId, depth + 1, childColor, side, childX, childY)
      cursor += childHeight + SIBLING_GAP
    }
  }

  const rootSize = measureNode(root.text, 0)
  const rootLeft = -rootSize.width / 2
  const rootTop = -rootSize.height / 2
  boxes.set(rootId, {
    id: rootId,
    x: rootLeft,
    y: rootTop,
    width: rootSize.width,
    height: rootSize.height,
    depth: 0,
    side: 'center',
    color: ROOT_ACCENT_COLOR
  })

  const placeRootChildren = (ids: string[], side: MindmapSide): void => {
    if (ids.length === 0) return
    let stacked = 0
    for (const id of ids) stacked += subtreeHeight(id, 1)
    stacked += SIBLING_GAP * (ids.length - 1)

    let cursor = -stacked / 2
    for (const id of ids) {
      const node = nodeMap[id]
      if (!node) continue
      const blockHeight = subtreeHeight(id, 1)
      const size = measureNode(node.text, 1)
      const color = branchColors.get(id) ?? node.color ?? ROOT_ACCENT_COLOR
      const childX =
        side === 'right' ? rootLeft + rootSize.width + H_GAP_ROOT : rootLeft - H_GAP_ROOT - size.width
      const childY = cursor + (blockHeight - size.height) / 2
      place(id, 1, color, side, childX, childY)
      cursor += blockHeight + SIBLING_GAP
    }
  }

  if (mindmap.layout === 'right') {
    placeRootChildren(rootChildren, 'right')
  } else {
    const rightIds = rootChildren.filter((id) => nodeMap[id]?.side !== 'left')
    const leftIds = rootChildren.filter((id) => nodeMap[id]?.side === 'left')
    placeRootChildren(rightIds, 'right')
    placeRootChildren(leftIds, 'left')
  }

  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const box of boxes.values()) {
    minX = Math.min(minX, box.x)
    minY = Math.min(minY, box.y)
    maxX = Math.max(maxX, box.x + box.width)
    maxY = Math.max(maxY, box.y + box.height)
  }
  if (!Number.isFinite(minX)) return EMPTY_LAYOUT

  const positionedNodes: PositionedNode[] = []
  const nodeById: Record<string, PositionedNode> = {}
  for (const box of boxes.values()) {
    const node = nodeMap[box.id]
    if (!node) continue
    const positioned: PositionedNode = {
      id: box.id,
      x: box.x - minX,
      y: box.y - minY,
      width: box.width,
      height: box.height,
      depth: box.depth,
      side: box.side,
      color: box.color,
      hasChildren: node.children.some((childId) => nodeMap[childId] !== undefined),
      hiddenDescendants: countDescendants(box.id)
    }
    positionedNodes.push(positioned)
    nodeById[box.id] = positioned
  }

  const connectors: Connector[] = []
  for (const positioned of positionedNodes) {
    if (positioned.id === rootId) continue
    const parentId = findParentId(nodeMap, positioned.id)
    const parent = parentId ? nodeById[parentId] : undefined
    if (!parent) continue

    const rightward = positioned.side !== 'left'
    const startX = rightward ? parent.x + parent.width : parent.x
    const endX = rightward ? positioned.x : positioned.x + positioned.width
    const startY = parent.y + parent.height / 2
    const endY = positioned.y + positioned.height / 2
    const midX = (startX + endX) / 2
    const path = `M ${round(startX)} ${round(startY)} C ${round(midX)} ${round(startY)}, ${round(midX)} ${round(endY)}, ${round(endX)} ${round(endY)}`

    connectors.push({
      id: `${parent.id}->${positioned.id}`,
      fromId: parent.id,
      toId: positioned.id,
      path,
      color: positioned.color,
      strokeWidth: positioned.depth === 1 ? 2.6 : positioned.depth === 2 ? 2.1 : 1.7
    })
  }

  return {
    nodes: positionedNodes,
    nodeById,
    connectors,
    width: Math.ceil(maxX - minX),
    height: Math.ceil(maxY - minY)
  }
}
