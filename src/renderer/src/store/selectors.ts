import { dateKeyFromToday, formatDateKey } from '@shared/utils'
import type { Board, Card, Column, Filters, Priority, SortMode } from '@shared/types'

/** Shared immutable empty filter object, safe to use as a selector fallback. */
export const EMPTY_FILTERS: Filters = {
  search: '',
  labelIds: [],
  priorities: [],
  due: 'any',
  checklist: 'any'
}

export function hasActiveFilters(filters: Filters): boolean {
  return (
    filters.search.trim() !== '' ||
    filters.labelIds.length > 0 ||
    filters.priorities.length > 0 ||
    filters.due !== 'any' ||
    filters.checklist !== 'any'
  )
}

export function activeFilterCount(filters: Filters): number {
  return (
    (filters.search.trim() !== '' ? 1 : 0) +
    filters.labelIds.length +
    filters.priorities.length +
    (filters.due !== 'any' ? 1 : 0) +
    (filters.checklist !== 'any' ? 1 : 0)
  )
}

function matchesDue(card: Card, filters: Filters, today: string): boolean {
  switch (filters.due) {
    case 'overdue':
      return card.dueDate !== null && card.dueDate < today
    case 'today':
      return card.dueDate === today
    case 'week': {
      if (card.dueDate === null) return false
      const weekEnd = dateKeyFromToday(7)
      return card.dueDate >= today && card.dueDate <= weekEnd
    }
    case 'noDate':
      return card.dueDate === null
    default:
      return true
  }
}

function matchesChecklist(card: Card, filters: Filters): boolean {
  switch (filters.checklist) {
    case 'incomplete':
      return card.checklist.some((item) => !item.done)
    case 'complete':
      return card.checklist.length > 0 && card.checklist.every((item) => item.done)
    default:
      return true
  }
}

export function cardMatchesFilters(card: Card, board: Board, filters: Filters): boolean {
  const query = filters.search.trim().toLocaleLowerCase('ru-RU')
  if (query) {
    const labelNames = card.labelIds
      .map((labelId) => board.labels.find((label) => label.id === labelId)?.name ?? '')
      .join(' ')
    const haystack = `${card.title}\n${card.description}\n${labelNames}`.toLocaleLowerCase('ru-RU')
    const tokens = query.split(/\s+/)
    if (!tokens.every((token) => haystack.includes(token))) return false
  }

  if (filters.labelIds.length > 0) {
    const hasLabel = filters.labelIds.some((labelId) => card.labelIds.includes(labelId))
    if (!hasLabel) return false
  }

  if (filters.priorities.length > 0 && !filters.priorities.includes(card.priority)) {
    return false
  }

  if (!matchesDue(card, filters, formatDateKey(new Date()))) return false
  if (!matchesChecklist(card, filters)) return false

  return true
}

const PRIORITY_WEIGHT: Record<Priority, number> = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
  urgent: 4
}

function sortCards(cards: Card[], sortBy: SortMode | null): Card[] {
  if (!sortBy || sortBy === 'manual') return cards
  const sorted = [...cards]
  switch (sortBy) {
    case 'priority':
      sorted.sort((a, b) => PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority])
      break
    case 'dueDate':
      sorted.sort((a, b) => {
        if (a.dueDate === b.dueDate) return 0
        if (!a.dueDate) return 1
        if (!b.dueDate) return -1
        return a.dueDate.localeCompare(b.dueDate)
      })
      break
    case 'createdAt':
      sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      break
    case 'title':
      sorted.sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }))
      break
  }
  return sorted
}

export function visibleCardsForColumn(board: Board, column: Column, filters: Filters): Card[] {
  const cards: Card[] = []
  for (const cardId of column.cardIds) {
    const card = board.cards[cardId]
    if (card && !card.archived) cards.push(card)
  }
  let result = cards
  if (hasActiveFilters(filters)) {
    result = cards.filter((card) => cardMatchesFilters(card, board, filters))
  }
  return sortCards(result, column.sortBy)
}

export function countVisibleCards(board: Board, filters: Filters): number {
  const active = hasActiveFilters(filters)
  let count = 0
  for (const column of board.columns) {
    for (const cardId of column.cardIds) {
      const card = board.cards[cardId]
      if (!card || card.archived) continue
      if (!active || cardMatchesFilters(card, board, filters)) count += 1
    }
  }
  return count
}

export function archivedCardsForBoard(board: Board): Card[] {
  return Object.values(board.cards)
    .filter((card) => card.archived)
    .sort((a, b) => archivedTime(b).localeCompare(archivedTime(a)))
}

/** Synthetic id of the pinned rightmost archive column (not stored on the board). */
export const ARCHIVE_COLUMN_ID = '__archive__'

function archivedTime(card: Card): string {
  return card.archivedAt ?? card.updatedAt
}

/** Whether a card has been in the archive longer than the retention setting. */
export function isArchiveCardExpired(
  card: Card,
  retentionDays: number,
  now = Date.now()
): boolean {
  if (retentionDays <= 0) return false
  const time = Date.parse(archivedTime(card))
  if (Number.isNaN(time)) return false
  return now - time > retentionDays * 86_400_000
}

/** Archived cards shown in the archive column (fresh ones only). */
export function visibleArchiveCardsForBoard(
  board: Board,
  filters: Filters,
  retentionDays: number,
  now = Date.now()
): Card[] {
  const active = hasActiveFilters(filters)
  return archivedCardsForBoard(board).filter((card) => {
    if (isArchiveCardExpired(card, retentionDays, now)) return false
    if (active && !cardMatchesFilters(card, board, filters)) return false
    return true
  })
}

/** Archived cards hidden from the archive column because of the retention setting. */
export function hiddenArchiveCountForBoard(
  board: Board,
  retentionDays: number,
  now = Date.now()
): number {
  return archivedCardsForBoard(board).filter((card) =>
    isArchiveCardExpired(card, retentionDays, now)
  ).length
}
