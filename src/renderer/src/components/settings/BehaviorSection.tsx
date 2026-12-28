import { ShieldCheck } from 'lucide-react'
import { useI18n } from '@renderer/i18n'
import { useAppStore } from '@renderer/store/store'
import { Toggle } from '@renderer/components/ui/Toggle'
import styles from './SettingsModal.module.css'

export function BehaviorSection() {
  const { t } = useI18n()
  const settings = useAppStore((state) => state.settings)
  const updateSettings = useAppStore((state) => state.updateSettings)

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
    </section>
  )
}