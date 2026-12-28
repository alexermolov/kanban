import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Circle, FileText, Network, Search, SquareKanban } from 'lucide-react'
import type { TranslationKey } from '@shared/i18n'
import type { Board, Mindmap } from '@shared/types'
import { useI18n } from '@renderer/i18n'
import { cx } from '@renderer/lib/cx'
import { useAppStore } from '@renderer/store/store'
import { Modal } from '@renderer/components/ui/Modal'
import styles from './CommandPalette.module.css'

const LIMIT_PER_GROUP = 5

type PaletteItem =
  | { kind: 'board'; id: string; title: string; subtitle: string }
  | { kind: 'card'; id: string; boardId: string; title: string; subtitle: string }
  | { kind: 'mindmap'; id: string; title: string; subtitle: string }
  | { kind: 'node'; id: string; mindmapId: string; title: string; subtitle: string }

type IndexedItem = PaletteItem & { index: number }

interface PaletteGroup {
  kind: PaletteItem['kind']
  labelKey: TranslationKey
  items: IndexedItem[]
}

function matchTokens(haystack: string, tokens: string[]): boolean {
  const normalized = haystack.toLocaleLowerCase('ru-RU')
  return tokens.every((token) => normalized.includes(token))
}

function buildResults(
  boards: Board[],
  mindmaps: Mindmap[],
  query: string
): { groups: PaletteGroup[]; flat: IndexedItem[] } {
  const tokens = query
    .trim()
    .toLocaleLowerCase('ru-RU')
    .split(/\s+/)
    .filter(Boolean)
  const groups: PaletteGroup[] = []
  const flat: IndexedItem[] = []
  if (tokens.length === 0) return { groups, flat }

  const addGroup = (
    kind: PaletteItem['kind'],
    labelKey: TranslationKey,
    items: PaletteItem[]
  ) => {
    if (items.length === 0) return
    const indexed = items.map((item) => {
      const withIndex: IndexedItem = { ...item, index: flat.length }
      flat.push(withIndex)
      return withIndex
    })
    groups.push({ kind, labelKey, items: indexed })
  }

  const boardItems: PaletteItem[] = []
  for (const board of boards) {
    if (!matchTokens(`${board.title}\n${board.description}`, tokens)) continue
    boardItems.push({
      kind: 'board',
      id: board.id,
      title: board.title,
      subtitle: board.description
    })
    if (boardItems.length >= LIMIT_PER_GROUP) break
  }
  addGroup('board', 'palette.boards', boardItems)

  const cardItems: PaletteItem[] = []
  for (const board of boards) {
    for (const card of Object.values(board.cards)) {
      if (card.archived) continue
      const labelNames = card.labelIds
        .map((labelId) => board.labels.find((label) => label.id === labelId)?.name ?? '')
        .join(' ')
      if (!matchTokens(`${card.title}\n${card.description}\n${labelNames}`, tokens)) continue
      cardItems.push({
        kind: 'card',
        id: card.id,
        boardId: board.id,
        title: card.title,
        subtitle: board.title
      })
      if (cardItems.length >= LIMIT_PER_GROUP) break
    }
    if (cardItems.length >= LIMIT_PER_GROUP) break
  }
  addGroup('card', 'palette.cards', cardItems)

  const mindmapItems: PaletteItem[] = []
  for (const mindmap of mindmaps) {
    if (!matchTokens(mindmap.title, tokens)) continue
    mindmapItems.push({ kind: 'mindmap', id: mindmap.id, title: mindmap.title, subtitle: '' })
    if (mindmapItems.length >= LIMIT_PER_GROUP) break
  }
  addGroup('mindmap', 'palette.mindmaps', mindmapItems)

  const nodeItems: PaletteItem[] = []
  for (const mindmap of mindmaps) {
    for (const node of Object.values(mindmap.nodes)) {
      if (!matchTokens(node.text, tokens)) continue
      nodeItems.push({
        kind: 'node',
        id: node.id,
        mindmapId: mindmap.id,
        title: node.text,
        subtitle: mindmap.title
      })
      if (nodeItems.length >= LIMIT_PER_GROUP) break
    }
    if (nodeItems.length >= LIMIT_PER_GROUP) break
  }
  addGroup('node', 'palette.nodes', nodeItems)

  return { groups, flat }
}

