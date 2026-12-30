import {
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode
} from 'react'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCenter,
  closestCorners,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent
} from '@dnd-kit/core'
import { SortableContext, horizontalListSortingStrategy } from '@dnd-kit/sortable'
import { Plus, SquareKanban } from 'lucide-react'
import { BOARD_BACKGROUNDS } from '@shared/constants'
import type { Board, Card, Column } from '@shared/types'
import { useI18n } from '@renderer/i18n'
import { useResolvedTheme } from '@renderer/hooks/useResolvedTheme'
import {
  ARCHIVE_COLUMN_ID,
  EMPTY_FILTERS,
  activeFilterCount,
  archivedCardsForBoard,
  countVisibleCards,
  hasActiveFilters
} from '@renderer/store/selectors'
import { useAppStore } from '@renderer/store/store'
import { Button } from '@renderer/components/ui/Button'
import { ConfirmDialog } from '@renderer/components/ui/ConfirmDialog'
import { CardModal } from '@renderer/components/card/CardModal'
import { ArchiveModal } from './ArchiveModal'
import { BoardColumn } from './BoardColumn'
import { BoardHeader } from './BoardHeader'
import { CardPreview } from './CardPreview'
import { ColumnPreview } from './ColumnPreview'
import { LabelManagerModal } from './LabelManagerModal'
import { WipLimitModal } from './WipLimitModal'
import styles from './BoardView.module.css'

interface ConfirmState {
  title: string
  message: string
  confirmLabel: string
  onConfirm: () => void
}

interface ActiveDrag {
  type: 'card' | 'column'
  id: string
}

function findCardColumnId(board: Board, cardId: string): string | null {
  return board.columns.find((column) => column.cardIds.includes(cardId))?.id ?? null
}

function droppableType(
  containers: { id: unknown; data: { current?: Record<string, unknown> } }[],
  id: unknown
): string | undefined {
  const container = containers.find((item) => item.id === id)
  const type = container?.data.current?.type
  return typeof type === 'string' ? type : undefined
}

