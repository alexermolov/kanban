import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useI18n } from '@renderer/i18n'
import { Button } from '@renderer/components/ui/Button'
import styles from './CardComposer.module.css'

const MAX_HEIGHT = 180

interface CardComposerProps {
  onSubmit: (title: string) => void
  onClose: () => void
}

/** Inline form for creating a card at the bottom of a column. */
export function CardComposer({ onSubmit, onClose }: CardComposerProps) {
  const { t } = useI18n()
  const [title, setTitle] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    textareaRef.current?.focus()
  }, [])

  useLayoutEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) return
    textarea.style.height = 'auto'
    textarea.style.height = `${Math.min(textarea.scrollHeight, MAX_HEIGHT)}px`
  }, [title])

  const trimmed = title.trim()

  const submit = () => {
    if (!trimmed) return
    onSubmit(trimmed)
    setTitle('')
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      onClose()
      return
    }
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      submit()
    }
  }

  return (
    <div className={styles.composer}>
      <textarea
        ref={textareaRef}
        className={styles.textarea}
        value={title}
        rows={2}
        placeholder={t('composer.placeholder')}
        aria-label={t('composer.aria')}
        onChange={(event) => setTitle(event.target.value)}
        onKeyDown={handleKeyDown}
      />
      <div className={styles.actions}>
        <Button variant="primary" size="sm" onClick={submit} disabled={!trimmed}>
          {t('common.add')}
        </Button>
        <Button variant="ghost" size="sm" onClick={onClose}>
          {t('common.cancel')}
        </Button>
      </div>
      <span className={styles.hint}>{t('composer.hint')}</span>
    </div>
  )
}