function itemIcon(kind: PaletteItem['kind']) {
  switch (kind) {
    case 'board':
      return <SquareKanban size={16} />
    case 'card':
      return <FileText size={16} />
    case 'mindmap':
      return <Network size={16} />
    default:
      return <Circle size={12} />
  }
}

interface CommandPaletteProps {
  open: boolean
  onClose: () => void
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const { t } = useI18n()
  const boards = useAppStore((state) => state.boards)
  const mindmaps = useAppStore((state) => state.mindmaps)
  const setMode = useAppStore((state) => state.setMode)
  const setActiveBoard = useAppStore((state) => state.setActiveBoard)
  const setActiveMindmap = useAppStore((state) => state.setActiveMindmap)
  const requestRevealCard = useAppStore((state) => state.requestRevealCard)
  const requestFocusNode = useAppStore((state) => state.requestFocusNode)

  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    setQuery('')
    setActiveIndex(0)
  }, [open])

  const { groups, flat } = useMemo(
    () => buildResults(boards, mindmaps, query),
    [boards, mindmaps, query]
  )

  const safeIndex = flat.length === 0 ? 0 : Math.min(activeIndex, flat.length - 1)

  useEffect(() => {
    const active = listRef.current?.querySelector<HTMLElement>('[data-active="true"]')
    active?.scrollIntoView({ block: 'nearest' })
  }, [safeIndex, flat.length])

  const handleSelect = (item: PaletteItem) => {
    if (item.kind === 'board') {
      setMode('kanban')
      setActiveBoard(item.id)
    } else if (item.kind === 'card') {
      setMode('kanban')
      setActiveBoard(item.boardId)
      requestRevealCard(item.boardId, item.id)
    } else if (item.kind === 'mindmap') {
      setMode('mindmap')
      setActiveMindmap(item.id)
    } else if (item.kind === 'node') {
      setMode('mindmap')
      setActiveMindmap(item.mindmapId)
      requestFocusNode(item.mindmapId, item.id)
    }
    onClose()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (flat.length === 0) return
      setActiveIndex((safeIndex + 1) % flat.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (flat.length === 0) return
      setActiveIndex((safeIndex - 1 + flat.length) % flat.length)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const item = flat[safeIndex]
      if (item) handleSelect(item)
    }
  }

  return (
    <Modal open={open} onClose={onClose} size="md" hideHeader>
      <div className={styles.palette}>
        <div className={styles.searchRow}>
          <Search size={16} className={styles.searchIcon} aria-hidden />
          <input
            className={styles.input}
            value={query}
            data-autofocus
            placeholder={t('palette.placeholder')}
            aria-label={t('palette.title')}
            spellCheck={false}
            onChange={(event) => {
              setQuery(event.target.value)
              setActiveIndex(0)
            }}
            onKeyDown={handleKeyDown}
          />
        </div>

        <div className={styles.results} ref={listRef} role="listbox" aria-label={t('palette.title')}>
          {flat.length === 0 ? (
            <p className={styles.empty}>
              {query.trim() ? t('palette.noResults') : t('palette.empty')}
            </p>
          ) : (
            groups.map((group) => (
              <div key={group.kind} className={styles.group}>
                <div className={styles.groupLabel}>{t(group.labelKey)}</div>
                {group.items.map((item) => {
                  const active = item.index === safeIndex
                  return (
                    <button
                      key={`${item.kind}:${item.id}`}
                      type="button"
                      role="option"
                      aria-selected={active}
                      data-active={active ? 'true' : undefined}
                      className={cx(styles.item, active && styles.itemActive)}
                      onMouseMove={() => setActiveIndex(item.index)}
                      onClick={() => handleSelect(item)}
                    >
                      <span className={styles.itemIcon}>{itemIcon(item.kind)}</span>
                      <span className={styles.itemText}>
                        <span className={styles.itemTitle}>{item.title}</span>
                        {item.subtitle && (
                          <span className={styles.itemSubtitle}>{item.subtitle}</span>
                        )}
                      </span>
                    </button>
                  )
                })}
              </div>
            ))
          )}
        </div>

        <div className={styles.footer}>{t('palette.hint')}</div>
      </div>
    </Modal>
  )
}
