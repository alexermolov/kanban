import type { Board, Card, Column, Filters } from '@shared/types'

/** Shared immutable empty filter object, safe to use as a selector fallback. */
export const EMPTY_FILTERS: Filters = { search: '', labelIds: [], priorities: [] }

export function hasActiveFilters(filters: Filters): boolean {
  return filters.search.trim() !== '' || filters.labelIds.length > 0 || filters.priorities.length > 0
}

export function activeFilterCount(filters: Filters): number {
  return (
    (filters.search.trim() !== '' ? 1 : 0) +
    filters.labelIds.length +
    filters.priorities.length
  )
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

  return true
}

export function visibleCardsForColumn(board: Board, column: Column, filters: Filters): Card[] {
  const cards = column.cardIds
    .map((cardId) => board.cards[cardId])
    .filter((card): card is Card => Boolean(card))
  if (!hasActiveFilters(filters)) return cards
  return cards.filter((card) => cardMatchesFilters(card, board, filters))
}

export function countVisibleCards(board: Board, filters: Filters): number {
  if (!hasActiveFilters(filters)) return Object.keys(board.cards).length
  let count = 0
  for (const column of board.columns) {
    count += visibleCardsForColumn(board, column, filters).length
  }
  return count
}
