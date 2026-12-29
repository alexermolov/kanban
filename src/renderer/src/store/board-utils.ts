import type { Board, Card, Column, Mindmap } from '@shared/types'
import { clamp, newId } from '@shared/utils'

/** Full undo/redo snapshot covering every undoable workspace entity. */
export interface Snapshot {
  boards: Board[]
  mindmaps: Mindmap[]
}

export function cloneBoards(boards: Board[]): Board[] {
  return structuredClone(boards)
}

export function cloneMindmaps(mindmaps: Mindmap[]): Mindmap[] {
  return structuredClone(mindmaps)
}

export function snapshotsEqual(a: Snapshot, b: Snapshot): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

/** Keeps the active mindmap id valid after the mindmap list changes. */
export function resolveActiveMindmapId(
  current: string | null,
  mindmaps: readonly Mindmap[]
): string | null {
  if (current && mindmaps.some((mindmap) => mindmap.id === current)) return current
  return mindmaps[0]?.id ?? null
}

export function arrayMove<T>(items: readonly T[], from: number, to: number): T[] {
  const next = items.slice()
  const [moved] = next.splice(from, 1)
  if (moved === undefined) return next
  next.splice(clamp(to, 0, next.length), 0, moved)
  return next
}

/** Keeps the active board id valid after the board list changes. */
export function resolveActiveBoardId(
  current: string | null,
  boards: readonly Board[]
): string | null {
  if (current && boards.some((board) => board.id === current)) return current
  return boards[0]?.id ?? null
}

/** Returns a deep copy of the board with fresh ids for every entity. */
export function cloneBoard(source: Board, title = source.title): Board {
  const now = new Date().toISOString()

  const labelIdMap = new Map<string, string>()
  const labels = source.labels.map((label) => {
    const id = newId()
    labelIdMap.set(label.id, id)
    return { ...label, id }
  })

  const cardIdMap = new Map<string, string>()
  const cards: Record<string, Card> = {}
  for (const card of Object.values(source.cards)) {
    const id = newId()
    cardIdMap.set(card.id, id)
    cards[id] = {
      ...card,
      id,
      labelIds: card.labelIds
        .map((labelId) => labelIdMap.get(labelId))
        .filter((value): value is string => Boolean(value)),
      relatedCardIds: card.relatedCardIds
        .map((relatedId) => cardIdMap.get(relatedId))
        .filter((value): value is string => Boolean(value)),
      checklist: card.checklist.map((item) => ({ ...item, id: newId() })),
      comments: card.comments.map((comment) => ({ ...comment, id: newId() })),
      createdAt: now,
      updatedAt: now
    }
  }

  const columns: Column[] = source.columns.map((column) => ({
    ...column,
    id: newId(),
    cardIds: column.cardIds
      .map((cardId) => cardIdMap.get(cardId))
      .filter((value): value is string => Boolean(value))
  }))

  return {
    ...source,
    id: newId(),
    title,
    columns,
    cards,
    labels,
    createdAt: now,
    updatedAt: now
  }
}

/** Returns a deep copy of the mindmap with a fresh id and title. */
export function cloneMindmap(source: Mindmap, title = source.title): Mindmap {
  const now = new Date().toISOString()
  return {
    ...structuredClone(source),
    id: newId(),
    title,
    createdAt: now,
    updatedAt: now
  }
}

/**
 * Moves a card into `toColumnId` at `toIndex`. Works both for moving between
 * columns and for reordering inside a single column.
 */
export function moveCardInBoard(
  board: Board,
  cardId: string,
  toColumnId: string,
  toIndex: number
): Board {
  const target = board.columns.find((column) => column.id === toColumnId)
  if (!target) return board
  const source = board.columns.find((column) => column.cardIds.includes(cardId))

  if (source && source.id === target.id) {
    const fromIndex = source.cardIds.indexOf(cardId)
    const nextIndex = clamp(toIndex, 0, source.cardIds.length - 1)
    if (fromIndex === nextIndex) return board
    const cardIds = arrayMove(source.cardIds, fromIndex, nextIndex)
    return {
      ...board,
      columns: board.columns.map((column) =>
        column.id === source.id ? { ...column, cardIds } : column
      )
    }
  }

  if (!board.cards[cardId]) return board

  return {
    ...board,
    columns: board.columns.map((column) => {
      if (column.id === target.id) {
        const cardIds = column.cardIds.slice()
        cardIds.splice(clamp(toIndex, 0, cardIds.length), 0, cardId)
        return { ...column, cardIds }
      }
      if (source && column.id === source.id) {
        return { ...column, cardIds: column.cardIds.filter((id) => id !== cardId) }
      }
      return column
    })
  }
}
