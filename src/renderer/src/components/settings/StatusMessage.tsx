import { cx } from '@renderer/lib/cx'
import styles from './SettingsModal.module.css'

export interface StatusMessageProps {
  kind: 'success' | 'error'
  text: string
}

export function StatusMessage({ kind, text }: StatusMessageProps) {
  return (
    <p
      className={cx(styles.message, kind === 'success' ? styles.success : styles.error)}
      role="status"
    >
      {text}
    </p>
  )
}