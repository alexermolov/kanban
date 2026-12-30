import { ArchiveRestore, Trash2 } from 'lucide-react'
import { useI18n } from '@renderer/i18n'
import { formatDateTime } from '@renderer/lib/format'
import { archivedCardsForBoard } from '@renderer/store/selectors'
import { useAppStore } from '@renderer/store/store'
import { Button } from '@renderer/components/ui/Button'
import { IconButton } from '@renderer/components/ui/IconButton'
import { Modal } from '@renderer/components/ui/Modal'
import styles from './ArchiveModal.module.css'

interface ArchiveModalProps {
  boardId: string
  onClose: () => void
}

export function ArchiveModal({ boardId, onClose }: ArchiveModalProps) {
  const { t, language } = useI18n()
  const board = useAppStore((state) => state.boards.find((item) => item.id === boardId))
  const restoreCard = useAppStore((state) => state.restoreCard)
  const deleteCard = useAppStore((state) => state.deleteCard)

  if (!board) return null

  const archived = archivedCardsForBoard(board)
  const columnTitle = (cardId: string): string | null =>
    board.columns.find((column) => column.cardIds.includes(cardId))?.title ?? null

  return (
    <Modal open onClose={onClose} size="md" title={t('archive.title')}>
      <p className={styles.hint}>{t('archive.hint')}</p>
      {archived.length === 0 ? (
        <p className={styles.empty}>{t('archive.empty')}</p>
      ) : (
        <ul className={styles.list}>
          {archived.map((card) => {
            const column = columnTitle(card.id)
            return (
              <li key={card.id} className={styles.item}>
                <div className={styles.info}>
                  <span className={styles.cardTitle}>{card.title}</span>
                  {column && (
                    <span className={styles.meta}>
                      {t('archive.inColumn', { title: column })}
                    </span>
                  )}
                  <span className={styles.meta}>
                    {t('archive.archivedAt', {
                      date: formatDateTime(card.archivedAt ?? card.updatedAt, language)
                    })}
                  </span>
                </div>
                <div className={styles.actions}>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<ArchiveRestore size={14} />}
                    onClick={() => restoreCard(boardId, card.id)}
                  >
                    {t('archive.restore')}
                  </Button>
                  <IconButton
                    label={t('archive.delete')}
                    size="sm"
                    danger
                    onClick={() => deleteCard(boardId, card.id)}
                  >
                    <Trash2 size={14} />
                  </IconButton>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Modal>
  )
}
