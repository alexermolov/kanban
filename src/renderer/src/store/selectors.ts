import { dateKeyFromToday, formatDateKey } from '@shared/utils'
import type { Board, Card, Column, Filters } from '@shared/types'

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
  if (card.archived) return false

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

export function visibleCardsForColumn(board: Board, column: Column, filters: Filters): Card[] {
  const cards: Card[] = []
  for (const cardId of column.cardIds) {
    const card = board.cards[cardId]
    if (card && !card.archived) cards.push(card)
  }
  if (!hasActiveFilters(filters)) return cards
  return cards.filter((card) => cardMatchesFilters(card, board, filters))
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
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}
