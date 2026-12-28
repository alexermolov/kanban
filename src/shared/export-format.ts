import type { ExportEnvelope, PersistedState } from './types'

export interface ExportSelection {
  boardIds: string[]
  mindmapIds: string[]
}

type ExportSourceState = Pick<
  PersistedState,
  'boards' | 'activeBoardId' | 'mindmaps' | 'activeMindmapId' | 'mode' | 'settings'
>

/**
 * Builds an export envelope with only the selected boards and mind maps.
 * Without a selection every board and mind map is included.
 * Active ids and the workspace mode are resolved so the file stays valid
 * even when the currently active item was not selected.
 */
export function createExportEnvelope(
  state: ExportSourceState,
  selection?: ExportSelection
): ExportEnvelope {
  const boardIds = selection ? new Set(selection.boardIds) : null
  const mindmapIds = selection ? new Set(selection.mindmapIds) : null
  const boards = boardIds
    ? state.boards.filter((board) => boardIds.has(board.id))
    : state.boards
  const mindmaps = mindmapIds
    ? state.mindmaps.filter((mindmap) => mindmapIds.has(mindmap.id))
    : state.mindmaps

  const activeBoardId = boards.some((board) => board.id === state.activeBoardId)
    ? state.activeBoardId
    : (boards[0]?.id ?? null)
  const activeMindmapId = mindmaps.some((mindmap) => mindmap.id === state.activeMindmapId)
    ? state.activeMindmapId
    : (mindmaps[0]?.id ?? null)

  let mode = state.mode
  if (mode === 'kanban' && boards.length === 0 && mindmaps.length > 0) mode = 'mindmap'
  if (mode === 'mindmap' && mindmaps.length === 0 && boards.length > 0) mode = 'kanban'

  return {
    app: 'kanban-desktop',
    version: 1,
    exportedAt: new Date().toISOString(),
    state: {
      boards,
      activeBoardId,
      mindmaps,
      activeMindmapId,
      mode,
      settings: state.settings
    }
  }
}
