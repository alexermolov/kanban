import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import type { ExportSelection } from '@shared/export-format'
import type { Board, Mindmap } from '@shared/types'
import { useI18n } from '@renderer/i18n'
import { Button } from '@renderer/components/ui/Button'
import { Modal } from '@renderer/components/ui/Modal'
import styles from './ExportDialog.module.css'

interface ExportDialogProps {
  open: boolean
  boards: Board[]
  mindmaps: Mindmap[]
  onCancel: () => void
  onConfirm: (selection: ExportSelection) => void
}

export function ExportDialog({ open, boards, mindmaps, onCancel, onConfirm }: ExportDialogProps) {
  const { t, tc } = useI18n()
  const [selectedBoards, setSelectedBoards] = useState<Set<string>>(() => new Set())
  const [selectedMindmaps, setSelectedMindmaps] = useState<Set<string>>(() => new Set())

  useEffect(() => {
    if (!open) return
    setSelectedBoards(new Set(boards.map((board) => board.id)))
    setSelectedMindmaps(new Set(mindmaps.map((mindmap) => mindmap.id)))
  }, [open, boards, mindmaps])

  const toggle = (setter: typeof setSelectedBoards, id: string, checked: boolean) => {
    setter((current) => {
      const next = new Set(current)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  const toggleGroup = (
    setter: typeof setSelectedBoards,
    ids: readonly string[],
    allSelected: boolean
  ) => {
    setter(allSelected ? new Set() : new Set(ids))
  }

  const allBoardsSelected = boards.length > 0 && selectedBoards.size === boards.length
  const allMindmapsSelected = mindmaps.length > 0 && selectedMindmaps.size === mindmaps.length
  const totalSelected = selectedBoards.size + selectedMindmaps.size
  const boardIds = boards.map((board) => board.id)
  const mindmapIds = mindmaps.map((mindmap) => mindmap.id)

  return (
    <Modal
      open={open}
      onClose={onCancel}
      size="md"
      title={t('export.title')}
      footer={
        <>
          <Button variant="ghost" onClick={onCancel} data-autofocus>
            {t('common.cancel')}
          </Button>
          <Button
            variant="primary"
            icon={<Download size={15} />}
            disabled={totalSelected === 0}
            onClick={() =>
              onConfirm({
                boardIds: [...selectedBoards],
                mindmapIds: [...selectedMindmaps]
              })
            }
          >
            {t('export.confirm')}
          </Button>
        </>
      }
    >
      <div className={styles.content}>
        <p className={styles.hint}>{t('export.hint')}</p>

        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <h3 className={styles.sectionTitle}>
              <span>{t('export.boards')}</span>
              <span className={styles.sectionCount}>
                {t('export.selected', { count: `${selectedBoards.size} / ${boards.length}` })}
              </span>
            </h3>
            {boards.length > 0 && (
              <button
                type="button"
                className={styles.linkButton}
                onClick={() => toggleGroup(setSelectedBoards, boardIds, allBoardsSelected)}
              >
                {allBoardsSelected ? t('export.clearAll') : t('export.selectAll')}
              </button>
            )}
          </div>
          <div className={styles.list}>
            {boards.length === 0 ? (
              <p className={styles.empty}>{t('export.noBoards')}</p>
            ) : (
              boards.map((board) => (
                <label key={board.id} className={styles.row}>
                  <input
                    type="checkbox"
                    className={styles.checkbox}
                    checked={selectedBoards.has(board.id)}
                    onChange={(event) =>
                      toggle(setSelectedBoards, board.id, event.target.checked)
                    }
                  />
                  <span className={styles.rowTitle}>{board.title}</span>
                  <span className={styles.rowMeta}>
                    {tc(Object.keys(board.cards).length, 'card')}
                  </span>
                </label>
              ))
            )}
          </div>
        </section>

        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <h3 className={styles.sectionTitle}>
              <span>{t('export.mindmaps')}</span>
              <span className={styles.sectionCount}>
                {t('export.selected', { count: `${selectedMindmaps.size} / ${mindmaps.length}` })}
              </span>
            </h3>
            {mindmaps.length > 0 && (
              <button
                type="button"
                className={styles.linkButton}
                onClick={() => toggleGroup(setSelectedMindmaps, mindmapIds, allMindmapsSelected)}
              >
                {allMindmapsSelected ? t('export.clearAll') : t('export.selectAll')}
              </button>
            )}
          </div>
          <div className={styles.list}>
            {mindmaps.length === 0 ? (
              <p className={styles.empty}>{t('export.noMindmaps')}</p>
            ) : (
              mindmaps.map((mindmap) => (
                <label key={mindmap.id} className={styles.row}>
                  <input
                    type="checkbox"
                    className={styles.checkbox}
                    checked={selectedMindmaps.has(mindmap.id)}
                    onChange={(event) =>
                      toggle(setSelectedMindmaps, mindmap.id, event.target.checked)
                    }
                  />
                  <span className={styles.rowTitle}>{mindmap.title}</span>
                  <span className={styles.rowMeta}>
                    {tc(Object.keys(mindmap.nodes).length, 'node')}
                  </span>
                </label>
              ))
            )}
          </div>
        </section>

        {totalSelected === 0 && <p className={styles.warning}>{t('export.nothingSelected')}</p>}
      </div>
    </Modal>
  )
}
