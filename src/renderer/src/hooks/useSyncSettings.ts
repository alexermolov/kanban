import { useEffect, useState } from 'react'
import { createExportEnvelope } from '@shared/export-format'
import type { SyncConfig, SyncErrorCode, SyncProvider } from '@shared/ipc'
import { useI18n } from '@renderer/i18n'
import { notifySyncConfigChanged, SYNC_CONFIG_CHANGED_EVENT } from '@renderer/lib/sync-events'
import { useAppStore } from '@renderer/store/store'
import { parseImportedState } from '@shared/validation'
import type { PersistedState } from '@shared/types'

export type SyncBusy = 'sync-push' | 'sync-pull' | null

export interface SyncStatusMessage {
  kind: 'success' | 'error'
  text: string
}

interface UseSyncSettingsOptions {
  open: boolean
  onRequestImport: (parsed: PersistedState) => void
}

export interface UseSyncSettingsResult {
  syncConfig: SyncConfig | null
  syncToken: string
  setSyncToken: (value: string) => void
  syncTargetId: string
  setSyncTargetId: (value: string) => void
  syncBaseUrl: string
  setSyncBaseUrl: (value: string) => void
  syncProject: string
  setSyncProject: (value: string) => void
  syncInterval: string
  setSyncInterval: (value: string) => void
  syncMessage: SyncStatusMessage | null
  syncBusy: SyncBusy
  confirmPush: boolean
  setConfirmPush: (value: boolean) => void
  syncProvider: SyncProvider
  activeSyncConfig: SyncConfig['github'] | null
  lastSyncText: string
  syncProviderLabel: (provider: SyncProvider) => string
  syncErrorText: (code?: SyncErrorCode, fallback?: string) => string
  handleSyncPush: () => void
  performSyncPush: () => Promise<void>
  handleSyncPull: () => Promise<void>
  handleProviderChange: (provider: SyncProvider) => Promise<void>
  handleClearToken: () => Promise<void>
  handleClearTarget: () => Promise<void>
  handleAutoSyncToggle: (enabled: boolean) => Promise<void>
  commitAutoSyncInterval: () => Promise<void>
}

