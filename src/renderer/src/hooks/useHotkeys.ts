import { useEffect } from 'react'
import { useAppStore } from '@renderer/store/store'

/** Dispatched on `window` when the user asks for the command palette (Ctrl+K). */
export const OPEN_PALETTE_EVENT = 'kanban:open-palette'

/** Dispatched on `window` when the user asks for a new card (Ctrl+N in kanban mode). */
export const NEW_CARD_EVENT = 'kanban:new-card'

/** Dispatched on `window` when the user asks for a new mindmap node (Ctrl+N in mindmap mode). */
export const NEW_NODE_EVENT = 'kanban:new-node'

/** Global keyboard shortcuts: undo/redo and focusing the board search. */
export function useAppHotkeys(): void {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const isEditable = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
      )
      const modalOpen = document.querySelector('[data-modal-root]') !== null
      const modifier = event.ctrlKey || event.metaKey
      const key = event.key.toLowerCase()

      if (modifier && key === 'k') {
        event.preventDefault()
        window.dispatchEvent(new CustomEvent(OPEN_PALETTE_EVENT))
        return
      }

      if (modifier && key === 'f') {
        const store = useAppStore.getState()
        const search = document.getElementById('board-search')
        if (store.mode === 'mindmap' || !(search instanceof HTMLInputElement)) {
          event.preventDefault()
          window.dispatchEvent(new CustomEvent(OPEN_PALETTE_EVENT))
          return
        }
        event.preventDefault()
        search.focus()
        search.select()
        return
      }

      if (modifier && key === 'n') {
        event.preventDefault()
        const store = useAppStore.getState()
        if (event.shiftKey) {
          if (store.mode === 'kanban') store.createBoard()
          else store.createMindmap()
        } else if (!modalOpen && !isEditable) {
          if (store.mode === 'kanban') {
            const board = store.boards.find((b) => b.id === store.activeBoardId)
            const firstColumn = board?.columns[0]
            if (firstColumn) {
              window.dispatchEvent(new CustomEvent(NEW_CARD_EVENT, { detail: { columnId: firstColumn.id } }))
            }
          } else {
            window.dispatchEvent(new CustomEvent(NEW_NODE_EVENT))
          }
        }
        return
      }

      if (modalOpen || isEditable || !modifier) return

      if (key === 'z') {
        event.preventDefault()
        const store = useAppStore.getState()
        if (event.shiftKey) store.redo()
        else store.undo()
      } else if (key === 'y') {
        event.preventDefault()
        useAppStore.getState().redo()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])
}
