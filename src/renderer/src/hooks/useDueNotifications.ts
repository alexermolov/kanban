import { useEffect } from 'react'
import { translate } from '@shared/i18n'
import { formatDateKey } from '@shared/utils'
import { useAppStore } from '@renderer/store/store'
import { formatFullDate, formatDueDateTime, getDueDateTime } from '@renderer/lib/format'

const STORAGE_KEY = 'kanban-due-notified'

function loadNotified(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return new Set()
    const parsed: unknown = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((value): value is string => typeof value === 'string'))
    }
  } catch {
    // Storage is best-effort: ignore corrupted values.
  }
  return new Set()
}

function saveNotified(notified: Set<string>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(notified)))
  } catch {
    // Ignore quota / privacy mode failures.
  }
}

/**
 * Shows one desktop notification per card per day when it is due today or
 * overdue. Notified cards are remembered per day in `localStorage`.
 */
export function useDueNotifications(): void {
  const hydrated = useAppStore((state) => state.hydrated)
  const enabled = useAppStore((state) => state.settings.dueNotifications)
  const language = useAppStore((state) => state.settings.language)

  useEffect(() => {
    if (!hydrated || !enabled) return

    const check = () => {
      const state = useAppStore.getState()
      const today = formatDateKey(new Date())
      const now = Date.now()
      const notified = loadNotified()

      // Drop entries from previous days so the set stays small.
      for (const key of Array.from(notified)) {
        if (!key.endsWith(`:${today}`)) notified.delete(key)
      }

      let changed = false
      for (const board of state.boards) {
        for (const card of Object.values(board.cards)) {
          if (card.archived || !card.dueDate) continue
          const reminderMinutes = card.reminderMinutes ?? 0

          if (card.dueTime) {
            const dueAt = getDueDateTime(card.dueDate, card.dueTime)
            if (!dueAt) continue
            const remindAt = dueAt.getTime() - reminderMinutes * 60_000
            if (now < remindAt) continue
            const key = `${card.id}:${card.dueDate}:${card.dueTime}:${reminderMinutes}:${today}`
            if (notified.has(key)) continue
            notified.add(key)
            changed = true
            const overdue = now > dueAt.getTime()
            void window.api
              .notify({
                title: translate(language, overdue ? 'notify.overdueTitle' : 'notify.reminderTitle'),
                body: translate(language, overdue ? 'notify.overdueBody' : 'notify.reminderBody', {
                  title: card.title,
                  date: formatDueDateTime(card.dueDate, card.dueTime, language)
                })
              })
              .catch((error: unknown) => {
                console.warn('[notify] failed to show notification', error)
              })
            continue
          }

          if (card.dueDate > today) continue
          const key = `${card.id}:${card.dueDate}::0:${today}`
          if (notified.has(key)) continue
          notified.add(key)
          changed = true
          const overdue = card.dueDate < today
          void window.api
            .notify({
              title: translate(language, overdue ? 'notify.overdueTitle' : 'notify.dueTitle'),
              body: translate(language, overdue ? 'notify.overdueBody' : 'notify.dueBody', {
                title: card.title,
                date: formatFullDate(card.dueDate, language)
              })
            })
            .catch((error: unknown) => {
              console.warn('[notify] failed to show notification', error)
            })
        }
      }

      if (changed) saveNotified(notified)
    }

    check()
    const timer = window.setInterval(check, 60_000)
    return () => window.clearInterval(timer)
  }, [hydrated, enabled, language])
}