export function useSyncSettings({
  open,
  onRequestImport
}: UseSyncSettingsOptions): UseSyncSettingsResult {
  const { t, language } = useI18n()

  const [syncConfig, setSyncConfig] = useState<SyncConfig | null>(null)
  const [syncToken, setSyncToken] = useState('')
  const [syncTargetId, setSyncTargetId] = useState('')
  const [syncBaseUrl, setSyncBaseUrl] = useState('')
  const [syncProject, setSyncProject] = useState('')
  const [syncInterval, setSyncInterval] = useState('')
  const [syncMessage, setSyncMessage] = useState<SyncStatusMessage | null>(null)
  const [syncBusy, setSyncBusy] = useState<SyncBusy>(null)
  const [confirmPush, setConfirmPush] = useState(false)

  const applySyncConfig = (config: SyncConfig): void => {
    setSyncConfig(config)
    const providerConfig = config.provider === 'github' ? config.github : config.gitlab
    setSyncTargetId(providerConfig.targetId)
    setSyncBaseUrl(config.provider === 'gitlab' ? config.gitlab.baseUrl : '')
    setSyncProject(config.provider === 'gitlab' ? config.gitlab.project : '')
    setSyncInterval(String(config.autoSync.intervalMinutes))
    setSyncToken('')
  }

  useEffect(() => {
    if (!open) {
      setSyncConfig(null)
      setSyncToken('')
      setSyncTargetId('')
      setSyncBaseUrl('')
      setSyncProject('')
      setSyncInterval('')
      setSyncMessage(null)
      setSyncBusy(null)
      setConfirmPush(false)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    let cancelled = false
    void window.api
      .getSyncConfig()
      .then((config) => {
        if (cancelled) return
        applySyncConfig(config)
      })
      .catch((error: unknown) => {
        console.error('[settings] failed to load sync config', error)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  useEffect(() => {
    if (!open) return
    const refresh = (): void => {
      void window.api
        .getSyncConfig()
        .then((config) => setSyncConfig(config))
        .catch((error: unknown) => {
          console.error('[settings] failed to refresh sync config', error)
        })
    }
    window.addEventListener(SYNC_CONFIG_CHANGED_EVENT, refresh)
    return () => window.removeEventListener(SYNC_CONFIG_CHANGED_EVENT, refresh)
  }, [open])

  const syncProvider: SyncProvider = syncConfig?.provider ?? 'github'
  const activeSyncConfig =
    syncConfig === null ? null : syncConfig.provider === 'github' ? syncConfig.github : syncConfig.gitlab

  const syncProviderLabel = (provider: SyncProvider): string =>
    t(provider === 'gitlab' ? 'sync.providerGitlab' : 'sync.providerGithub')

  const syncErrorText = (code?: SyncErrorCode, fallback?: string): string => {
    switch (code) {
      case 'token_required':
        return t('sync.errorTokenRequired')
      case 'target_required':
        return t('sync.errorTargetRequired')
      case 'unauthorized':
        return t('sync.errorUnauthorized')
      case 'target_not_found':
        return t('sync.errorNotFound')
      case 'empty':
        return t('sync.errorEmpty')
      case 'too_large':
        return t('sync.errorTooLarge')
      case 'invalid_data':
        return t('sync.errorInvalidData')
      case 'network':
        return t('sync.errorNetwork')
      default:
        return fallback ?? t('sync.errorUnknown')
    }
  }

  const saveSyncConfig = async (): Promise<SyncConfig> => {
    const token = syncToken.trim()
    const updated = await window.api.configureSync({
      ...(token ? { token } : {}),
      targetId: syncTargetId.trim(),
      ...(syncProvider === 'gitlab'
        ? { baseUrl: syncBaseUrl.trim(), project: syncProject.trim() }
        : {})
    })
    applySyncConfig(updated)
    return updated
  }

  const handleProviderChange = async (provider: SyncProvider) => {
    if (provider === syncProvider) return
    setSyncMessage(null)
    try {
      await saveSyncConfig()
      const updated = await window.api.configureSync({ provider })
      applySyncConfig(updated)
      notifySyncConfigChanged()
    } catch (error) {
      setSyncMessage({
        kind: 'error',
        text: error instanceof Error ? error.message : t('sync.errorUnknown')
      })
    }
  }

  const handleClearToken = async () => {
    setSyncMessage(null)
    try {
      const updated = await window.api.configureSync({ token: null })
      setSyncConfig(updated)
      setSyncToken('')
      notifySyncConfigChanged()
    } catch (error) {
      setSyncMessage({
        kind: 'error',
        text: error instanceof Error ? error.message : t('sync.errorUnknown')
      })
    }
  }

  const handleClearTarget = async () => {
    setSyncMessage(null)
    try {
      const updated = await window.api.configureSync({ targetId: '' })
      setSyncConfig(updated)
      setSyncTargetId('')
      notifySyncConfigChanged()
    } catch (error) {
      setSyncMessage({
        kind: 'error',
        text: error instanceof Error ? error.message : t('sync.errorUnknown')
      })
    }
  }

  const handleAutoSyncToggle = async (enabled: boolean) => {
    setSyncMessage(null)
    try {
      const updated = await window.api.configureSync({ autoSync: { enabled } })
      setSyncConfig(updated)
      notifySyncConfigChanged()
    } catch (error) {
      setSyncMessage({
        kind: 'error',
        text: error instanceof Error ? error.message : t('sync.errorUnknown')
      })
    }
  }

  const commitAutoSyncInterval = async () => {
    const trimmed = syncInterval.trim()
    const parsed = Number(trimmed)
    if (!trimmed || !Number.isFinite(parsed)) {
      setSyncInterval(String(syncConfig?.autoSync.intervalMinutes ?? 15))
      return
    }
    try {
      const updated = await window.api.configureSync({ autoSync: { intervalMinutes: parsed } })
      setSyncConfig(updated)
      setSyncInterval(String(updated.autoSync.intervalMinutes))
      notifySyncConfigChanged()
    } catch (error) {
      setSyncMessage({
        kind: 'error',
        text: error instanceof Error ? error.message : t('sync.errorUnknown')
      })
    }
  }

  const buildSyncPayload = (): string => {
    const state = useAppStore.getState()
    const envelope = createExportEnvelope({
      boards: state.boards,
      activeBoardId: state.activeBoardId,
      mindmaps: state.mindmaps,
      activeMindmapId: state.activeMindmapId,
      mode: state.mode,
      settings: state.settings
    })
    return JSON.stringify(envelope, null, 2)
  }

  const performSyncPush = async () => {
    setConfirmPush(false)
    setSyncMessage(null)
    setSyncBusy('sync-push')
    try {
      const config = await saveSyncConfig()
      const provider = config.provider
      const providerConfig = provider === 'github' ? config.github : config.gitlab
      if (!providerConfig.hasToken) {
        setSyncMessage({ kind: 'error', text: t('sync.errorTokenRequired') })
        return
      }
      const result = await window.api.pushSync(buildSyncPayload())
      if (!result.ok) {
        setSyncMessage({
          kind: 'error',
          text: syncErrorText(result.errorCode, result.error)
        })
        return
      }
      let refreshed: SyncConfig | null
      try {
        refreshed = await window.api.getSyncConfig()
      } catch {
        refreshed = null
      }
      if (refreshed) applySyncConfig(refreshed)
      notifySyncConfigChanged()
      setSyncMessage({
        kind: 'success',
        text: t('sync.pushSuccess', {
          provider: syncProviderLabel(result.provider ?? provider),
          url: result.url ? `: ${result.url}` : ''
        })
      })
    } catch (error) {
      setSyncMessage({
        kind: 'error',
        text: error instanceof Error ? error.message : t('sync.errorUnknown')
      })
    } finally {
      setSyncBusy(null)
    }
  }

  const handleSyncPush = () => {
    setSyncMessage(null)
    if (syncTargetId.trim()) {
      setConfirmPush(true)
      return
    }
    void performSyncPush()
  }

  const handleSyncPull = async () => {
    setSyncMessage(null)
    setSyncBusy('sync-pull')
    try {
      const config = await saveSyncConfig()
      const provider = config.provider
      const providerConfig = provider === 'github' ? config.github : config.gitlab
      if (!providerConfig.hasToken) {
        setSyncMessage({ kind: 'error', text: t('sync.errorTokenRequired') })
        return
      }
      if (!providerConfig.targetId) {
        setSyncMessage({ kind: 'error', text: t('sync.errorTargetRequired') })
        return
      }
      const result = await window.api.pullSync()
      if (!result.ok || typeof result.data !== 'string') {
        setSyncMessage({
          kind: 'error',
          text: syncErrorText(result.errorCode, result.error)
        })
        return
      }
      const parsed = parseImportedState(result.data)
      if (!parsed) {
        setSyncMessage({ kind: 'error', text: t('sync.errorInvalidData') })
        return
      }
      let refreshed: SyncConfig | null
      try {
        refreshed = await window.api.getSyncConfig()
      } catch {
        refreshed = null
      }
      if (refreshed) applySyncConfig(refreshed)
      notifySyncConfigChanged()
      onRequestImport(parsed)
    } catch (error) {
      setSyncMessage({
        kind: 'error',
        text: error instanceof Error ? error.message : t('sync.errorUnknown')
      })
    } finally {
      setSyncBusy(null)
    }
  }

  const lastSyncText = activeSyncConfig?.lastSyncAt
    ? t('sync.lastSync', {
        time: new Date(activeSyncConfig.lastSyncAt).toLocaleString(
          language === 'ru' ? 'ru-RU' : 'en-US'
        )
      })
    : t('sync.neverSynced')

  return {
    syncConfig,
    syncToken,
    setSyncToken,
    syncTargetId,
    setSyncTargetId,
    syncBaseUrl,
    setSyncBaseUrl,
    syncProject,
    setSyncProject,
    syncInterval,
    setSyncInterval,
    syncMessage,
    syncBusy,
    confirmPush,
    setConfirmPush,
    syncProvider,
    activeSyncConfig,
    lastSyncText,
    syncProviderLabel,
    syncErrorText,
    handleSyncPush,
    performSyncPush,
    handleSyncPull,
    handleProviderChange,
    handleClearToken,
    handleClearTarget,
    handleAutoSyncToggle,
    commitAutoSyncInterval
  }
}