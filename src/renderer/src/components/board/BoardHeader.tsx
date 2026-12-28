import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Archive, Copy, MoreHorizontal, Plus, Search, Tags, Trash2, X } from 'lucide-react'
import type { Board, ChecklistFilter, DueFilter, Filters, Priority } from '@shared/types'
import { useI18n } from '@renderer/i18n'
import { useAppStore } from '@renderer/store/store'
import { Button } from '@renderer/components/ui/Button'
import { IconButton } from '@renderer/components/ui/IconButton'
import { Menu } from '@renderer/components/ui/Menu'
import { FilterPopover } from './FilterPopover'
import styles from './BoardHeader.module.css'

interface BoardHeaderProps {
  board: Board
  filters: Filters
  hasFilters: boolean
  activeFilterCount: number
  visibleCount: number
  onOpenLabels: () => void
  onOpenArchive: () => void
  onRequestDuplicateBoard: () => void
  onRequestDeleteBoard: () => void
}

export function BoardHeader({
  board,
  filters,
  hasFilters,
  activeFilterCount,
  visibleCount,
  onOpenLabels,
  onOpenArchive,
  onRequestDuplicateBoard,
  onRequestDeleteBoard
}: BoardHeaderProps) {
  const { t, tc } = useI18n()
  const renameBoard = useAppStore((state) => state.renameBoard)
  const addColumn = useAppStore((state) => state.addColumn)
  const setFilters = useAppStore((state) => state.setFilters)
  const resetFilters = useAppStore((state) => state.resetFilters)

  const [titleDraft, setTitleDraft] = useState(board.title)
  const cancelledRef = useRef(false)
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setTitleDraft(board.title)
  }, [board.title])

  const commitTitle = () => {
    if (cancelledRef.current) {
      cancelledRef.current = false
      setTitleDraft(board.title)
      return
    }
    const trimmed = titleDraft.trim()
    if (!trimmed) {
      setTitleDraft(board.title)
      return
    }
    if (trimmed !== board.title) renameBoard(board.id, trimmed)
  }

  const handleTitleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      event.currentTarget.blur()
    } else if (event.key === 'Escape') {
      cancelledRef.current = true
      setTitleDraft(board.title)
      event.currentTarget.blur()
    }
  }

  const toggleLabel = (labelId: string) => {
    const current = filters.labelIds
    const next = current.includes(labelId)
      ? current.filter((id) => id !== labelId)
      : [...current, labelId]
    setFilters(board.id, { labelIds: next })
  }

  const togglePriority = (priority: Priority) => {
    const current = filters.priorities
    const next = current.includes(priority)
      ? current.filter((value) => value !== priority)
      : [...current, priority]
    setFilters(board.id, { priorities: next })
  }

  const setDue = (due: DueFilter) => {
    setFilters(board.id, { due })
  }

  const setChecklist = (checklist: ChecklistFilter) => {
    setFilters(board.id, { checklist })
  }

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      if (filters.search) setFilters(board.id, { search: '' })
      else event.currentTarget.blur()
    }
  }

  const cardCount = Object.values(board.cards).filter((card) => !card.archived).length
  const archivedCount = Object.keys(board.cards).length - cardCount

  return (
    <header className={styles.header}>
      <div className={styles.top}>
        <div className={styles.heading}>
          <input
            className={styles.titleInput}
            value={titleDraft}
            onChange={(event) => setTitleDraft(event.target.value)}
            onBlur={commitTitle}
            onKeyDown={handleTitleKeyDown}
            placeholder={t('board.titlePlaceholder')}
            aria-label={t('board.titleLabel')}
            spellCheck={false}
          />
          <div className={styles.stats}>
            <span>{tc(board.columns.length, 'column')}</span>
            <span aria-hidden>·</span>
            <span>{tc(cardCount, 'card')}</span>
            {hasFilters && (
              <>
                <span aria-hidden>·</span>
                <span className={styles.found}>
                  {t('board.foundCount', { count: visibleCount })}
                </span>
              </>
            )}
          </div>
        </div>
        <div className={styles.actions}>
          <Button
            variant="secondary"
            icon={<Plus size={15} />}
            onClick={() => addColumn(board.id, t('default.columnTitle'))}
          >
            {t('board.addColumnButton')}
          </Button>
          <Menu
            items={[
              {
                key: 'duplicate',
                label: t('board.duplicate'),
                icon: <Copy size={15} />,
                onSelect: onRequestDuplicateBoard
              },
              {
                key: 'labels',
                label: t('board.manageLabels'),
                icon: <Tags size={15} />,
                onSelect: onOpenLabels
              },
              {
                key: 'archive',
                label:
                  archivedCount > 0
                    ? t('board.archiveWithCount', { count: archivedCount })
                    : t('board.archive'),
                icon: <Archive size={15} />,
                onSelect: onOpenArchive
              },
              {
                key: 'delete',
                label: t('board.delete'),
                icon: <Trash2 size={15} />,
                danger: true,
                separatorBefore: true,
                onSelect: onRequestDeleteBoard
              }
            ]}
            trigger={(props) => (
              <IconButton label={t('board.actions')} {...props}>
                <MoreHorizontal size={18} />
              </IconButton>
            )}
          />
        </div>
      </div>

      <div className={styles.toolbar}>
        <div className={styles.search}>
          <Search size={15} className={styles.searchIcon} aria-hidden />
          <input
            ref={searchRef}
            id="board-search"
            className={styles.searchInput}
            type="text"
            value={filters.search}
            placeholder={t('board.searchPlaceholder')}
            aria-label={t('board.searchLabel')}
            spellCheck={false}
            onChange={(event) => setFilters(board.id, { search: event.target.value })}
            onKeyDown={handleSearchKeyDown}
          />
          {filters.search !== '' && (
            <IconButton
              label={t('board.clearSearch')}
              size="sm"
              className={styles.searchClear}
              onClick={() => {
                setFilters(board.id, { search: '' })
                searchRef.current?.focus()
              }}
            >
              <X size={14} />
            </IconButton>
          )}
        </div>
        <FilterPopover
          board={board}
          filters={filters}
          activeCount={activeFilterCount}
          onToggleLabel={toggleLabel}
          onTogglePriority={togglePriority}
          onSetDue={setDue}
          onSetChecklist={setChecklist}
          onReset={() => resetFilters(board.id)}
        />
        <Button variant="ghost" icon={<Tags size={15} />} onClick={onOpenLabels}>
          {t('board.labels')}
        </Button>
        <div className={styles.spacer} />
        {hasFilters && (
          <Button
            variant="ghost"
            icon={<X size={15} />}
            onClick={() => resetFilters(board.id)}
          >
            {t('board.reset')}
          </Button>
        )}
      </div>
    </header>
  )
}
