import { create } from 'zustand'
import { HISTORY_LIMIT } from '@shared/constants'
import {
  DEFAULT_SETTINGS,
  createDemoState,
  createEmptyBoard,
  createEmptyColumn,
  createEmptyFilters,
  createEmptyMindmap,
  createMindmapNode
} from '@shared/defaults'
import { resolveLanguageFromLocale, translate } from '@shared/i18n'
import { collectSubtreeIds, findParentId, isDescendantOf } from '@shared/mindmap-tree'
import type {
  Board,
  Card,
  Filters,
  Label,
  Mindmap,
  MindmapLayout,
  MindmapNode,
  MindmapSide,
  PersistedState,
  Settings,
  SortMode,
  WorkspaceMode
} from '@shared/types'
import { clamp, newId } from '@shared/utils'
import { sanitizePersistedState } from '@shared/validation'
import {
  arrayMove,
  cloneBoard,
  cloneBoards,
  cloneMindmap,
  cloneMindmaps,
  moveCardInBoard,
  resolveActiveBoardId,
  resolveActiveMindmapId,
  snapshotsEqual,
  type Snapshot
} from './board-utils'

type CardPatch = Partial<
  Pick<
    Card,
    | 'title'
    | 'description'
    | 'labelIds'
    | 'dueDate'
    | 'dueTime'
    | 'reminderMinutes'
    | 'priority'
    | 'color'
    | 'checklist'
    | 'comments'
    | 'relatedCardIds'
  >
>
type LabelPatch = Partial<Pick<Label, 'name' | 'color'>>
type MindmapNodePatch = Partial<Pick<MindmapNode, 'text' | 'color' | 'collapsed' | 'done' | 'url'>>

interface AddMindmapNodeOptions {
  /** Insert the new node right after this sibling when it belongs to the parent. */
  afterNodeId?: string | null
  text?: string
  side?: MindmapSide
}

interface MoveMindmapNodeOptions {
  /** New side of the branch when the node is moved under the root. */
  side?: MindmapSide
}

export interface AppStore {
  hydrated: boolean
  mode: WorkspaceMode
  boards: Board[]
  activeBoardId: string | null
  mindmaps: Mindmap[]
  activeMindmapId: string | null
  settings: Settings
  /** Transient, per-board filter state. Never persisted. */
  filtersByBoard: Record<string, Filters>
  /** Transient: asks the board view to open a card after navigation. */
  pendingRevealCard: { boardId: string; cardId: string } | null
  /** Transient: asks the mindmap view to focus and center a node after navigation. */
  pendingFocusNode: { mindmapId: string; nodeId: string } | null
  historyPast: Snapshot[]
  historyFuture: Snapshot[]
  /** Number of active history transactions (drag, open modal, …). */
  txDepth: number

  hydrate: () => Promise<void>
  importState: (state: PersistedState) => void
  setMode: (mode: WorkspaceMode) => void

  createBoard: (title?: string) => string
  duplicateBoard: (boardId: string) => string | null
  deleteBoard: (boardId: string) => void
  renameBoard: (boardId: string, title: string) => void
  setActiveBoard: (boardId: string) => void

  addColumn: (boardId: string, title: string) => string | null
  renameColumn: (boardId: string, columnId: string, title: string) => void
  setColumnColor: (boardId: string, columnId: string, color: string | null) => void
  deleteColumn: (boardId: string, columnId: string) => void
  clearColumn: (boardId: string, columnId: string) => void
  setWipLimit: (boardId: string, columnId: string, limit: number | null) => void
  setColumnSortBy: (boardId: string, columnId: string, sortBy: SortMode | null) => void
  reorderColumns: (boardId: string, activeId: string, overId: string) => void

  addCard: (boardId: string, columnId: string, title: string) => string | null
  updateCard: (boardId: string, cardId: string, patch: CardPatch) => void
  deleteCard: (boardId: string, cardId: string) => void
  duplicateCard: (boardId: string, cardId: string) => string | null
  moveCard: (boardId: string, cardId: string, toColumnId: string, toIndex: number) => void

  archiveCard: (boardId: string, cardId: string) => void
  restoreCard: (boardId: string, cardId: string) => void
  requestRevealCard: (boardId: string, cardId: string) => void
  clearPendingRevealCard: () => void
  requestFocusNode: (mindmapId: string, nodeId: string) => void
  clearPendingFocusNode: () => void

