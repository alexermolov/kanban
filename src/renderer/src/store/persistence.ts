import type { PersistedState } from '@shared/types'
import { useAppStore } from './store'

const SAVE_DELAY_MS = 300

let timer: number | null = null
let pending: PersistedState | null = null
let initialized = false

function toPersistedState(state: ReturnType<typeof useAppStore.getState>): PersistedState {
  return {
    boards: state.boards,
    activeBoardId: state.activeBoardId,
    mindmaps: state.mindmaps,
    activeMindmapId: state.activeMindmapId,
    mode: state.mode,
    settings: state.settings
  }
}

async function flush(): Promise<void> {
  const payload = pending
  if (!payload) return
  pending = null
  try {
    await window.api.saveState(payload)
  } catch (error) {
    console.error('[persistence] failed to save state', error)
    // Keep the payload so a retry on hide, close or quit can persist it.
    if (pending === null) pending = payload
  }
}

async function flushPending(): Promise<void> {
  if (timer !== null) {
    window.clearTimeout(timer)
    timer = null
  }
  await flush()
}

/**
 * Subscribes to the store and saves changes to disk with a short debounce.
 * Only the persisted slice of the state (boards, mindmaps, active ids, mode,
 * settings) triggers a save; history, filters and drag state stay in memory.
 */
export function initPersistence(): void {
  if (initialized) return
  initialized = true

  useAppStore.subscribe((state, previous) => {
    if (!state.hydrated) return
    if (
      state.boards === previous.boards &&
      state.activeBoardId === previous.activeBoardId &&
      state.mindmaps === previous.mindmaps &&
      state.activeMindmapId === previous.activeMindmapId &&
      state.mode === previous.mode &&
      state.settings === previous.settings
    ) {
      return
    }
    pending = toPersistedState(state)
    if (timer !== null) window.clearTimeout(timer)
    timer = window.setTimeout(() => {
      timer = null
      void flush()
    }, SAVE_DELAY_MS)
  })

  window.addEventListener('beforeunload', () => {
    void flushPending()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void flushPending()
  })
  window.api.onFlushRequest(() => flushPending())
}
