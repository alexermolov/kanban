import { useEffect, useState } from 'react'
import { Database, GitBranch, Keyboard, Palette, ShieldCheck } from 'lucide-react'
import type { TranslationKey } from '@shared/i18n'
import type { PersistedState } from '@shared/types'
import { useI18n } from '@renderer/i18n'
import { cx } from '@renderer/lib/cx'
import { useAppStore } from '@renderer/store/store'
import { ConfirmDialog } from '@renderer/components/ui/ConfirmDialog'
import { Modal } from '@renderer/components/ui/Modal'
import { AppearanceSection } from './AppearanceSection'
import { BehaviorSection } from './BehaviorSection'
import { DataSection } from './DataSection'
import { HotkeysSection } from './HotkeysSection'
import { SyncSection } from './SyncSection'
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

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const { t } = useI18n()
  const [activeSection, setActiveSection] = useState<SettingsSectionId>('appearance')
  const [pulledImport, setPulledImport] = useState<PersistedState | null>(null)

  useEffect(() => {
    if (!open) {
      setActiveSection('appearance')
      setPulledImport(null)
    }
  }, [open])

  const confirmPulledImport = () => {
    if (!pulledImport) return
    useAppStore.getState().importState(pulledImport)
    setPulledImport(null)
  }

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
            {activeSection === 'appearance' && <AppearanceSection />}
            {activeSection === 'behavior' && <BehaviorSection />}
            {activeSection === 'data' && <DataSection />}
            {activeSection === 'sync' && (
              <SyncSection open={open} onRequestImport={setPulledImport} />
            )}
            {activeSection === 'hotkeys' && <HotkeysSection />}
          </div>
        </div>
      </Modal>

      <ConfirmImportDialog parsed={pulledImport} onConfirm={confirmPulledImport} onCancel={() => setPulledImport(null)} />
    </>
  )
}

interface ConfirmImportDialogProps {
  parsed: PersistedState | null
  onConfirm: () => void
  onCancel: () => void
}

function ConfirmImportDialog({ parsed, onConfirm, onCancel }: ConfirmImportDialogProps) {
  const { t } = useI18n()
  return (
    <ConfirmDialog
      open={parsed !== null}
      title={t('confirm.import.title')}
      message={t('confirm.import.message', {
        boards: parsed?.boards.length ?? 0,
        mindmaps: parsed?.mindmaps.length ?? 0
      })}
      confirmLabel={t('settings.import')}
      danger={false}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  )
}