  addLabel: (boardId: string, name: string, color: string) => string | null
  updateLabel: (boardId: string, labelId: string, patch: LabelPatch) => void
  deleteLabel: (boardId: string, labelId: string) => void

  createMindmap: (title?: string) => string
  importMindmap: (mindmap: Mindmap) => string
  duplicateMindmap: (mindmapId: string) => string | null
  deleteMindmap: (mindmapId: string) => void
  renameMindmap: (mindmapId: string, title: string) => void
  setActiveMindmap: (mindmapId: string) => void
  setMindmapLayout: (mindmapId: string, layout: MindmapLayout) => void

  addMindmapNode: (
    mindmapId: string,
    parentId: string,
    options?: AddMindmapNodeOptions
  ) => string | null
  updateMindmapNode: (mindmapId: string, nodeId: string, patch: MindmapNodePatch) => void
  setMindmapNodeDone: (mindmapId: string, nodeId: string, done: boolean) => void
  deleteMindmapNode: (mindmapId: string, nodeId: string) => void
  moveMindmapNode: (
    mindmapId: string,
    nodeId: string,
    targetParentId: string,
    targetIndex: number,
    options?: MoveMindmapNodeOptions
  ) => void
  setMindmapNodeSide: (mindmapId: string, nodeId: string, side: MindmapSide) => void

  updateSettings: (patch: Partial<Settings>) => void
  setFilters: (boardId: string, patch: Partial<Filters>) => void
  resetFilters: (boardId: string) => void

  beginTransaction: () => void
  commitTransaction: () => void
  cancelTransaction: () => void
  undo: () => void
  redo: () => void
}

/**
 * Snapshots captured when a transaction starts. Kept outside of the store
 * because they are only read when a transaction is committed or cancelled.
 */
let txSnapshots: Snapshot[] = []

