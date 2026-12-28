import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Check, SlidersHorizontal } from 'lucide-react'
import { PRIORITY_META } from '@shared/constants'
import type { TranslationKey } from '@shared/i18n'
import type { Board, ChecklistFilter, DueFilter, Filters, Priority } from '@shared/types'
import { useI18n } from '@renderer/i18n'
import { cx } from '@renderer/lib/cx'
import { Button } from '@renderer/components/ui/Button'
import styles from './FilterPopover.module.css'

const FILTER_PRIORITIES: readonly Priority[] = ['urgent', 'high', 'medium', 'low']
const DUE_OPTIONS: readonly DueFilter[] = ['any', 'overdue', 'today', 'week', 'noDate']
const CHECKLIST_OPTIONS: readonly ChecklistFilter[] = ['any', 'incomplete', 'complete']

const DUE_LABEL_KEYS: Record<DueFilter, TranslationKey> = {
  any: 'filters.dueAny',
  overdue: 'filters.dueOverdue',
  today: 'filters.dueToday',
  week: 'filters.dueWeek',
  noDate: 'filters.dueNoDate'
}

const CHECKLIST_LABEL_KEYS: Record<ChecklistFilter, TranslationKey> = {
  any: 'filters.checklistAny',
  incomplete: 'filters.checklistIncomplete',
  complete: 'filters.checklistComplete'
}

interface FilterPopoverProps {
  board: Board
  filters: Filters
  activeCount: number
  onToggleLabel: (labelId: string) => void
  onTogglePriority: (priority: Priority) => void
  onSetDue: (due: DueFilter) => void
  onSetChecklist: (checklist: ChecklistFilter) => void
  onReset: () => void
}

/** Dropdown panel for filtering cards by labels, priority, due date and checklist. */
export function FilterPopover({
  board,
  filters,
  activeCount,
  onToggleLabel,
  onTogglePriority,
  onSetDue,
  onSetChecklist,
  onReset
}: FilterPopoverProps) {
  const { t, priorityLabel } = useI18n()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null
      if (target && rootRef.current?.contains(target)) return
      setOpen(false)
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
    }

    window.addEventListener('pointerdown', handlePointerDown, true)
    window.addEventListener('keydown', handleKeyDown, true)
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown, true)
      window.removeEventListener('keydown', handleKeyDown, true)
    }
  }, [open])

  const active = activeCount > 0 || open

  return (
    <div className={styles.root} ref={rootRef}>
      <Button
        variant="secondary"
        icon={<SlidersHorizontal size={15} />}
        className={cx(active && styles.triggerActive)}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((value) => !value)}
      >
        {t('filters.title')}
        {activeCount > 0 && <span className={styles.badge}>{activeCount}</span>}
      </Button>

      {open && (
        <div className={styles.panel} role="dialog" aria-label={t('filters.title')}>
          <section className={styles.section}>
            <h3 className={styles.sectionTitle}>{t('filters.labels')}</h3>
            {board.labels.length > 0 ? (
              <div className={styles.chips}>
                {board.labels.map((label) => {
                  const selected = filters.labelIds.includes(label.id)
                  return (
                    <button
                      key={label.id}
                      type="button"
                      className={cx(styles.chip, styles.labelChip, selected && styles.labelChipActive)}
                      style={{ '--label-color': label.color } as CSSProperties}
                      aria-pressed={selected}
                      onClick={() => onToggleLabel(label.id)}
                    >
                      <span className={styles.labelDot} />
                      <span className={styles.chipText}>{label.name}</span>
                      {selected && <Check size={13} strokeWidth={2.6} className={styles.check} />}
                    </button>
                  )
                })}
              </div>
            ) : (
              <p className={styles.empty}>{t('filters.noLabels')}</p>
            )}
          </section>

          <section className={styles.section}>
            <h3 className={styles.sectionTitle}>{t('filters.priority')}</h3>
            <div className={styles.chips}>
              {FILTER_PRIORITIES.map((priority) => {
                const meta = PRIORITY_META[priority]
                const selected = filters.priorities.includes(priority)
                return (
                  <button
                    key={priority}
                    type="button"
                    className={cx(styles.chip, styles.priorityChip, selected && styles.priorityChipActive)}
                    style={{ '--priority-color': meta.color } as CSSProperties}
                    aria-pressed={selected}
                    onClick={() => onTogglePriority(priority)}
                  >
                    <span className={styles.priorityDot} />
                    <span className={styles.chipText}>{priorityLabel(priority)}</span>
                    {selected && <Check size={13} strokeWidth={2.6} className={styles.check} />}
                  </button>
                )
              })}
            </div>
          </section>

          <section className={styles.section}>
            <h3 className={styles.sectionTitle}>{t('filters.due')}</h3>
            <div className={styles.chips}>
              {DUE_OPTIONS.map((value) => {
                const selected = filters.due === value
                return (
                  <button
                    key={value}
                    type="button"
                    className={cx(styles.chip, selected && styles.optionChipActive)}
                    aria-pressed={selected}
                    onClick={() => onSetDue(value)}
                  >
                    <span className={styles.chipText}>{t(DUE_LABEL_KEYS[value])}</span>
                    {selected && <Check size={13} strokeWidth={2.6} className={styles.check} />}
                  </button>
                )
              })}
            </div>
          </section>

          <section className={styles.section}>
            <h3 className={styles.sectionTitle}>{t('filters.checklist')}</h3>
            <div className={styles.chips}>
              {CHECKLIST_OPTIONS.map((value) => {
                const selected = filters.checklist === value
                return (
                  <button
                    key={value}
                    type="button"
                    className={cx(styles.chip, selected && styles.optionChipActive)}
                    aria-pressed={selected}
                    onClick={() => onSetChecklist(value)}
                  >
                    <span className={styles.chipText}>{t(CHECKLIST_LABEL_KEYS[value])}</span>
                    {selected && <Check size={13} strokeWidth={2.6} className={styles.check} />}
                  </button>
                )
              })}
            </div>
          </section>

          <div className={styles.footer}>
            <Button variant="ghost" size="sm" disabled={activeCount === 0} onClick={onReset}>
              {t('filters.reset')}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
