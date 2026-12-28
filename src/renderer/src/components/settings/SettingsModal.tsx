import { useEffect, useState } from 'react'
import {
  Check,
  Database,
  Download,
  GitBranch,
  Keyboard,
  Moon,
  Monitor,
  Palette,
  ShieldCheck,
  Sun,
  Trash2,
  Upload
} from 'lucide-react'
import {
  ACCENT_COLORS,
  BOARD_BACKGROUNDS,
  DENSITY_OPTIONS,
  LANGUAGES,
  THEME_OPTIONS
} from '@shared/constants'
import { createExportEnvelope, type ExportSelection } from '@shared/export-format'
import type { SyncConfig, SyncErrorCode, SyncProvider } from '@shared/ipc'
import type { TranslationKey } from '@shared/i18n'
import type { PersistedState, ThemeMode } from '@shared/types'
import { formatDateKey } from '@shared/utils'
import { parseImportedState } from '@shared/validation'
import { useI18n } from '@renderer/i18n'
import { cx } from '@renderer/lib/cx'
import { notifySyncConfigChanged, SYNC_CONFIG_CHANGED_EVENT } from '@renderer/lib/sync-events'
import { useResolvedTheme } from '@renderer/hooks/useResolvedTheme'
import { useAppStore } from '@renderer/store/store'
import { Button } from '@renderer/components/ui/Button'
import { ConfirmDialog } from '@renderer/components/ui/ConfirmDialog'
import { Modal } from '@renderer/components/ui/Modal'
import { Toggle } from '@renderer/components/ui/Toggle'
import { ExportDialog } from './ExportDialog'
import styles from './SettingsModal.module.css'

type SettingsSectionId = 'appearance' | 'behavior' | 'data' | 'sync' | 'hotkeys'

interface SettingsSection {
  id: SettingsSectionId
  label: TranslationKey
  icon: typeof Palette
}

const SETTINGS_SECTIONS: SettingsSection[] = [
  { id: 'appearance', label: 'settings.appearance', icon: Palette },
  { id: 'behavior', label: 'settings.behavior', icon: ShieldCheck },
  { id: 'data', label: 'settings.data', icon: Database },
  { id: 'sync', label: 'sync.section', icon: GitBranch },
  { id: 'hotkeys', label: 'settings.hotkeys', icon: Keyboard }
]

interface SettingsModalProps {
  open: boolean
  onClose: () => void
}

interface StatusMessage {
  kind: 'success' | 'error'
  text: string
}

interface PendingImport {
  parsed: PersistedState
  boards: number
  mindmaps: number
}