export const useAppStore = create<AppStore>()((set, get) => {
  const takeSnapshot = (state: Pick<AppStore, 'boards' | 'mindmaps'>): Snapshot => ({
    boards: cloneBoards(state.boards),
    mindmaps: cloneMindmaps(state.mindmaps)
  })

  const applyMutation = (updater: (boards: Board[]) => Board[]): void => {
    const state = get()
    const next = updater(state.boards)
    if (next === state.boards) return
    if (state.txDepth === 0) {
      set({
        boards: next,
        historyPast: [...state.historyPast, takeSnapshot(state)].slice(-HISTORY_LIMIT),
        historyFuture: []
      })
    } else {
      set({ boards: next })
    }
  }

  const mutateBoard = (boardId: string, updater: (board: Board) => Board): void => {
    applyMutation((boards) => {
      const index = boards.findIndex((board) => board.id === boardId)
      const current = boards[index]
      if (!current) return boards
      const updated = updater(current)
      if (updated === current) return boards
      const next = boards.slice()
      next[index] = { ...updated, updatedAt: new Date().toISOString() }
      return next
    })
  }

  const applyMindmapMutation = (updater: (mindmaps: Mindmap[]) => Mindmap[]): void => {
    const state = get()
    const next = updater(state.mindmaps)
    if (next === state.mindmaps) return
    if (state.txDepth === 0) {
      set({
        mindmaps: next,
        historyPast: [...state.historyPast, takeSnapshot(state)].slice(-HISTORY_LIMIT),
        historyFuture: []
      })
    } else {
      set({ mindmaps: next })
    }
  }

  const mutateMindmap = (mindmapId: string, updater: (mindmap: Mindmap) => Mindmap): void => {
    applyMindmapMutation((mindmaps) => {
      const index = mindmaps.findIndex((mindmap) => mindmap.id === mindmapId)
      const current = mindmaps[index]
      if (!current) return mindmaps
      const updated = updater(current)
      if (updated === current) return mindmaps
      const next = mindmaps.slice()
      next[index] = { ...updated, updatedAt: new Date().toISOString() }
      return next
    })
  }

  return {
    hydrated: false,
    mode: 'kanban',
    boards: [],
    activeBoardId: null,
    mindmaps: [],
    activeMindmapId: null,
    settings: DEFAULT_SETTINGS,
    filtersByBoard: {},
    pendingRevealCard: null,
    pendingFocusNode: null,
    historyPast: [],
    historyFuture: [],
    txDepth: 0,

    hydrate: async () => {
      txSnapshots = []
      let persisted: PersistedState | null = null
      try {
        const raw = await window.api.loadState()
        persisted = sanitizePersistedState(raw)
      } catch (error) {
        console.error('[store] failed to load saved state', error)
      }
      const language = resolveLanguageFromLocale(
        typeof navigator !== 'undefined' ? navigator.language : undefined
      )
      const initial = persisted ?? createDemoState(language)
      set({
        hydrated: true,
        mode: initial.mode,
        boards: initial.boards,
        activeBoardId: resolveActiveBoardId(initial.activeBoardId, initial.boards),
        mindmaps: initial.mindmaps,
        activeMindmapId: resolveActiveMindmapId(initial.activeMindmapId, initial.mindmaps),
        settings: initial.settings,
        filtersByBoard: {},
        historyPast: [],
        historyFuture: [],
        txDepth: 0
      })
    },

    importState: (state) => {
      const current = get()
      const next: Snapshot = { boards: state.boards, mindmaps: state.mindmaps }
      const changed = !snapshotsEqual(takeSnapshot(current), next)
      set({
        boards: next.boards,
        mindmaps: next.mindmaps,
        activeBoardId: resolveActiveBoardId(state.activeBoardId, state.boards),
        activeMindmapId: resolveActiveMindmapId(state.activeMindmapId, state.mindmaps),
        mode: state.mode,
        settings: state.settings,
        filtersByBoard: {},
        historyPast: changed
          ? [...current.historyPast, takeSnapshot(current)].slice(-HISTORY_LIMIT)
          : current.historyPast,
        historyFuture: []
      })
    },

    setMode: (mode) => {
      if (get().mode === mode) return
      set({ mode })
    },

    createBoard: (title) => {
      const language = get().settings.language
      const board = createEmptyBoard(
        title?.trim() || translate(language, 'default.boardTitle'),
        language
      )
      applyMutation((boards) => [...boards, board])
      set({ activeBoardId: board.id })
      return board.id
    },

    duplicateBoard: (boardId) => {
      const state = get()
      const source = state.boards.find((board) => board.id === boardId)
      if (!source) return null
      const copy = cloneBoard(
        source,
        `${source.title}${translate(state.settings.language, 'default.copySuffix')}`
      )
      applyMutation((boards) => {
        const index = boards.findIndex((board) => board.id === boardId)
        const next = boards.slice()
        next.splice(index + 1, 0, copy)
        return next
      })
      set({ activeBoardId: copy.id })
      return copy.id
    },

    deleteBoard: (boardId) => {
      const state = get()
      if (!state.boards.some((board) => board.id === boardId)) return
      const nextBoards = state.boards.filter((board) => board.id !== boardId)
      applyMutation(() => nextBoards)
      const filters = { ...get().filtersByBoard }
      delete filters[boardId]
      set({
        activeBoardId: resolveActiveBoardId(state.activeBoardId, nextBoards),
        filtersByBoard: filters
      })
    },

    renameBoard: (boardId, title) => {
      const trimmed = title.trim()
      if (!trimmed) return
      mutateBoard(boardId, (board) => (board.title === trimmed ? board : { ...board, title: trimmed }))
    },

    setActiveBoard: (boardId) => {
      const state = get()
      if (state.activeBoardId === boardId) return
      if (!state.boards.some((board) => board.id === boardId)) return
      set({ activeBoardId: boardId })
    },

    addColumn: (boardId, title) => {
      const trimmed =
        title.trim() || translate(get().settings.language, 'default.columnTitle')
      const column = createEmptyColumn(trimmed)
      let added = false
      mutateBoard(boardId, (board) => {
        added = true
        return { ...board, columns: [...board.columns, column] }
      })
      return added ? column.id : null
    },

    renameColumn: (boardId, columnId, title) => {
      const trimmed = title.trim()
      if (!trimmed) return
      mutateBoard(boardId, (board) => {
        const column = board.columns.find((item) => item.id === columnId)
        if (!column || column.title === trimmed) return board
        return {
          ...board,
          columns: board.columns.map((item) =>
            item.id === columnId ? { ...item, title: trimmed } : item
          )
        }
      })
    },

    setColumnColor: (boardId, columnId, color) => {
      mutateBoard(boardId, (board) => {
        const column = board.columns.find((item) => item.id === columnId)
        if (!column || column.color === color) return board
        return {
          ...board,
          columns: board.columns.map((item) =>
            item.id === columnId ? { ...item, color } : item
          )
        }
      })
    },

    deleteColumn: (boardId, columnId) => {
      mutateBoard(boardId, (board) => {
        const column = board.columns.find((item) => item.id === columnId)
        if (!column) return board
        const cards = { ...board.cards }
        for (const cardId of column.cardIds) delete cards[cardId]
        return {
          ...board,
          cards,
          columns: board.columns.filter((item) => item.id !== columnId)
        }
      })
    },

    clearColumn: (boardId, columnId) => {
      mutateBoard(boardId, (board) => {
        const column = board.columns.find((item) => item.id === columnId)
        if (!column || column.cardIds.length === 0) return board
        const cards = { ...board.cards }
        for (const cardId of column.cardIds) delete cards[cardId]
        return {
          ...board,
          cards,
          columns: board.columns.map((item) =>
            item.id === columnId ? { ...item, cardIds: [] } : item
          )
        }
      })
    },

    setWipLimit: (boardId, columnId, limit) => {
      const normalized =
        limit === null || !Number.isFinite(limit) ? null : Math.max(1, Math.floor(limit))
      mutateBoard(boardId, (board) => {
        const column = board.columns.find((item) => item.id === columnId)
        if (!column || column.wipLimit === normalized) return board
        return {
          ...board,
          columns: board.columns.map((item) =>
            item.id === columnId ? { ...item, wipLimit: normalized } : item
          )
        }
      })
    },

    setColumnSortBy: (boardId, columnId, sortBy) => {
      mutateBoard(boardId, (board) => {
        const column = board.columns.find((item) => item.id === columnId)
        if (!column || column.sortBy === sortBy) return board
        return {
          ...board,
          columns: board.columns.map((item) =>
            item.id === columnId ? { ...item, sortBy } : item
          )
        }
      })
    },

    reorderColumns: (boardId, activeId, overId) => {
      if (activeId === overId) return
      mutateBoard(boardId, (board) => {
        const from = board.columns.findIndex((column) => column.id === activeId)
        const to = board.columns.findIndex((column) => column.id === overId)
        if (from === -1 || to === -1 || from === to) return board
        return { ...board, columns: arrayMove(board.columns, from, to) }
      })
    },

    addCard: (boardId, columnId, title) => {
      const trimmed = title.trim()
      if (!trimmed) return null
      const board = get().boards.find((item) => item.id === boardId)
      if (!board || !board.columns.some((column) => column.id === columnId)) return null

      const now = new Date().toISOString()
      const card: Card = {
        id: newId(),
        title: trimmed,
        description: '',
        labelIds: [],
        dueDate: null,
        dueTime: null,
        reminderMinutes: null,
        priority: 'none',
        color: null,
        checklist: [],
        comments: [],
        relatedCardIds: [],
        archived: false,
        archivedAt: null,
        createdAt: now,
        updatedAt: now
      }
      mutateBoard(boardId, (current) => ({
        ...current,
        cards: { ...current.cards, [card.id]: card },
        columns: current.columns.map((column) =>
          column.id === columnId ? { ...column, cardIds: [...column.cardIds, card.id] } : column
        )
      }))
      return card.id
    },

    updateCard: (boardId, cardId, patch) => {
      mutateBoard(boardId, (board) => {
        const existing = board.cards[cardId]
        // Archived cards are read-only until restored to the board.
        if (!existing || existing.archived) return board
        return {
          ...board,
          cards: {
            ...board.cards,
            [cardId]: {
              ...existing,
              ...patch,
              id: existing.id,
              createdAt: existing.createdAt,
              updatedAt: new Date().toISOString()
            }
          }
        }
      })
    },

    deleteCard: (boardId, cardId) => {
      mutateBoard(boardId, (board) => {
        if (!board.cards[cardId]) return board
        const cards = { ...board.cards }
        delete cards[cardId]
        return {
          ...board,
          cards,
          columns: board.columns.map((column) =>
            column.cardIds.includes(cardId)
              ? { ...column, cardIds: column.cardIds.filter((id) => id !== cardId) }
              : column
          )
        }
      })
    },

    duplicateCard: (boardId, cardId) => {
      const board = get().boards.find((item) => item.id === boardId)
      const source = board?.cards[cardId]
      if (!board || !source) return null
      const now = new Date().toISOString()
      const copy: Card = {
        ...source,
        id: newId(),
        checklist: source.checklist.map((item) => ({ ...item, id: newId() })),
        comments: source.comments.map((comment) => ({ ...comment, id: newId() })),
        archived: false,
        archivedAt: null,
        createdAt: now,
        updatedAt: now
      }
      let added = false
      mutateBoard(boardId, (current) => {
        const column = current.columns.find((item) => item.cardIds.includes(cardId))
        if (!column) return current
        added = true
        return {
          ...current,
          cards: { ...current.cards, [copy.id]: copy },
          columns: current.columns.map((item) => {
            if (item.id !== column.id) return item
            const cardIds = item.cardIds.slice()
            const index = cardIds.indexOf(cardId)
            cardIds.splice(index + 1, 0, copy.id)
            return { ...item, cardIds }
          })
        }
      })
      return added ? copy.id : null
    },

    moveCard: (boardId, cardId, toColumnId, toIndex) => {
      mutateBoard(boardId, (board) => moveCardInBoard(board, cardId, toColumnId, toIndex))
    },

    archiveCard: (boardId, cardId) => {
      mutateBoard(boardId, (board) => {
        const card = board.cards[cardId]
        if (!card || card.archived) return board
        const now = new Date().toISOString()
        return {
          ...board,
          cards: {
            ...board.cards,
            [cardId]: { ...card, archived: true, archivedAt: now, updatedAt: now }
          }
        }
      })
    },

    restoreCard: (boardId, cardId) => {
      mutateBoard(boardId, (board) => {
        const card = board.cards[cardId]
        if (!card || !card.archived) return board
        return {
          ...board,
          cards: {
            ...board.cards,
            [cardId]: {
              ...card,
              archived: false,
              archivedAt: null,
              updatedAt: new Date().toISOString()
            }
          }
        }
      })
    },

    requestRevealCard: (boardId, cardId) => {
      set({ pendingRevealCard: { boardId, cardId } })
    },

    clearPendingRevealCard: () => {
      if (get().pendingRevealCard !== null) set({ pendingRevealCard: null })
    },

    requestFocusNode: (mindmapId, nodeId) => {
      set({ pendingFocusNode: { mindmapId, nodeId } })
    },

    clearPendingFocusNode: () => {
      if (get().pendingFocusNode !== null) set({ pendingFocusNode: null })
    },

    addLabel: (boardId, name, color) => {
      const trimmed = name.trim()
      if (!trimmed) return null
      const label: Label = { id: newId(), name: trimmed, color }
      let added = false
      mutateBoard(boardId, (board) => {
        added = true
        return { ...board, labels: [...board.labels, label] }
      })
      return added ? label.id : null
    },

    updateLabel: (boardId, labelId, patch) => {
      mutateBoard(boardId, (board) => {
        const existing = board.labels.find((label) => label.id === labelId)
        if (!existing) return board
        const nextName = patch.name !== undefined ? patch.name.trim() : existing.name
        const next: Label = {
          ...existing,
          ...patch,
          name: nextName || existing.name
        }
        return {
          ...board,
          labels: board.labels.map((label) => (label.id === labelId ? next : label))
        }
      })
    },

    deleteLabel: (boardId, labelId) => {
      mutateBoard(boardId, (board) => {
        if (!board.labels.some((label) => label.id === labelId)) return board
        const cards: Record<string, Card> = {}
        for (const [id, card] of Object.entries(board.cards)) {
          cards[id] = card.labelIds.includes(labelId)
            ? { ...card, labelIds: card.labelIds.filter((value) => value !== labelId) }
            : card
        }
        return {
          ...board,
          labels: board.labels.filter((label) => label.id !== labelId),
          cards
        }
      })
      const state = get()
      const filters = state.filtersByBoard[boardId]
      if (filters && filters.labelIds.includes(labelId)) {
        set({
          filtersByBoard: {
            ...state.filtersByBoard,
            [boardId]: {
              ...filters,
              labelIds: filters.labelIds.filter((value) => value !== labelId)
            }
          }
        })
      }
    },

    createMindmap: (title) => {
      const language = get().settings.language
      const mindmap = createEmptyMindmap(
        title?.trim() || translate(language, 'default.mindmapTitle'),
        language
      )
      applyMindmapMutation((mindmaps) => [...mindmaps, mindmap])
      set({ activeMindmapId: mindmap.id })
      return mindmap.id
    },

    importMindmap: (mindmap) => {
      applyMindmapMutation((mindmaps) => [...mindmaps, mindmap])
      set({ activeMindmapId: mindmap.id, mode: 'mindmap' })
      return mindmap.id
    },

    duplicateMindmap: (mindmapId) => {
      const source = get().mindmaps.find((mindmap) => mindmap.id === mindmapId)
      if (!source) return null
      const copy = cloneMindmap(
        source,
        `${source.title}${translate(get().settings.language, 'default.copySuffix')}`
      )
      applyMindmapMutation((mindmaps) => {
        const index = mindmaps.findIndex((mindmap) => mindmap.id === mindmapId)
        const next = mindmaps.slice()
        next.splice(index + 1, 0, copy)
        return next
      })
      set({ activeMindmapId: copy.id })
      return copy.id
    },

    deleteMindmap: (mindmapId) => {
      const state = get()
      if (!state.mindmaps.some((mindmap) => mindmap.id === mindmapId)) return
      const next = state.mindmaps.filter((mindmap) => mindmap.id !== mindmapId)
      applyMindmapMutation(() => next)
      set({ activeMindmapId: resolveActiveMindmapId(state.activeMindmapId, next) })
    },

    renameMindmap: (mindmapId, title) => {
      const trimmed = title.trim()
      if (!trimmed) return
      mutateMindmap(mindmapId, (mindmap) =>
        mindmap.title === trimmed ? mindmap : { ...mindmap, title: trimmed }
      )
    },

    setActiveMindmap: (mindmapId) => {
      const state = get()
      if (state.activeMindmapId === mindmapId) return
      if (!state.mindmaps.some((mindmap) => mindmap.id === mindmapId)) return
      set({ activeMindmapId: mindmapId })
    },

    setMindmapLayout: (mindmapId, layout) => {
      mutateMindmap(mindmapId, (mindmap) =>
        mindmap.layout === layout ? mindmap : { ...mindmap, layout }
      )
    },

    addMindmapNode: (mindmapId, parentId, options) => {
      const mindmap = get().mindmaps.find((item) => item.id === mindmapId)
      const parent = mindmap?.nodes[parentId]
      if (!mindmap || !parent) return null
      const now = new Date().toISOString()
      const node: MindmapNode = {
        ...createMindmapNode(
          options?.text?.trim() || translate(get().settings.language, 'default.newBranch'),
          parentId === mindmap.rootId ? (options?.side ?? 'right') : parent.side
        ),
        createdAt: now,
        updatedAt: now
      }
      let added = false
      mutateMindmap(mindmapId, (current) => {
        const currentParent = current.nodes[parentId]
        if (!currentParent) return current
        const children = currentParent.children.slice()
        const afterIndex = options?.afterNodeId ? children.indexOf(options.afterNodeId) : -1
        if (afterIndex === -1) children.push(node.id)
        else children.splice(afterIndex + 1, 0, node.id)
        added = true
        return {
          ...current,
          nodes: {
            ...current.nodes,
            [parentId]: { ...currentParent, children, collapsed: false, updatedAt: now },
            [node.id]: node
          }
        }
      })
      return added ? node.id : null
    },

    updateMindmapNode: (mindmapId, nodeId, patch) => {
      const now = new Date().toISOString()
      mutateMindmap(mindmapId, (mindmap) => {
        const node = mindmap.nodes[nodeId]
        if (!node) return mindmap
        const text = patch.text !== undefined ? patch.text : node.text
        const color = patch.color !== undefined ? patch.color : node.color
        const collapsed = patch.collapsed !== undefined ? patch.collapsed : node.collapsed
        const done = patch.done !== undefined ? patch.done : node.done
        if (
          text === node.text &&
          color === node.color &&
          collapsed === node.collapsed &&
          done === node.done
        ) {
          return mindmap
        }
        return {
          ...mindmap,
          nodes: {
            ...mindmap.nodes,
            [nodeId]: { ...node, text, color, collapsed, done, updatedAt: now }
          }
        }
      })
    },

    setMindmapNodeDone: (mindmapId, nodeId, done) => {
      mutateMindmap(mindmapId, (mindmap) => {
        if (!mindmap.nodes[nodeId]) return mindmap
        // Done is a work-completion marker, so it cascades down the whole subtree.
        const nodes: Record<string, MindmapNode> = { ...mindmap.nodes }
        const subtreeIds = collectSubtreeIds(mindmap.nodes, nodeId)
        const now = new Date().toISOString()
        let changed = false
        for (const id of subtreeIds) {
          const node = nodes[id]
          if (!node || node.done === done) continue
          nodes[id] = { ...node, done, updatedAt: now }
          changed = true
        }
        return changed ? { ...mindmap, nodes } : mindmap
      })
    },

    deleteMindmapNode: (mindmapId, nodeId) => {
      const mindmap = get().mindmaps.find((item) => item.id === mindmapId)
      if (!mindmap || nodeId === mindmap.rootId || !mindmap.nodes[nodeId]) return
      const parentId = findParentId(mindmap.nodes, nodeId)
      if (!parentId) return
      const removeIds = new Set(collectSubtreeIds(mindmap.nodes, nodeId))
      mutateMindmap(mindmapId, (current) => {
        const parent = current.nodes[parentId]
        if (!parent) return current
        const nodes: Record<string, MindmapNode> = {}
        for (const [id, node] of Object.entries(current.nodes)) {
          if (removeIds.has(id)) continue
          nodes[id] =
            id === parentId
              ? { ...node, children: node.children.filter((childId) => childId !== nodeId) }
              : node
        }
        return { ...current, nodes }
      })
    },

    moveMindmapNode: (mindmapId, nodeId, targetParentId, targetIndex, options) => {
      if (nodeId === targetParentId) return
      const mindmap = get().mindmaps.find((item) => item.id === mindmapId)
      if (!mindmap || nodeId === mindmap.rootId) return
      if (!mindmap.nodes[nodeId] || !mindmap.nodes[targetParentId]) return
      if (isDescendantOf(mindmap.nodes, targetParentId, nodeId)) return
      const sourceParentId = findParentId(mindmap.nodes, nodeId)
      if (!sourceParentId) return
      const now = new Date().toISOString()
      mutateMindmap(mindmapId, (current) => {
        const moved = current.nodes[nodeId]
        const sourceParent = current.nodes[sourceParentId]
        const targetParent = current.nodes[targetParentId]
        if (!moved || !sourceParent || !targetParent) return current

        const sourceChildren = sourceParent.children.filter((id) => id !== nodeId)
        const targetBase =
          sourceParentId === targetParentId
            ? sourceChildren
            : targetParent.children.filter((id) => id !== nodeId)
        const index = clamp(targetIndex, 0, targetBase.length)
        const targetChildren = targetBase.slice()
        targetChildren.splice(index, 0, nodeId)

        const nextSide = targetParentId === current.rootId ? (options?.side ?? moved.side) : moved.side
        const isSameParent = sourceParentId === targetParentId
        if (
          isSameParent &&
          nextSide === moved.side &&
          targetChildren.length === targetParent.children.length &&
          targetChildren.every((id, childIndex) => targetParent.children[childIndex] === id)
        ) {
          return current
        }

        const nodes = { ...current.nodes }
        if (isSameParent) {
          nodes[targetParentId] = {
            ...targetParent,
            children: targetChildren,
            collapsed: false,
            updatedAt: now
          }
        } else {
          nodes[sourceParentId] = { ...sourceParent, children: sourceChildren, updatedAt: now }
          nodes[targetParentId] = {
            ...targetParent,
            children: targetChildren,
            collapsed: false,
            updatedAt: now
          }
        }
        if (nextSide !== moved.side) {
          nodes[nodeId] = { ...moved, side: nextSide, updatedAt: now }
        }
        return { ...current, nodes }
      })
    },

    setMindmapNodeSide: (mindmapId, nodeId, side) => {
      const mindmap = get().mindmaps.find((item) => item.id === mindmapId)
      if (!mindmap || nodeId === mindmap.rootId) return
      if (findParentId(mindmap.nodes, nodeId) !== mindmap.rootId) return
      const now = new Date().toISOString()
      mutateMindmap(mindmapId, (current) => {
        const node = current.nodes[nodeId]
        if (!node || node.side === side) return current
        return {
          ...current,
          nodes: { ...current.nodes, [nodeId]: { ...node, side, updatedAt: now } }
        }
      })
    },

    updateSettings: (patch) => {
      const state = get()
      const next = { ...state.settings, ...patch }
      if (patch.archiveRetentionDays !== undefined) {
        const value = Number.isFinite(patch.archiveRetentionDays)
          ? Math.floor(patch.archiveRetentionDays)
          : DEFAULT_SETTINGS.archiveRetentionDays
        next.archiveRetentionDays = Math.min(Math.max(0, value), 3650)
      }
      set({ settings: next })
    },

    setFilters: (boardId, patch) => {
      const state = get()
      const current = state.filtersByBoard[boardId] ?? createEmptyFilters()
      set({ filtersByBoard: { ...state.filtersByBoard, [boardId]: { ...current, ...patch } } })
    },

    resetFilters: (boardId) => {
      const state = get()
      set({
        filtersByBoard: { ...state.filtersByBoard, [boardId]: createEmptyFilters() }
      })
    },

    beginTransaction: () => {
      const state = get()
      txSnapshots.push(takeSnapshot(state))
      set({ txDepth: state.txDepth + 1 })
    },

    commitTransaction: () => {
      const state = get()
      const base = txSnapshots.pop()
      if (!base) {
        if (state.txDepth !== 0) set({ txDepth: 0 })
        return
      }
      const depth = Math.max(0, state.txDepth - 1)
      if (depth > 0) {
        set({ txDepth: depth })
        return
      }
      if (snapshotsEqual(base, takeSnapshot(state))) {
        set({ txDepth: 0 })
        return
      }
      set({
        txDepth: 0,
        historyPast: [...state.historyPast, base].slice(-HISTORY_LIMIT),
        historyFuture: []
      })
    },

    cancelTransaction: () => {
      const state = get()
      const snapshot = txSnapshots.pop()
      if (!snapshot) return
      set({
        boards: cloneBoards(snapshot.boards),
        mindmaps: cloneMindmaps(snapshot.mindmaps),
        txDepth: Math.max(0, state.txDepth - 1)
      })
    },

    undo: () => {
      const state = get()
      if (state.txDepth > 0 || state.historyPast.length === 0) return
      const previous = state.historyPast[state.historyPast.length - 1]
      if (!previous) return
      const restored: Snapshot = {
        boards: cloneBoards(previous.boards),
        mindmaps: cloneMindmaps(previous.mindmaps)
      }
      set({
        boards: restored.boards,
        mindmaps: restored.mindmaps,
        activeBoardId: resolveActiveBoardId(state.activeBoardId, restored.boards),
        activeMindmapId: resolveActiveMindmapId(state.activeMindmapId, restored.mindmaps),
        historyPast: state.historyPast.slice(0, -1),
        historyFuture: [takeSnapshot(state), ...state.historyFuture].slice(0, HISTORY_LIMIT)
      })
    },

    redo: () => {
      const state = get()
      if (state.txDepth > 0 || state.historyFuture.length === 0) return
      const next = state.historyFuture[0]
      if (!next) return
      const restored: Snapshot = {
        boards: cloneBoards(next.boards),
        mindmaps: cloneMindmaps(next.mindmaps)
      }
      set({
        boards: restored.boards,
        mindmaps: restored.mindmaps,
        activeBoardId: resolveActiveBoardId(state.activeBoardId, restored.boards),
        activeMindmapId: resolveActiveMindmapId(state.activeMindmapId, restored.mindmaps),
        historyPast: [...state.historyPast, takeSnapshot(state)].slice(-HISTORY_LIMIT),
        historyFuture: state.historyFuture.slice(1)
      })
    }
  }
})