export function BoardView() {
  const { t, tc } = useI18n()
  const board = useAppStore(
    (state) => state.boards.find((item) => item.id === state.activeBoardId) ?? null
  )
  const boardsCount = useAppStore((state) => state.boards.length)
  const filters = useAppStore((state) => {
    if (!state.activeBoardId) return EMPTY_FILTERS
    return state.filtersByBoard[state.activeBoardId] ?? EMPTY_FILTERS
  })
  const background = useAppStore((state) => state.settings.background)
  const confirmDelete = useAppStore((state) => state.settings.confirmDelete)
  const createBoard = useAppStore((state) => state.createBoard)
  const addColumn = useAppStore((state) => state.addColumn)

  const resolvedTheme = useResolvedTheme()

  const [openCardId, setOpenCardId] = useState<string | null>(null)
  const [labelsOpen, setLabelsOpen] = useState(false)
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [wipColumnId, setWipColumnId] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<ConfirmState | null>(null)
  const [activeDrag, setActiveDrag] = useState<ActiveDrag | null>(null)
  const dragRef = useRef<'card' | 'column' | null>(null)

  const boardId = board?.id ?? null
  const pendingReveal = useAppStore((state) => state.pendingRevealCard)

  // Switching boards should never leave another board's modal open.
  useEffect(() => {
    setOpenCardId(null)
    setLabelsOpen(false)
    setArchiveOpen(false)
    setWipColumnId(null)
    setConfirm(null)
  }, [boardId])

  // Global search can ask the board to open a specific card after navigation.
  useEffect(() => {
    if (!pendingReveal || !boardId) return
    if (pendingReveal.boardId !== boardId) return
    setOpenCardId(pendingReveal.cardId)
    useAppStore.getState().clearPendingRevealCard()
  }, [pendingReveal, boardId])

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))

  const collisionDetection = useCallback<CollisionDetection>((args) => {
    const activeType = (args.active.data.current as { type?: string } | undefined)?.type

    if (activeType === 'column') {
      const containers = args.droppableContainers.filter(
        (container) => container.data.current?.type === 'column'
      )
      return closestCenter({ ...args, droppableContainers: containers })
    }

    const pointerCollisions = pointerWithin(args)
    if (pointerCollisions.length > 0) {
      const cardCollision = pointerCollisions.find(
        (collision) => droppableType(args.droppableContainers, collision.id) === 'card'
      )
      const first = cardCollision ?? pointerCollisions[0]
      if (first) return [first]
    }

    return closestCorners(args)
  }, [])

  const backgroundDef = BOARD_BACKGROUNDS.find((def) => def.id === background)
  const backgroundImage = backgroundDef
    ? resolvedTheme === 'dark'
      ? backgroundDef.dark
      : backgroundDef.light
    : 'transparent'
  const rootStyle: CSSProperties =
    backgroundImage !== 'transparent' ? { backgroundImage } : {}

  if (!board) {
    return (
      <div className={styles.boardView} style={rootStyle}>
        <div className={styles.empty}>
          <div className={styles.emptyIcon}>
            <SquareKanban size={26} />
          </div>
          <h2 className={styles.emptyTitle}>
            {boardsCount === 0 ? t('board.emptyTitleNone') : t('board.emptyTitleSelect')}
          </h2>
          <p className={styles.emptyText}>
            {boardsCount === 0 ? t('board.emptyTextNone') : t('board.emptyTextSelect')}
          </p>
          {boardsCount === 0 && (
            <Button variant="primary" icon={<Plus size={16} />} onClick={() => createBoard()}>
              {t('board.create')}
            </Button>
          )}
        </div>
      </div>
    )
  }

  const hasFilters = hasActiveFilters(filters)
  const filterCount = activeFilterCount(filters)
  const visibleCount = countVisibleCards(board, filters)
  const wipColumn = wipColumnId
    ? (board.columns.find((column) => column.id === wipColumnId) ?? null)
    : null
  const openCard = openCardId ? board.cards[openCardId] : undefined

  // The archive is a virtual column pinned after the regular columns.
  const archiveColumn: Column = {
    id: ARCHIVE_COLUMN_ID,
    title: t('archive.columnTitle'),
    cardIds: archivedCardsForBoard(board).map((card) => card.id),
    wipLimit: null,
    color: null,
    sortBy: null
  }
  const columns: Column[] = [...board.columns, archiveColumn]

  const closeModals = () => {
    setOpenCardId(null)
    setLabelsOpen(false)
    setArchiveOpen(false)
    setWipColumnId(null)
  }

  // --- Drag and drop -------------------------------------------------------

  const handleDragStart = (event: DragStartEvent) => {
    const activeType = (event.active.data.current as { type?: string } | undefined)?.type
    const type = activeType === 'column' ? 'column' : 'card'
    dragRef.current = type
    setActiveDrag({ type, id: String(event.active.id) })
    useAppStore.getState().beginTransaction()
  }

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event
    if (!over || dragRef.current !== 'card') return

    const store = useAppStore.getState()
    const boardIdValue = store.activeBoardId
    if (!boardIdValue) return
    const currentBoard = store.boards.find((item) => item.id === boardIdValue)
    if (!currentBoard) return

    const activeId = String(active.id)
    const overId = String(over.id)
    const activeCard = currentBoard.cards[activeId]
    if (!activeCard) return
    const overType = (over.data.current as { type?: string } | undefined)?.type
    const overCard = currentBoard.cards[overId]
    const overIsArchiveCard = overCard?.archived === true
    const overIsArchiveColumn = overType === 'column' && overId === ARCHIVE_COLUMN_ID

    // Dragging an archived card out of the archive restores it to a regular column.
    if (activeCard.archived) {
      if (overIsArchiveCard || overIsArchiveColumn) return
      let toColumn: Column | undefined
      let targetIndex = 0
      if (overType === 'column') {
        toColumn = currentBoard.columns.find((column) => column.id === overId)
        if (toColumn) targetIndex = toColumn.cardIds.length
      } else if (overType === 'card') {
        const toColumnId = findCardColumnId(currentBoard, overId)
        toColumn = currentBoard.columns.find((column) => column.id === toColumnId)
        if (toColumn) {
          const overIndex = toColumn.cardIds.indexOf(overId)
          targetIndex =
            toColumn.sortBy != null || overIndex === -1
              ? toColumn.cardIds.length
              : overIndex
        }
      }
      if (!toColumn) return
      store.restoreCard(boardIdValue, activeId)
      store.moveCard(boardIdValue, activeId, toColumn.id, targetIndex)
      return
    }

    // Dropping a regular card onto the archive archives it.
    if (overIsArchiveCard || overIsArchiveColumn) {
      store.archiveCard(boardIdValue, activeId)
      return
    }

    const fromColumnId = findCardColumnId(currentBoard, activeId)
    if (!fromColumnId) return

    if (overType === 'card') {
      const toColumnId = findCardColumnId(currentBoard, overId)
      if (!toColumnId || toColumnId === fromColumnId) return
      const toColumn = currentBoard.columns.find((column) => column.id === toColumnId)
      if (!toColumn) return
      const targetIndex =
        toColumn.sortBy != null ? toColumn.cardIds.length : toColumn.cardIds.indexOf(overId)
      if (targetIndex === -1) return
      store.moveCard(boardIdValue, activeId, toColumnId, targetIndex)
      return
    }

    if (overType === 'column') {
      const toColumnId = overId
      if (toColumnId === fromColumnId) return
      const toColumn = currentBoard.columns.find((column) => column.id === toColumnId)
      if (!toColumn) return
      const targetIndex = toColumn.sortBy != null ? toColumn.cardIds.length : toColumn.cardIds.length
      store.moveCard(boardIdValue, activeId, toColumnId, targetIndex)
    }
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    const type = dragRef.current
    dragRef.current = null
    setActiveDrag(null)

    const store = useAppStore.getState()
    const boardIdValue = store.activeBoardId
    const currentBoard = boardIdValue
      ? store.boards.find((item) => item.id === boardIdValue)
      : undefined

    if (!over || !boardIdValue || !currentBoard) {
      store.cancelTransaction()
      return
    }

    const activeId = String(active.id)
    const overId = String(over.id)

    if (type === 'column') {
      if (activeId !== overId) store.reorderColumns(boardIdValue, activeId, overId)
      store.commitTransaction()
      return
    }

    const fromColumnId = findCardColumnId(currentBoard, activeId)
    const activeCard = currentBoard.cards[activeId]
    if (!activeCard) {
      store.cancelTransaction()
      return
    }

    const overType = (over.data.current as { type?: string } | undefined)?.type
    const overCard = currentBoard.cards[overId]
    const overIsArchiveCard = overCard?.archived === true
    const overIsArchiveColumn = overType === 'column' && overId === ARCHIVE_COLUMN_ID

    if (activeCard.archived) {
      if (!overIsArchiveCard && !overIsArchiveColumn) {
        if (overType === 'card') {
          const toColumnId = findCardColumnId(currentBoard, overId)
          const toColumn = toColumnId
            ? currentBoard.columns.find((column) => column.id === toColumnId)
            : undefined
          if (toColumn) {
            const overIndex = toColumn.cardIds.indexOf(overId)
            const targetIndex =
              toColumn.sortBy != null || overIndex === -1
                ? toColumn.cardIds.length
                : overIndex
            store.restoreCard(boardIdValue, activeId)
            store.moveCard(boardIdValue, activeId, toColumn.id, targetIndex)
          }
        } else if (overType === 'column') {
          const toColumn = currentBoard.columns.find((column) => column.id === overId)
          if (toColumn) {
            store.restoreCard(boardIdValue, activeId)
            store.moveCard(boardIdValue, activeId, toColumn.id, toColumn.cardIds.length)
          }
        }
      }
      store.commitTransaction()
      return
    }

    if (overIsArchiveCard || overIsArchiveColumn) {
      store.archiveCard(boardIdValue, activeId)
      store.commitTransaction()
      return
    }

    if (!fromColumnId) {
      store.cancelTransaction()
      return
    }

    if (overType === 'card') {
      const toColumnId = findCardColumnId(currentBoard, overId) ?? fromColumnId
      const toColumn = currentBoard.columns.find((column) => column.id === toColumnId)
      const overIndex = toColumn ? toColumn.cardIds.indexOf(overId) : -1
      if (toColumn && overIndex !== -1) {
        if (toColumn.sortBy != null && fromColumnId === toColumnId) {
          // ignore manual reorder inside sorted column
        } else {
          const targetIndex = toColumn.sortBy != null ? toColumn.cardIds.length : overIndex
          store.moveCard(boardIdValue, activeId, toColumnId, targetIndex)
        }
      }
    } else {
      const toColumn = currentBoard.columns.find((column) => column.id === overId)
      if (toColumn) {
        const targetIndex = toColumn.sortBy != null ? toColumn.cardIds.length : toColumn.cardIds.length
        store.moveCard(boardIdValue, activeId, toColumn.id, targetIndex)
      }
    }

    store.commitTransaction()
  }

  const handleDragCancel = () => {
    dragRef.current = null
    setActiveDrag(null)
    useAppStore.getState().cancelTransaction()
  }

  let overlay: ReactNode = null
  if (activeDrag) {
    if (activeDrag.type === 'card') {
      const card = board.cards[activeDrag.id]
      if (card) overlay = <CardPreview card={card} labels={board.labels} />
    } else {
      const column = board.columns.find((item) => item.id === activeDrag.id)
      if (column) overlay = <ColumnPreview column={column} count={column.cardIds.length} />
    }
  }

  // --- Confirmation-aware destructive actions -------------------------------

  const requestDeleteCard = (card: Card) => {
    const run = () => {
      const store = useAppStore.getState()
      store.deleteCard(board.id, card.id)
      setOpenCardId((current) => (current === card.id ? null : current))
    }
    if (!confirmDelete) {
      run()
      return
    }
    setConfirm({
      title: t('confirm.deleteCard.title'),
      message: t('confirm.deleteCard.message', { title: card.title }),
      confirmLabel: t('common.delete'),
      onConfirm: () => {
        setConfirm(null)
        run()
      }
    })
  }

  const requestClearColumn = (column: Column) => {
    if (column.cardIds.length === 0) return
    const run = () => useAppStore.getState().clearColumn(board.id, column.id)
    if (!confirmDelete) {
      run()
      return
    }
    setConfirm({
      title: t('confirm.clearColumn.title'),
      message: t('confirm.clearColumn.message', {
        title: column.title,
        cards: tc(column.cardIds.length, 'card')
      }),
      confirmLabel: t('common.clear'),
      onConfirm: () => {
        setConfirm(null)
        run()
      }
    })
  }

  const requestDeleteColumn = (column: Column) => {
    const run = () => useAppStore.getState().deleteColumn(board.id, column.id)
    if (!confirmDelete || column.cardIds.length === 0) {
      run()
      return
    }
    setConfirm({
      title: t('confirm.deleteColumn.title'),
      message: t('confirm.deleteColumn.message', {
        title: column.title,
        cards: tc(column.cardIds.length, 'card')
      }),
      confirmLabel: t('common.delete'),
      onConfirm: () => {
        setConfirm(null)
        run()
      }
    })
  }

  const requestDuplicateBoard = () => {
    useAppStore.getState().duplicateBoard(board.id)
    closeModals()
  }

  const requestDeleteBoard = () => {
    const count = Object.keys(board.cards).length
    const run = () => {
      closeModals()
      useAppStore.getState().deleteBoard(board.id)
    }
    if (!confirmDelete) {
      run()
      return
    }
    setConfirm({
      title: t('confirm.deleteBoard.title'),
      message: t('confirm.deleteBoard.message', {
        title: board.title,
        cards: tc(count, 'card')
      }),
      confirmLabel: t('common.delete'),
      onConfirm: () => {
        setConfirm(null)
        run()
      }
    })
  }

  // --- Render ----------------------------------------------------------------

  return (
    <div className={styles.boardView} style={rootStyle}>
      <BoardHeader
        board={board}
        filters={filters}
        hasFilters={hasFilters}
        activeFilterCount={filterCount}
        visibleCount={visibleCount}
        onOpenLabels={() => setLabelsOpen(true)}
        onOpenArchive={() => setArchiveOpen(true)}
        onRequestDuplicateBoard={requestDuplicateBoard}
        onRequestDeleteBoard={requestDeleteBoard}
      />

      {board.columns.length === 0 ? (
        <div className={styles.noColumns}>
          <p className={styles.noColumnsText}>{t('board.noColumns')}</p>
          <Button
            variant="primary"
            icon={<Plus size={16} />}
            onClick={() => addColumn(board.id, t('default.columnTitle'))}
          >
            {t('board.addColumn')}
          </Button>
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={collisionDetection}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
        >
          <div className={styles.boardArea}>
            <SortableContext
              items={columns.map((column) => column.id)}
              strategy={horizontalListSortingStrategy}
            >
              <div className={styles.columns}>
                {columns.map((column) => (
                  <Fragment key={column.id}>
                    {column.id === ARCHIVE_COLUMN_ID && (
                      <button
                        type="button"
                        className={styles.addColumnTile}
                        onClick={() => addColumn(board.id, t('default.columnTitle'))}
                      >
                        <Plus size={16} />
                        <span>{t('board.addColumn')}</span>
                      </button>
                    )}
                    <BoardColumn
                      board={board}
                      column={column}
                      filters={filters}
                      hasFilters={hasFilters}
                      dragDisabled={hasFilters}
                      onOpenCard={setOpenCardId}
                      onRequestWip={(target) => setWipColumnId(target.id)}
                      onRequestClear={requestClearColumn}
                      onRequestDeleteColumn={requestDeleteColumn}
                      onRequestDeleteCard={requestDeleteCard}
                      onOpenArchive={() => setArchiveOpen(true)}
                    />
                  </Fragment>
                ))}
              </div>
            </SortableContext>
            <DragOverlay
              dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.2, 0, 0, 1)' }}
            >
              {overlay}
            </DragOverlay>
          </div>
        </DndContext>
      )}

      {openCard && openCardId && (
        <CardModal
          key={openCardId}
          boardId={board.id}
          cardId={openCardId}
          onClose={() => setOpenCardId(null)}
          onOpenLabels={() => setLabelsOpen(true)}
        />
      )}

      {labelsOpen && (
        <LabelManagerModal boardId={board.id} onClose={() => setLabelsOpen(false)} />
      )}

      {archiveOpen && <ArchiveModal boardId={board.id} onClose={() => setArchiveOpen(false)} />}

      {wipColumn && (
        <WipLimitModal
          open
          column={wipColumn}
          onClose={() => setWipColumnId(null)}
          onSubmit={(limit) => {
            useAppStore.getState().setWipLimit(board.id, wipColumn.id, limit)
            setWipColumnId(null)
          }}
        />
      )}

      <ConfirmDialog
        open={confirm !== null}
        title={confirm?.title ?? ''}
        message={confirm?.message}
        confirmLabel={confirm?.confirmLabel}
        onConfirm={() => confirm?.onConfirm()}
        onCancel={() => setConfirm(null)}
      />
    </div>
  )
}
