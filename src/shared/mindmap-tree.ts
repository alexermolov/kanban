import type { MindmapNode } from './types'

/** Returns `rootId` and the ids of all of its descendants in depth-first order. */
export function collectSubtreeIds(
  nodes: Record<string, MindmapNode>,
  rootId: string
): string[] {
  const result: string[] = []
  const seen = new Set<string>()
  const stack = [rootId]
  while (stack.length > 0) {
    const id = stack.pop()
    if (id === undefined || seen.has(id)) continue
    const node = nodes[id]
    if (!node) continue
    seen.add(id)
    result.push(id)
    for (let index = node.children.length - 1; index >= 0; index -= 1) {
      const childId = node.children[index]
      if (childId !== undefined) stack.push(childId)
    }
  }
  return result
}

export function findParentId(
  nodes: Record<string, MindmapNode>,
  nodeId: string
): string | null {
  for (const node of Object.values(nodes)) {
    if (node.children.includes(nodeId)) return node.id
  }
  return null
}

/** Returns `true` when `nodeId` is inside the subtree of `ancestorId` (strict). */
export function isDescendantOf(
  nodes: Record<string, MindmapNode>,
  nodeId: string,
  ancestorId: string
): boolean {
  if (nodeId === ancestorId) return false
  const seen = new Set<string>()
  let current = findParentId(nodes, nodeId)
  while (current && !seen.has(current)) {
    if (current === ancestorId) return true
    seen.add(current)
    current = findParentId(nodes, current)
  }
  return false
}

export function countDescendants(nodes: Record<string, MindmapNode>, nodeId: string): number {
  return Math.max(0, collectSubtreeIds(nodes, nodeId).length - 1)
}

/** Returns the id of the root-level branch that contains `nodeId`. */
export function findRootBranchId(
  nodes: Record<string, MindmapNode>,
  rootId: string,
  nodeId: string
): string | null {
  const seen = new Set<string>()
  let current: string | null = nodeId
  while (current && !seen.has(current)) {
    seen.add(current)
    const parentId = findParentId(nodes, current)
    if (!parentId) return null
    if (parentId === rootId) return current
    current = parentId
  }
  return null
}
