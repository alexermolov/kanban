import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent
} from 'react'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Archive, ArrowUpDown, Check, GripVertical, MoreHorizontal, Palette, Plus, SlidersHorizontal, Trash2, X } from 'lucide-react'
import { ACCENT_ELEMENT_COLORS } from '@shared/constants'
import type { Board, Card, Column, Filters } from '@shared/types'
import { useI18n } from '@renderer/i18n'
import { NEW_CARD_EVENT } from '@renderer/hooks/useHotkeys'
import { cx } from '@renderer/lib/cx'
import { IconButton } from '@renderer/components/ui/IconButton'
import { Menu } from '@renderer/components/ui/Menu'
import {
  ARCHIVE_COLUMN_ID,
  hiddenArchiveCountForBoard,
  visibleArchiveCardsForBoard,
  visibleCardsForColumn
} from '@renderer/store/selectors'
import { useAppStore } from '@renderer/store/store'
import { CardComposer } from './CardComposer'
import { CardItem } from './CardItem'
import { ColorSwatches } from './ColorSwatches'
import styles from './BoardColumn.module.css'

const SORT_TRANSITION = { duration: 200, easing: 'cubic-bezier(0.2, 0, 0, 1)' }

interface BoardColumnProps {
  board: Board
  column: Column
  filters: Filters
  hasFilters: boolean
  dragDisabled: boolean
  onOpenCard: (cardId: string) => void
  onRequestWip: (column: Column) => void
  onRequestClear: (column: Column) => void
  onRequestDeleteColumn: (column: Column) => void
  onRequestDeleteCard: (card: Card) => void
  onOpenArchive: () => void
}

