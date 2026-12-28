import { useEffect } from 'react'
import { useAppStore } from '@renderer/store/store'

/** Dispatched on `window` when the user asks for the command palette (Ctrl+K). */
export const OPEN_PALETTE_EVENT = 'kanban:open-palette'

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
      const modifier = event.ctrlKey || event.metaKey
      const key = event.key.toLowerCase()

      if (modifier && key === 'k') {
        event.preventDefault()
        window.dispatchEvent(new CustomEvent(OPEN_PALETTE_EVENT))
        return
      }

      if (modifier && key === 'f') {
        const search = document.getElementById('board-search')
        if (search instanceof HTMLInputElement) {
          event.preventDefault()
          search.focus()
          search.select()
        }
        return
      }

      const modalOpen = document.querySelector('[data-modal-root]') !== null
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
