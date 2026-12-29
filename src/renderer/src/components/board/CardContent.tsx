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

/** Strip Markdown syntax so the card shows a clean plain-text preview. */
function descriptionToText(markdown: string): string {
  return markdown
    .replace(/```[^`]*```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s{0,3}(?:[-*+]|\d+\.)\s+/gm, '')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/^\s{0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/gm, ' ')
    .replace(/[*_~]{1,3}(\S[^*_~]*?)[*_~]{1,3}/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Presentational card body shared by the board list and the drag overlay. */
export function CardContent({ card, labels }: CardContentProps) {
  const { language, t, priorityLabel } = useI18n()
  const cardLabels = labels.filter((label) => card.labelIds.includes(label.id))
  const primaryLabel = cardLabels[0] ?? null
  const extraLabels = cardLabels.length - 1
  const due = card.dueDate ? getDueInfo(card.dueDate, language) : null
  const checklistTotal = card.checklist.length
  const checklistDone = card.checklist.filter((item) => item.done).length
  const priority = PRIORITY_META[card.priority]
  const priorityText = priorityLabel(card.priority)
  const description = descriptionToText(card.description)
  const hasDescription = description !== ''
  const hasMeta =
    card.priority !== 'none' || due !== null || checklistTotal > 0 || hasDescription

  return (
    <div className={styles.content}>
      <div
        className={cx(styles.labelBand, primaryLabel && styles.labelBandColored)}
        style={
          primaryLabel
            ? ({ '--label-color': primaryLabel.color } as CSSProperties)
            : undefined
        }
        title={primaryLabel ? cardLabels.map((label) => label.name).join(', ') : undefined}
      >
        <span className={styles.labelBandName}>
          {primaryLabel ? primaryLabel.name : t('card.noLabel')}
        </span>
        {extraLabels > 0 && <span className={styles.labelBandMore}>+{extraLabels}</span>}
      </div>
      <div className={styles.title}>{card.title}</div>
      {hasDescription && (
        <div className={styles.description} title={description}>
          {description}
        </div>
      )}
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
