import { Keyboard } from 'lucide-react'
import { useI18n } from '@renderer/i18n'
import styles from './SettingsModal.module.css'

export function HotkeysSection() {
  const { t } = useI18n()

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

  const renderList = (items: { keys: string[]; label: string }[]) => (
    <ul className={styles.hotkeys}>
      {items.map((hotkey) => (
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
  )

  return (
    <section className={styles.section}>
      <h3 className={styles.sectionTitle}>
        <Keyboard size={16} />
        <span>{t('settings.hotkeys')}</span>
      </h3>
      {renderList(hotkeys)}
      <h4 className={styles.hotkeysSubtitle}>{t('settings.hotkeysMindmaps')}</h4>
      {renderList(mindmapHotkeys)}
    </section>
  )
}