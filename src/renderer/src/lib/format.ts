import { translate } from '@shared/i18n'
import { parseDateKey } from '@shared/utils'
import type { Language } from '@shared/types'

export type DueStatus = 'overdue' | 'today' | 'upcoming'

export interface DueInfo {
  label: string
  status: DueStatus
}

const LOCALES: Record<Language, string> = {
  ru: 'ru-RU',
  en: 'en-US'
}

function startOfToday(): Date {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  return date
}

/** Human-friendly label and urgency state for a `YYYY-MM-DD` due date. */
export function getDueInfo(dateKey: string, language: Language): DueInfo | null {
  const date = parseDateKey(dateKey)
  if (!date) return null
  const today = startOfToday()
  const diffDays = Math.round((date.getTime() - today.getTime()) / 86_400_000)

  if (diffDays === 0) return { label: translate(language, 'due.today'), status: 'today' }
  if (diffDays === 1) return { label: translate(language, 'due.tomorrow'), status: 'upcoming' }
  if (diffDays === -1) return { label: translate(language, 'due.yesterday'), status: 'overdue' }

  const sameYear = date.getFullYear() === today.getFullYear()
  const label = new Intl.DateTimeFormat(LOCALES[language], {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' })
  })
    .format(date)
    .replace(/\.$/, '')

  return { label, status: diffDays < 0 ? 'overdue' : 'upcoming' }
}

export function formatFullDate(dateKey: string, language: Language): string {
  const date = parseDateKey(dateKey)
  if (!date) return ''
  return new Intl.DateTimeFormat(LOCALES[language], {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(date)
}

const TIME_KEY = /^([01]\d|2[0-3]):([0-5]\d)$/

/** Combines a `YYYY-MM-DD` due date with an optional `HH:MM` time into a local date. */
export function getDueDateTime(
  dateKey: string,
  timeKey: string | null | undefined
): Date | null {
  const date = parseDateKey(dateKey)
  if (!date) return null
  if (timeKey) {
    const match = TIME_KEY.exec(timeKey)
    if (match) date.setHours(Number(match[1]), Number(match[2]), 0, 0)
  }
  return date
}

/** Human-friendly due date, including the due time when it is set. */
export function formatDueDateTime(
  dateKey: string,
  timeKey: string | null | undefined,
  language: Language
): string {
  const date = getDueDateTime(dateKey, timeKey)
  if (!date) return ''
  if (!timeKey || !TIME_KEY.test(timeKey)) return formatFullDate(dateKey, language)
  return new Intl.DateTimeFormat(LOCALES[language], {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date)
}

export function formatDateTime(iso: string, language: Language): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(LOCALES[language], {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date)
}