function ThemeIcon({ mode }: { mode: ThemeMode }) {
  if (mode === 'light') return <Sun size={15} />
  if (mode === 'dark') return <Moon size={15} />
  return <Monitor size={15} />
}

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const { t, tc, language, themeLabel, densityLabel, backgroundLabel } = useI18n()
  const settings = useAppStore((state) => state.settings)
  const boards = useAppStore((state) => state.boards)
  const mindmaps = useAppStore((state) => state.mindmaps)
  const updateSettings = useAppStore((state) => state.updateSettings)
  const resolvedTheme = useResolvedTheme()

  const [message, setMessage] = useState<StatusMessage | null>(null)
  const [activeSection, setActiveSection] = useState<SettingsSectionId>('appearance')
  const [busy, setBusy] = useState<'export' | 'import' | 'sync-push' | 'sync-pull' | null>(null)
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null)
  const [exportOpen, setExportOpen] = useState(false)
  const [syncConfig, setSyncConfig] = useState<SyncConfig | null>(null)
  const [syncToken, setSyncToken] = useState('')
  const [syncTargetId, setSyncTargetId] = useState('')
  const [syncBaseUrl, setSyncBaseUrl] = useState('')
  const [syncInterval, setSyncInterval] = useState('')
  const [syncMessage, setSyncMessage] = useState<StatusMessage | null>(null)
  const [confirmPush, setConfirmPush] = useState(false)

  useEffect(() => {
    if (!open) {
      setActiveSection('appearance')
      setMessage(null)
      setPendingImport(null)
      setBusy(null)
      setExportOpen(false)
      setSyncConfig(null)
      setSyncToken('')
      setSyncTargetId('')
      setSyncBaseUrl('')
      setSyncInterval('')
      setSyncMessage(null)
      setConfirmPush(false)
    }
  }, [open])

  const applySyncConfig = (config: SyncConfig): void => {
    setSyncConfig(config)
    const providerConfig = config.provider === 'github' ? config.github : config.gitlab
    setSyncTargetId(providerConfig.targetId)
    setSyncBaseUrl(config.provider === 'gitlab' ? config.gitlab.baseUrl : '')
    setSyncInterval(String(config.autoSync.intervalMinutes))
    setSyncToken('')
  }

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

  const handleExport = async (selection: ExportSelection) => {
    setExportOpen(false)
    setMessage(null)
    setBusy('export')
    try {
      const state = useAppStore.getState()
      const envelope = createExportEnvelope(
        {
          boards: state.boards,
          activeBoardId: state.activeBoardId,
          mindmaps: state.mindmaps,
          activeMindmapId: state.activeMindmapId,
          mode: state.mode,
          settings: state.settings
        },
        selection
      )
      const result = await window.api.exportData(
        JSON.stringify(envelope, null, 2),
        `kanban-${formatDateKey(new Date())}.json`
      )
      if (result.canceled) return
      if (result.ok && result.path) {
        setMessage({ kind: 'success', text: t('settings.exportSuccess', { path: result.path }) })
      } else {
        setMessage({ kind: 'error', text: result.error ?? t('settings.exportError') })
      }
    } catch (error) {
      setMessage({
        kind: 'error',
        text: error instanceof Error ? error.message : t('settings.exportError')
      })
    } finally {
      setBusy(null)
    }
  }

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
      ...(syncProvider === 'gitlab' ? { baseUrl: syncBaseUrl.trim() } : {})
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
    setBusy('sync-push')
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
      const refreshed = await window.api.getSyncConfig()
      applySyncConfig(refreshed)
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
      setBusy(null)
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
    setBusy('sync-pull')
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
      const refreshed = await window.api.getSyncConfig()
      applySyncConfig(refreshed)
      setPendingImport({
        parsed,
        boards: parsed.boards.length,
        mindmaps: parsed.mindmaps.length
      })
    } catch (error) {
      setSyncMessage({
        kind: 'error',
        text: error instanceof Error ? error.message : t('sync.errorUnknown')
      })
    } finally {
      setBusy(null)
    }
  }

  const lastSyncText = activeSyncConfig?.lastSyncAt
    ? t('sync.lastSync', {
        time: new Date(activeSyncConfig.lastSyncAt).toLocaleString(
          language === 'ru' ? 'ru-RU' : 'en-US'
        )
      })
    : t('sync.neverSynced')

  const handleImport = async () => {
    setMessage(null)
    setBusy('import')
    try {
      const result = await window.api.importData()
      if (result.canceled) return
      if (!result.ok || typeof result.data !== 'string') {
        setMessage({ kind: 'error', text: result.error ?? t('settings.readError') })
        return
      }
      const parsed = parseImportedState(result.data)
      if (!parsed) {
        setMessage({ kind: 'error', text: t('settings.invalidImport') })
        return
      }
      setPendingImport({
        parsed,
        boards: parsed.boards.length,
        mindmaps: parsed.mindmaps.length
      })
    } catch (error) {
      setMessage({
        kind: 'error',
        text: error instanceof Error ? error.message : t('settings.importError')
      })
    } finally {
      setBusy(null)
    }
  }

  const confirmImport = () => {
    if (!pendingImport) return
    useAppStore.getState().importState(pendingImport.parsed)
    setPendingImport(null)
    setMessage({
      kind: 'success',
      text: t('settings.importSuccess', {
        boards: tc(pendingImport.boards, 'board'),
        mindmaps: tc(pendingImport.mindmaps, 'mindmap')
      })
    })
  }

  const modKey = window.api.platform === 'darwin' ? '⌘' : 'Ctrl'
  const hotkeys: { keys: string[]; label: string }[] = [
    { keys: [modKey, 'Z'], label: t('hotkey.undo') },
    { keys: [modKey, 'Shift', 'Z'], label: t('hotkey.redo') },
    { keys: [modKey, 'F'], label: t('hotkey.search') },
    { keys: ['Esc'], label: t('hotkey.escape') }
  ]
  const mindmapHotkeys: { keys: string[]; label: string }[] = [
    { keys: ['Tab'], label: t('hotkey.mmAddChild') },
    { keys: ['Enter'], label: t('hotkey.mmAddSibling') },
    { keys: ['F2'], label: t('hotkey.mmEdit') },
    { keys: ['Space'], label: t('hotkey.mmToggle') },
    { keys: ['Delete'], label: t('hotkey.mmDelete') },
    { keys: ['←', '→', '↑', '↓'], label: t('hotkey.mmNavigate') }
  ]

  return (
    <>
      <Modal open={open} onClose={onClose} size="lg" title={t('settings.title')}>
        <div className={styles.layout}>
          <nav className={styles.nav} aria-label={t('settings.title')}>
            {SETTINGS_SECTIONS.map((section) => {
              const selected = activeSection === section.id
              const Icon = section.icon
              return (
                <button
                  key={section.id}
                  type="button"
                  className={cx(styles.navItem, selected && styles.navItemActive)}
                  aria-pressed={selected}
                  onClick={() => setActiveSection(section.id)}
                >
                  <Icon size={15} />
                  <span>{t(section.label)}</span>
                </button>
              )
            })}
          </nav>

          <div className={styles.content}>
            {activeSection === 'appearance' && (
              <section className={styles.section}>
                <h3 className={styles.sectionTitle}>
                  <Palette size={16} />
                  <span>{t('settings.appearance')}</span>
                </h3>

                <div className={styles.field}>
                  <span className={styles.fieldLabel}>{t('settings.theme')}</span>
                  <div className={styles.segmented} role="group" aria-label={t('settings.themeGroup')}>
                    {THEME_OPTIONS.map((option) => {
                      const selected = settings.theme === option
                      return (
                        <button
                          key={option}
                          type="button"
                          className={cx(styles.segment, selected && styles.segmentActive)}
                          aria-pressed={selected}
                          onClick={() => updateSettings({ theme: option })}
                        >
                          <ThemeIcon mode={option} />
                          {themeLabel(option)}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className={styles.field}>
                  <span className={styles.fieldLabel}>{t('settings.language')}</span>
                  <div className={styles.segmented} role="group" aria-label={t('settings.languageGroup')}>
                    {LANGUAGES.map((lang) => {
                      const selected = settings.language === lang
                      return (
                        <button
                          key={lang}
                          type="button"
                          className={cx(styles.segment, selected && styles.segmentActive)}
                          aria-pressed={selected}
                          onClick={() => updateSettings({ language: lang })}
                        >
                          {t(lang === 'ru' ? 'language.ru' : 'language.en')}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className={styles.field}>
                  <span className={styles.fieldLabel}>{t('settings.accent')}</span>
                  <div className={styles.swatches} role="group" aria-label={t('settings.accentGroup')}>
                    {ACCENT_COLORS.map((color) => {
                      const selected = settings.accent.toLowerCase() === color.toLowerCase()
                      return (
                        <button
                          key={color}
                          type="button"
                          className={styles.swatch}
                          style={{ background: color }}
                          aria-label={t('settings.accentAria', { color })}
                          aria-pressed={selected}
                          title={color}
                          onClick={() => updateSettings({ accent: color })}
                        >
                          {selected && <Check size={14} strokeWidth={3} />}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className={styles.field}>
                  <span className={styles.fieldLabel}>{t('settings.background')}</span>
                  <div className={styles.backgrounds} role="group" aria-label={t('settings.backgroundGroup')}>
                    {BOARD_BACKGROUNDS.map((def) => {
                      const selected = settings.background === def.id
                      const image = resolvedTheme === 'dark' ? def.dark : def.light
                      return (
                        <button
                          key={def.id}
                          type="button"
                          className={cx(styles.backgroundTile, selected && styles.backgroundTileActive)}
                          aria-pressed={selected}
                          onClick={() => updateSettings({ background: def.id })}
                        >
                          <span
                            className={styles.backgroundPreview}
                            style={{
                              backgroundImage: image === 'transparent' ? undefined : image,
                              backgroundColor: resolvedTheme === 'dark' ? '#1b1e24' : '#f2f3f7'
                            }}
                            aria-hidden
                          />
                          <span className={styles.backgroundLabel}>
                            {backgroundLabel(def.id)}
                            {selected && <Check size={13} />}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className={cx(styles.field, styles.lastField)}>
                  <span className={styles.fieldLabel}>{t('settings.density')}</span>
                  <div className={styles.segmented} role="group" aria-label={t('settings.densityGroup')}>
                    {DENSITY_OPTIONS.map((option) => {
                      const selected = settings.density === option
                      return (
                        <button
                          key={option}
                          type="button"
                          className={cx(styles.segment, selected && styles.segmentActive)}
                          aria-pressed={selected}
                          onClick={() => updateSettings({ density: option })}
                        >
                          {densityLabel(option)}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </section>
            )}

            {activeSection === 'behavior' && (
              <section className={styles.section}>
                <h3 className={styles.sectionTitle}>
                  <ShieldCheck size={16} />
                  <span>{t('settings.behavior')}</span>
                </h3>
                <div className={styles.toggleRow}>
                  <div className={styles.toggleText}>
                    <span className={styles.rowTitle}>{t('settings.confirmDelete')}</span>
                    <span className={styles.rowHint}>{t('settings.confirmDeleteHint')}</span>
                  </div>
                  <Toggle
                    checked={settings.confirmDelete}
                    onChange={(checked) => updateSettings({ confirmDelete: checked })}
                    label={t('settings.confirmDelete')}
                  />
                </div>
                <div className={styles.toggleRow}>
                  <div className={styles.toggleText}>
                    <span className={styles.rowTitle}>{t('settings.dueNotifications')}</span>
                    <span className={styles.rowHint}>{t('settings.dueNotificationsHint')}</span>
                  </div>
                  <Toggle
                    checked={settings.dueNotifications}
                    onChange={(checked) => updateSettings({ dueNotifications: checked })}
                    label={t('settings.dueNotifications')}
                  />
                </div>
              </section>
            )}

            {activeSection === 'data' && (
              <section className={styles.section}>
                <h3 className={styles.sectionTitle}>
                  <Database size={16} />
                  <span>{t('settings.data')}</span>
                </h3>
                <div className={styles.dataActions}>
                  <Button
                    variant="secondary"
                    icon={<Download size={15} />}
                    disabled={busy !== null}
                    onClick={() => setExportOpen(true)}
                  >
                    {t('settings.export')}
                  </Button>
                  <Button
                    variant="secondary"
                    icon={<Upload size={15} />}
                    disabled={busy !== null}
                    onClick={() => void handleImport()}
                  >
                    {t('settings.import')}
                  </Button>
                </div>
                {message && (
                  <p
                    className={cx(
                      styles.message,
                      message.kind === 'success' ? styles.success : styles.error
                    )}
                    role="status"
                  >
                    {message.text}
                  </p>
                )}
                <p className={styles.hint}>{t('settings.dataHint')}</p>
              </section>
            )}

            {activeSection === 'sync' && (
              <section className={styles.section}>
                <h3 className={styles.sectionTitle}>
                  <GitBranch size={16} />
                  <span>{t('sync.section')}</span>
                </h3>

              <div className={styles.field}>
                <span className={styles.fieldLabel}>{t('sync.provider')}</span>
                <div className={styles.segmented} role="group" aria-label={t('sync.provider')}>
                  {(['github', 'gitlab'] as const).map((provider) => {
                    const selected = syncProvider === provider
                    return (
                      <button
                        key={provider}
                        type="button"
                        className={cx(styles.segment, selected && styles.segmentActive)}
                        aria-pressed={selected}
                        disabled={busy !== null || syncConfig === null}
                        onClick={() => void handleProviderChange(provider)}
                      >
                        {syncProviderLabel(provider)}
                      </button>
                    )
                  })}
                </div>
              </div>

              {syncProvider === 'gitlab' && (
                <div className={styles.field}>
                  <label className={styles.fieldLabel} htmlFor="sync-base-url">
                    {t('sync.gitlabUrl')}
                  </label>
                  <input
                    id="sync-base-url"
                    className={styles.input}
                    type="url"
                    spellCheck={false}
                    value={syncBaseUrl}
                    onChange={(event) => setSyncBaseUrl(event.target.value)}
                    placeholder={t('sync.gitlabUrlPlaceholder')}
                  />
                  <p className={styles.hintCompact}>{t('sync.gitlabUrlHint')}</p>
                </div>
              )}

              <div className={styles.field}>
                <label className={styles.fieldLabel} htmlFor="sync-token">
                  {t(syncProvider === 'github' ? 'sync.githubToken' : 'sync.gitlabToken')}
                </label>
                <input
                  id="sync-token"
                  className={styles.input}
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  value={syncToken}
                  onChange={(event) => setSyncToken(event.target.value)}
                  placeholder={
                    activeSyncConfig?.hasToken
                      ? t(
                          syncProvider === 'github'
                            ? 'sync.githubTokenSavedPlaceholder'
                            : 'sync.gitlabTokenSavedPlaceholder'
                        )
                      : t(
                          syncProvider === 'github'
                            ? 'sync.githubTokenPlaceholder'
                            : 'sync.gitlabTokenPlaceholder'
                        )
                  }
                />
                <p className={styles.hintCompact}>
                  {t(syncProvider === 'github' ? 'sync.githubTokenHint' : 'sync.gitlabTokenHint')}
                </p>
              </div>

              <div className={styles.field}>
                <label className={styles.fieldLabel} htmlFor="sync-target">
                  {t(syncProvider === 'github' ? 'sync.githubTarget' : 'sync.gitlabTarget')}
                </label>
                <input
                  id="sync-target"
                  className={styles.input}
                  type="text"
                  spellCheck={false}
                  value={syncTargetId}
                  onChange={(event) => setSyncTargetId(event.target.value)}
                  placeholder={t(
                    syncProvider === 'github'
                      ? 'sync.githubTargetPlaceholder'
                      : 'sync.gitlabTargetPlaceholder'
                  )}
                />
                <p className={styles.hintCompact}>
                  {t(syncProvider === 'github' ? 'sync.githubTargetHint' : 'sync.gitlabTargetHint')}
                </p>
              </div>

              {(activeSyncConfig?.hasToken || activeSyncConfig?.targetId) && (
                <div className={styles.dataActions}>
                  {activeSyncConfig?.hasToken && (
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Trash2 size={14} />}
                      disabled={busy !== null}
                      onClick={() => void handleClearToken()}
                    >
                      {t('sync.clearToken')}
                    </Button>
                  )}
                  {activeSyncConfig?.targetId && (
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Trash2 size={14} />}
                      disabled={busy !== null}
                      onClick={() => void handleClearTarget()}
                    >
                      {t('sync.clearTarget')}
                    </Button>
                  )}
                </div>
              )}

              <div className={styles.dataActions}>
                <Button
                  variant="secondary"
                  icon={<Upload size={15} />}
                  disabled={busy !== null}
                  onClick={handleSyncPush}
                >
                  {t('sync.push')}
                </Button>
                <Button
                  variant="secondary"
                  icon={<Download size={15} />}
                  disabled={busy !== null}
                  onClick={() => void handleSyncPull()}
                >
                  {t('sync.pull')}
                </Button>
              </div>
              <p className={styles.syncStatus}>{lastSyncText}</p>
              {syncMessage && (
                <p
                  className={cx(
                    styles.message,
                    syncMessage.kind === 'success' ? styles.success : styles.error
                  )}
                  role="status"
                >
                  {syncMessage.text}
                </p>
              )}

              <div className={cx(styles.toggleRow, styles.autoSyncRow)}>
                <div className={styles.toggleText}>
                  <span className={styles.rowTitle}>{t('sync.autoSync')}</span>
                  <span className={styles.rowHint}>{t('sync.autoSyncHint')}</span>
                </div>
                <Toggle
                  checked={syncConfig?.autoSync.enabled ?? false}
                  onChange={(checked) => void handleAutoSyncToggle(checked)}
                  label={t('sync.autoSync')}
                  disabled={busy !== null || syncConfig === null}
                />
              </div>

              <div className={styles.field}>
                <label className={styles.fieldLabel} htmlFor="sync-interval">
                  {t('sync.autoSyncInterval')}
                </label>
                <input
                  id="sync-interval"
                  className={styles.input}
                  type="number"
                  min={1}
                  max={1440}
                  step={1}
                  value={syncInterval}
                  disabled={!syncConfig?.autoSync.enabled || busy !== null}
                  onChange={(event) => setSyncInterval(event.target.value)}
                  onBlur={() => void commitAutoSyncInterval()}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') event.currentTarget.blur()
                  }}
                />
                <p className={styles.hintCompact}>{t('sync.autoSyncIntervalHint')}</p>
              </div>
              </section>
            )}

            {activeSection === 'hotkeys' && (
              <section className={styles.section}>
                <h3 className={styles.sectionTitle}>
                  <Keyboard size={16} />
                  <span>{t('settings.hotkeys')}</span>
                </h3>
                <ul className={styles.hotkeys}>
                  {hotkeys.map((hotkey) => (
                    <li key={hotkey.label} className={styles.hotkeyRow}>
                      <span>{hotkey.label}</span>
                      <span className={styles.hotkeyKeys}>
                        {hotkey.keys.map((key, index) => (
                          <kbd key={`${key}-${index}`}>{key}</kbd>
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
                <h4 className={styles.hotkeysSubtitle}>{t('settings.hotkeysMindmaps')}</h4>
                <ul className={styles.hotkeys}>
                  {mindmapHotkeys.map((hotkey) => (
                    <li key={hotkey.label} className={styles.hotkeyRow}>
                      <span>{hotkey.label}</span>
                      <span className={styles.hotkeyKeys}>
                        {hotkey.keys.map((key, index) => (
                          <kbd key={`${key}-${index}`}>{key}</kbd>
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={pendingImport !== null}
        title={t('confirm.import.title')}
        message={t('confirm.import.message', {
          boards: pendingImport?.boards ?? 0,
          mindmaps: pendingImport?.mindmaps ?? 0
        })}
        confirmLabel={t('settings.import')}
        danger={false}
        onConfirm={confirmImport}
        onCancel={() => setPendingImport(null)}
      />

      <ExportDialog
        open={exportOpen}
        boards={boards}
        mindmaps={mindmaps}
        onCancel={() => setExportOpen(false)}
        onConfirm={(selection) => void handleExport(selection)}
      />

      <ConfirmDialog
        open={confirmPush}
        title={t('confirm.syncPush.title')}
        message={t('confirm.syncPush.message', {
          targetId: syncTargetId.trim() || activeSyncConfig?.targetId || '',
          provider: syncProviderLabel(syncProvider)
        })}
        confirmLabel={t('sync.push')}
        danger={false}
        onConfirm={() => void performSyncPush()}
        onCancel={() => setConfirmPush(false)}
      />
    </>
  )
}
