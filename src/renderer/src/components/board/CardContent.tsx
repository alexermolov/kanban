import type { CSSProperties } from 'react'
import { AlignLeft, CalendarDays, Flag, ListChecks } from 'lucide-react'
import { PRIORITY_META } from '@shared/constants'
import type { Card, Label } from '@shared/types'
import { useI18n } from '@renderer/i18n'
import { cx } from '@renderer/lib/cx'
import { formatDueDateTime, getDueInfo } from '@renderer/lib/format'
import styles from './CardContent.module.css'

interface CardContentProps {
  card: Card
  labels: Label[]
}

/** Presentational card body shared by the board list and the drag overlay. */
export function CardContent({ card, labels }: CardContentProps) {
  const { language, t, priorityLabel } = useI18n()
  const cardLabels = labels.filter((label) => card.labelIds.includes(label.id))
  const due = card.dueDate ? getDueInfo(card.dueDate, language) : null
  const checklistTotal = card.checklist.length
  const checklistDone = card.checklist.filter((item) => item.done).length
  const priority = PRIORITY_META[card.priority]
  const priorityText = priorityLabel(card.priority)
  const hasDescription = card.description.trim() !== ''
  const hasMeta =
    card.priority !== 'none' || due !== null || checklistTotal > 0 || hasDescription

  return (
    <div className={styles.content}>
      {cardLabels.length > 0 && (
        <div className={styles.labels}>
          {cardLabels.map((label) => (
            <span
              key={label.id}
              className={styles.label}
              style={{ '--label-color': label.color } as CSSProperties}
            >
              {label.name}
            </span>
          ))}
        </div>
      )}
      <div className={styles.title}>{card.title}</div>
      {hasMeta && (
        <div className={styles.meta}>
          {card.priority !== 'none' && (
            <span
              className={styles.metaItem}
              style={{ color: priority.color }}
              title={t('card.priorityTitle', { label: priorityText })}
            >
              <Flag size={13} fill="currentColor" />
              {card.priority === 'urgent' && (
                <span className={styles.priorityText}>{priorityText}</span>
              )}
            </span>
          )}
          {due && (
            <span
              className={cx(
                styles.metaItem,
                due.status === 'overdue' && styles.overdue,
                due.status === 'today' && styles.today
              )}
              title={t('card.dueTitle', {
                date: card.dueDate
                  ? formatDueDateTime(card.dueDate, card.dueTime, language)
                  : ''
              })}
            >
              <CalendarDays size={13} />
              {due.label}
              {card.dueTime ? ` · ${card.dueTime}` : ''}
            </span>
          )}
          {checklistTotal > 0 && (
            <span
              className={cx(styles.metaItem, checklistDone === checklistTotal && styles.checklistDone)}
              title={t('card.checklistTitle')}
            >
              <ListChecks size={13} />
              {checklistDone}/{checklistTotal}
            </span>
          )}
          {hasDescription && (
            <span className={styles.metaItem} title={t('card.hasDescription')}>
              <AlignLeft size={13} />
            </span>
          )}
        </div>
      )}
      {checklistTotal > 0 && (
        <div className={styles.progress} aria-hidden>
          <div
            className={styles.progressFill}
            style={{ width: `${(checklistDone / checklistTotal) * 100}%` }}
          />
        </div>
      )}
    </div>
  )
}
