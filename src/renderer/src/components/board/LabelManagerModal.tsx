import { useEffect, useState, type FormEvent } from 'react'
import { Check, Plus, Trash2 } from 'lucide-react'
import { LABEL_COLORS } from '@shared/constants'
import type { Label } from '@shared/types'
import { useI18n } from '@renderer/i18n'
import { cx } from '@renderer/lib/cx'
import { useAppStore } from '@renderer/store/store'
import { Button } from '@renderer/components/ui/Button'
import { IconButton } from '@renderer/components/ui/IconButton'
import { Modal } from '@renderer/components/ui/Modal'
import styles from './LabelManagerModal.module.css'

const DEFAULT_COLOR = LABEL_COLORS[0] ?? '#6366f1'

interface LabelManagerModalProps {
  boardId: string
  onClose: () => void
}

interface LabelRowProps {
  boardId: string
  label: Label
}

function LabelRow({ boardId, label }: LabelRowProps) {
  const { t } = useI18n()
  const updateLabel = useAppStore((state) => state.updateLabel)
  const deleteLabel = useAppStore((state) => state.deleteLabel)
  const [draft, setDraft] = useState(label.name)

  useEffect(() => {
    setDraft(label.name)
  }, [label.name])

  const commit = () => {
    const trimmed = draft.trim()
    if (!trimmed) {
      setDraft(label.name)
      return
    }
    if (trimmed !== label.name) updateLabel(boardId, label.id, { name: trimmed })
  }

  return (
    <li className={styles.row}>
      <input
        className={styles.nameInput}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            event.currentTarget.blur()
          } else if (event.key === 'Escape') {
            event.stopPropagation()
            setDraft(label.name)
          }
        }}
        placeholder={t('labels.namePlaceholder')}
        aria-label={t('labels.nameLabel')}
        spellCheck={false}
      />
      <div className={styles.swatches} role="group" aria-label={t('labels.colorGroup')}>
        {LABEL_COLORS.map((color) => {
          const selected = label.color.toLowerCase() === color.toLowerCase()
          return (
            <button
              key={color}
              type="button"
              className={cx(styles.swatch, selected && styles.swatchSelected)}
              style={{
                background: color,
                boxShadow: selected
                  ? `0 0 0 2px var(--surface), 0 0 0 3.5px ${color}`
                  : undefined
              }}
              aria-label={t('labels.colorAria', { color })}
              aria-pressed={selected}
              title={color}
              onClick={() => {
                if (!selected) updateLabel(boardId, label.id, { color })
              }}
            >
              {selected && <Check size={11} strokeWidth={3} />}
            </button>
          )
        })}
      </div>
      <IconButton
        label={t('labels.delete')}
        size="sm"
        danger
        onClick={() => deleteLabel(boardId, label.id)}
      >
        <Trash2 size={15} />
      </IconButton>
    </li>
  )
}

export function LabelManagerModal({ boardId, onClose }: LabelManagerModalProps) {
  const { t } = useI18n()
  const board = useAppStore((state) => state.boards.find((item) => item.id === boardId))
  const addLabel = useAppStore((state) => state.addLabel)

  const [newName, setNewName] = useState('')
  const [newColor, setNewColor] = useState(DEFAULT_COLOR)

  useEffect(() => {
    const store = useAppStore.getState()
    store.beginTransaction()
    return () => {
      useAppStore.getState().commitTransaction()
    }
  }, [boardId])

  const trimmed = newName.trim()

  const handleAdd = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!trimmed) return
    addLabel(boardId, trimmed, newColor)
    setNewName('')
  }

  if (!board) return null

  return (
    <Modal open onClose={onClose} size="md" title={t('labels.title')}>
      <p className={styles.hint}>{t('labels.hint')}</p>

      <form className={styles.addForm} onSubmit={handleAdd}>
        <div className={styles.addRow}>
          <input
            className={styles.addInput}
            value={newName}
            data-autofocus
            onChange={(event) => setNewName(event.target.value)}
            placeholder={t('labels.newPlaceholder')}
            aria-label={t('labels.newLabel')}
            spellCheck={false}
          />
          <Button type="submit" variant="primary" icon={<Plus size={15} />} disabled={!trimmed}>
            {t('common.add')}
          </Button>
        </div>
        <div className={styles.swatches} role="group" aria-label={t('labels.newColorGroup')}>
          {LABEL_COLORS.map((color) => {
            const selected = newColor.toLowerCase() === color.toLowerCase()
            return (
              <button
                key={color}
                type="button"
                className={cx(styles.swatch, styles.swatchLarge, selected && styles.swatchSelected)}
                style={{
                  background: color,
                  boxShadow: selected
                    ? `0 0 0 2px var(--surface-2), 0 0 0 4px ${color}`
                    : undefined
                }}
                aria-label={t('labels.colorAria', { color })}
                aria-pressed={selected}
                title={color}
                onClick={() => setNewColor(color)}
              >
                {selected && <Check size={13} strokeWidth={3} />}
              </button>
            )
          })}
        </div>
      </form>

      {board.labels.length > 0 ? (
        <ul className={styles.list}>
          {board.labels.map((label) => (
            <LabelRow key={label.id} boardId={boardId} label={label} />
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>{t('labels.empty')}</p>
      )}
    </Modal>
  )
}
