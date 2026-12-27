import { useEffect, useState } from 'react'
import type { Column } from '@shared/types'
import { useI18n } from '@renderer/i18n'
import { Button } from '@renderer/components/ui/Button'
import { Modal } from '@renderer/components/ui/Modal'
import styles from './WipLimitModal.module.css'

interface WipLimitModalProps {
  open: boolean
  column: Column
  onClose: () => void
  onSubmit: (limit: number | null) => void
}

export function WipLimitModal({ open, column, onClose, onSubmit }: WipLimitModalProps) {
  const { t, tc } = useI18n()
  const [value, setValue] = useState(column.wipLimit !== null ? String(column.wipLimit) : '')

  useEffect(() => {
    setValue(column.wipLimit !== null ? String(column.wipLimit) : '')
  }, [column.id, column.wipLimit])

  const trimmed = value.trim()
  const parsed = trimmed === '' ? null : Number(trimmed)
  const valid = parsed === null || (Number.isInteger(parsed) && parsed >= 1)
  const error = valid ? null : t('wip.error')

  const submit = () => {
    if (!valid) return
    onSubmit(parsed)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={t('wip.title')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" onClick={submit} disabled={!valid}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <p className={styles.description}>{t('wip.description', { title: column.title })}</p>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="wip-limit-input">
          {t('wip.label')}
        </label>
        <input
          id="wip-limit-input"
          className={styles.input}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={value}
          data-autofocus
          placeholder={t('wip.placeholder')}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              submit()
            }
          }}
        />
        {error && <p className={styles.error}>{error}</p>}
        <p className={styles.hint}>
          {t('wip.hint', { cards: tc(column.cardIds.length, 'card') })}
        </p>
      </div>
    </Modal>
  )
}
