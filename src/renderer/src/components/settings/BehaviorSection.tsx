import { useEffect, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { useI18n } from '@renderer/i18n'
import { cx } from '@renderer/lib/cx'
import { useAppStore } from '@renderer/store/store'
import { Toggle } from '@renderer/components/ui/Toggle'
import styles from './SettingsModal.module.css'

const MAX_RETENTION_DAYS = 3650

export function BehaviorSection() {
  const { t } = useI18n()
  const settings = useAppStore((state) => state.settings)
  const updateSettings = useAppStore((state) => state.updateSettings)
  const [retentionDraft, setRetentionDraft] = useState(String(settings.archiveRetentionDays))

  useEffect(() => {
    setRetentionDraft(String(settings.archiveRetentionDays))
  }, [settings.archiveRetentionDays])

  const commitRetention = () => {
    const trimmed = retentionDraft.trim()
    const parsed = Number(trimmed)
    if (trimmed === '' || !Number.isInteger(parsed) || parsed < 0 || parsed > MAX_RETENTION_DAYS) {
      setRetentionDraft(String(settings.archiveRetentionDays))
      return
    }
    if (parsed !== settings.archiveRetentionDays) updateSettings({ archiveRetentionDays: parsed })
  }

  return (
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
      <div className={cx(styles.toggleRow, styles.retentionRow)}>
        <div className={styles.toggleText}>
          <span className={styles.rowTitle}>{t('settings.archiveRetention')}</span>
          <span className={styles.rowHint}>{t('settings.archiveRetentionHint')}</span>
        </div>
        <div className={styles.numberField}>
          <input
            className={cx(styles.input, styles.numberInput)}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={retentionDraft}
            aria-label={t('settings.archiveRetention')}
            onChange={(event) => setRetentionDraft(event.target.value)}
            onBlur={commitRetention}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                event.currentTarget.blur()
              } else if (event.key === 'Escape') {
                setRetentionDraft(String(settings.archiveRetentionDays))
                event.currentTarget.blur()
              }
            }}
          />
          <span className={styles.numberSuffix}>{t('settings.archiveRetentionUnit')}</span>
        </div>
      </div>
    </section>
  )
}