export function BoardColumn({
  board,
  column,
  filters,
  hasFilters,
  dragDisabled,
  onOpenCard,
  onRequestWip,
  onRequestClear,
  onRequestDeleteColumn,
  onRequestDeleteCard,
  onOpenArchive
}: BoardColumnProps) {
  const { t } = useI18n()
  const isArchive = column.id === ARCHIVE_COLUMN_ID
  const retentionDays = useAppStore((state) => state.settings.archiveRetentionDays)
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging, isOver } =
    useSortable({
      id: column.id,
      data: { type: 'column' },
      // The archive column is pinned in place but still accepts dropped cards.
      disabled: isArchive ? { draggable: true, droppable: dragDisabled } : dragDisabled,
      transition: SORT_TRANSITION
    })

  const renameColumn = useAppStore((state) => state.renameColumn)
  const setColumnColor = useAppStore((state) => state.setColumnColor)
  const setColumnSortBy = useAppStore((state) => state.setColumnSortBy)
  const addCard = useAppStore((state) => state.addCard)
  const duplicateCard = useAppStore((state) => state.duplicateCard)

  const [titleDraft, setTitleDraft] = useState(column.title)
  const cancelledRef = useRef(false)
  const cardsRef = useRef<HTMLDivElement>(null)
  const [composerOpen, setComposerOpen] = useState(false)

  useEffect(() => {
    const handleNewCard = (event: Event) => {
      const customEvent = event as CustomEvent<{ columnId: string }>
      if (customEvent.detail?.columnId === column.id) {
        setComposerOpen(true)
      }
    }
    window.addEventListener(NEW_CARD_EVENT, handleNewCard)
    return () => window.removeEventListener(NEW_CARD_EVENT, handleNewCard)
  }, [column.id])

  useEffect(() => {
    setTitleDraft(column.title)
  }, [column.title])

  const commitTitle = () => {
    if (cancelledRef.current) {
      cancelledRef.current = false
      setTitleDraft(column.title)
      return
    }
    const trimmed = titleDraft.trim()
    if (!trimmed) {
      setTitleDraft(column.title)
      return
    }
    if (trimmed !== column.title) renameColumn(board.id, column.id, trimmed)
  }

  const handleTitleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      event.currentTarget.blur()
    } else if (event.key === 'Escape') {
      cancelledRef.current = true
      setTitleDraft(column.title)
      event.currentTarget.blur()
    }
  }

  const visibleCards = isArchive
    ? visibleArchiveCardsForBoard(board, filters, retentionDays)
    : visibleCardsForColumn(board, column, filters)
  const visibleIds = visibleCards.map((card) => card.id)
  const hiddenArchiveCount = isArchive
    ? hiddenArchiveCountForBoard(board, retentionDays)
    : 0

  const total = isArchive ? visibleCards.length : column.cardIds.length
  const limit = column.wipLimit
  const countText = limit !== null ? `${total}/${limit}` : String(total)
  const countTitle =
    limit !== null
      ? t('column.countWithLimit', { total, limit })
      : t('column.count', { total })
  const countClass =
    limit !== null && total > limit
      ? styles.countDanger
      : limit !== null && total === limit
        ? styles.countWarn
        : undefined

  const handleComposerSubmit = (title: string) => {
    addCard(board.id, column.id, title)
    requestAnimationFrame(() => {
      const list = cardsRef.current
      if (list) list.scrollTo({ top: list.scrollHeight })
    })
  }

  const handleComposerClose = () => setComposerOpen(false)

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition: transition ?? undefined,
    ...(column.color ? { '--column-color': column.color } : {})
  }

  return (
    <section
      ref={setNodeRef}
      style={style}
      aria-label={t('column.regionLabel', { title: column.title })}
      className={cx(
        styles.column,
        isArchive && styles.archiveColumn,
        isOver && !isDragging && styles.over,
        isDragging && styles.dragging
      )}
      {...(column.color ? { 'data-column-color': '' } : {})}
      {...(isArchive ? { 'data-archive-column': '' } : {})}
    >
      <header className={styles.header}>
        {isArchive ? (
          <span className={styles.archiveBadge} aria-hidden>
            <Archive size={15} />
          </span>
        ) : (
          <button
            type="button"
            ref={setActivatorNodeRef}
            className={cx(styles.grip, dragDisabled && styles.gripDisabled)}
            aria-label={t('column.moveLabel')}
            title={t('column.dragTitle')}
            disabled={dragDisabled}
            {...attributes}
            {...listeners}
          >
            <GripVertical size={15} />
          </button>
        )}
        {isArchive ? (
          <span className={styles.archiveTitle}>{t('archive.columnTitle')}</span>
        ) : (
          <input
            className={styles.titleInput}
            value={titleDraft}
            onChange={(event) => setTitleDraft(event.target.value)}
            onBlur={commitTitle}
            onKeyDown={handleTitleKeyDown}
            placeholder={t('column.titlePlaceholder')}
            aria-label={t('column.titleLabel')}
            spellCheck={false}
          />
        )}
        <span className={cx(styles.count, countClass)} title={countTitle}>
          {countText}
        </span>
        {!isArchive && (
          <Menu
            items={[
              {
                key: 'color',
                label: t('column.color'),
                icon: <Palette size={15} />,
                render: ({ close }) => (
                  <ColorSwatches
                    colors={ACCENT_ELEMENT_COLORS}
                    selected={column.color}
                    noneLabel={t('column.colorNone')}
                    groupLabel={t('column.colorGroup')}
                    onSelect={(color) => setColumnColor(board.id, column.id, color)}
                    onClose={close}
                  />
                )
              },
              {
                key: 'sort',
                label: t('column.sort'),
                icon: <ArrowUpDown size={15} />,
                render: ({ close }) => (
                  <div className={styles.sortMenu}>
                    {(['manual', 'priority', 'dueDate', 'createdAt', 'title'] as const).map((mode) => {
                      const selected = (column.sortBy ?? 'manual') === mode
                      return (
                        <button
                          key={mode}
                          type="button"
                          className={cx(styles.sortOption, selected && styles.sortOptionActive)}
                          onClick={() => {
                            setColumnSortBy(board.id, column.id, mode === 'manual' ? null : mode)
                            close()
                          }}
                        >
                          {selected && <Check size={13} strokeWidth={3} />}
                          <span>{t(`sort.${mode}`)}</span>
                        </button>
                      )
                    })}
                  </div>
                )
              },
              {
                key: 'wip',
                label: t('column.wipLimit'),
                icon: <SlidersHorizontal size={15} />,
                onSelect: () => onRequestWip(column)
              },
              {
                key: 'clear',
                label: t('column.clear'),
                icon: <X size={15} />,
                disabled: total === 0,
                onSelect: () => onRequestClear(column)
              },
              {
                key: 'delete',
                label: t('column.delete'),
                icon: <Trash2 size={15} />,
                danger: true,
                separatorBefore: true,
                onSelect: () => onRequestDeleteColumn(column)
              }
            ]}
            trigger={(props) => (
              <IconButton label={t('column.actions')} size="sm" {...props}>
                <MoreHorizontal size={15} />
              </IconButton>
            )}
          />
        )}
      </header>

      <div ref={cardsRef} className={styles.cards}>
        <SortableContext items={visibleIds} strategy={verticalListSortingStrategy}>
          {visibleCards.map((card) => (
            <CardItem
              key={card.id}
              boardId={board.id}
              card={card}
              columnId={column.id}
              labels={board.labels}
              dragDisabled={dragDisabled}
              onOpen={onOpenCard}
              onDuplicate={(cardId) => duplicateCard(board.id, cardId)}
              onRequestDelete={onRequestDeleteCard}
            />
          ))}
        </SortableContext>
        {visibleCards.length === 0 && (
          <div className={styles.emptyHint}>
            {hasFilters
              ? t('column.emptyFiltered')
              : isArchive
                ? t('archive.columnEmpty')
                : t('column.emptyDrop')}
          </div>
        )}
      </div>

      <footer className={styles.footer}>
        {isArchive ? (
          <>
            <button type="button" className={styles.addCardButton} onClick={onOpenArchive}>
              <Archive size={15} />
              <span>{t('archive.open')}</span>
            </button>
            {hiddenArchiveCount > 0 && (
              <p className={styles.archiveHidden}>
                {t('archive.hiddenCount', { count: hiddenArchiveCount })}
              </p>
            )}
          </>
        ) : composerOpen ? (
          <CardComposer onSubmit={handleComposerSubmit} onClose={handleComposerClose} />
        ) : (
          <button
            type="button"
            className={styles.addCardButton}
            onClick={() => setComposerOpen(true)}
          >
            <Plus size={15} />
            <span>{t('column.addCard')}</span>
          </button>
        )}
      </footer>
    </section>
  )
}
