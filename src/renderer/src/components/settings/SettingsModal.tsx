import { useEffect, useState } from 'react'
import {
  Check,
  Database,
  Download,
  Keyboard,
  Moon,
  Monitor,
  Palette,
  ShieldCheck,
  Sun,
  Upload
} from 'lucide-react'
import {
  ACCENT_COLORS,
  BOARD_BACKGROUNDS,
  DENSITY_OPTIONS,
  LANGUAGES,
  THEME_OPTIONS
} from '@shared/constants'
import type { ExportEnvelope, PersistedState, ThemeMode } from '@shared/types'
import { formatDateKey } from '@shared/utils'
import { parseImportedState } from '@shared/validation'
import { useI18n } from '@renderer/i18n'
import { cx } from '@renderer/lib/cx'
import { useResolvedTheme } from '@renderer/hooks/useResolvedTheme'
import { useAppStore } from '@renderer/store/store'
import { Button } from '@renderer/components/ui/Button'
import { ConfirmDialog } from '@renderer/components/ui/ConfirmDialog'
import { Modal } from '@renderer/components/ui/Modal'
import { Toggle } from '@renderer/components/ui/Toggle'
import styles from './SettingsModal.module.css'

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
  const { t, tc, themeLabel, densityLabel, backgroundLabel } = useI18n()
  const settings = useAppStore((state) => state.settings)
  const updateSettings = useAppStore((state) => state.updateSettings)
  const resolvedTheme = useResolvedTheme()

  const [message, setMessage] = useState<StatusMessage | null>(null)
  const [busy, setBusy] = useState<'export' | 'import' | null>(null)
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null)

  useEffect(() => {
    if (!open) {
      setMessage(null)
      setPendingImport(null)
      setBusy(null)
    }
  }, [open])

  const handleExport = async () => {
    setMessage(null)
    setBusy('export')
    try {
      const state = useAppStore.getState()
      const envelope: ExportEnvelope = {
        app: 'kanban-desktop',
        version: 1,
        exportedAt: new Date().toISOString(),
        state: {
          boards: state.boards,
          activeBoardId: state.activeBoardId,
          mindmaps: state.mindmaps,
          activeMindmapId: state.activeMindmapId,
          mode: state.mode,
          settings: state.settings
        }
      }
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
      <Modal open={open} onClose={onClose} size="md" title={t('settings.title')}>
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
                        backgroundColor: resolvedTheme === 'dark' ? '#0f1115' : '#f2f3f7'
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
        </section>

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
              onClick={() => void handleExport()}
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
              className={cx(styles.message, message.kind === 'success' ? styles.success : styles.error)}
              role="status"
            >
              {message.text}
            </p>
          )}
          <p className={styles.hint}>{t('settings.dataHint')}</p>
        </section>

        <section className={cx(styles.section, styles.lastSection)}>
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
    </>
  )
}
