import { useEffect } from 'react'
import { createExportEnvelope } from '@shared/export-format'
import { notifySyncConfigChanged, SYNC_CONFIG_CHANGED_EVENT } from '@renderer/lib/sync-events'
import { useAppStore } from '@renderer/store/store'

/**
 * Periodically uploads the current workspace to the selected sync service
 * while auto-sync is enabled in the settings. Downloading stays manual.
 */
export function useAutoSync(): void {
  useEffect(() => {
    let disposed = false
    let timer: ReturnType<typeof setInterval> | null = null
    let pushing = false

    const clearTimer = (): void => {
      if (timer !== null) {
        clearInterval(timer)
        timer = null
      }
    }

    const pushNow = async (): Promise<void> => {
      if (pushing) return
      pushing = true
      try {
        const config = await window.api.getSyncConfig()
        const providerConfig = config.provider === 'github' ? config.github : config.gitlab
        if (!providerConfig.hasToken) return
        const state = useAppStore.getState()
        if (!state.hydrated) return
        const envelope = createExportEnvelope({
          boards: state.boards,
          activeBoardId: state.activeBoardId,
          mindmaps: state.mindmaps,
          activeMindmapId: state.activeMindmapId,
          mode: state.mode,
          settings: state.settings
        })
        const result = await window.api.pushSync(JSON.stringify(envelope, null, 2))
        if (!result.ok) {
          console.warn('[auto-sync] failed to upload data', result.errorCode, result.error)
          return
        }
        notifySyncConfigChanged()
      } catch (error) {
        console.warn('[auto-sync] failed to upload data', error)
      } finally {
        pushing = false
      }
    }

    const schedule = async (): Promise<void> => {
      try {
        const config = await window.api.getSyncConfig()
        if (disposed) return
        clearTimer()
        if (!config.autoSync.enabled) return
        timer = setInterval(() => {
          void pushNow()
        }, config.autoSync.intervalMinutes * 60_000)
      } catch (error) {
        console.warn('[auto-sync] failed to read sync config', error)
      }
    }

    void schedule()
    window.addEventListener(SYNC_CONFIG_CHANGED_EVENT, schedule)

    return () => {
      disposed = true
      clearTimer()
      window.removeEventListener(SYNC_CONFIG_CHANGED_EVENT, schedule)
    }
  }, [])
}
