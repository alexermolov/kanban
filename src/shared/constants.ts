import type { BoardBackground, Density, Language, Priority, ThemeMode } from './types'

export const APP_NAME = 'Kanban'

export const LANGUAGES: readonly Language[] = ['ru', 'en']

export const PRIORITY_ORDER: readonly Priority[] = ['none', 'low', 'medium', 'high', 'urgent']

/** Colors for each priority. Labels live in the i18n dictionary. */
export const PRIORITY_META: Record<Priority, { color: string }> = {
  none: { color: 'var(--text-muted)' },
  low: { color: 'var(--priority-low)' },
  medium: { color: 'var(--priority-medium)' },
  high: { color: 'var(--priority-high)' },
  urgent: { color: 'var(--priority-urgent)' }
}

/** Colors offered for board labels. */
export const LABEL_COLORS: readonly string[] = [
  '#ef4444',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#14b8a6',
  '#3b82f6',
  '#6366f1',
  '#a855f7',
  '#ec4899',
  '#64748b'
]

/** Colors assigned to mindmap branches. */
export const MINDMAP_COLORS: readonly string[] = [
  '#6366f1',
  '#0ea5e9',
  '#14b8a6',
  '#22c55e',
  '#f59e0b',
  '#f97316',
  '#ec4899',
  '#a855f7'
]

/** Colors offered for the global accent. */
export const ACCENT_COLORS: readonly string[] = [
  '#6366f1',
  '#0ea5e9',
  '#14b8a6',
  '#22c55e',
  '#f59e0b',
  '#ef4444',
  '#ec4899',
  '#a855f7'
]

export interface BoardBackgroundDef {
  id: BoardBackground
  light: string
  dark: string
}

const NONE = 'transparent'

export const BOARD_BACKGROUNDS: readonly BoardBackgroundDef[] = [
  { id: 'default', light: NONE, dark: NONE },
  {
    id: 'aurora',
    light:
      'radial-gradient(900px 520px at 8% -12%, rgba(99, 102, 241, 0.18), transparent 62%), radial-gradient(800px 480px at 100% 0%, rgba(14, 165, 233, 0.15), transparent 58%)',
    dark:
      'radial-gradient(900px 520px at 8% -12%, rgba(99, 102, 241, 0.26), transparent 62%), radial-gradient(800px 480px at 100% 0%, rgba(14, 165, 233, 0.2), transparent 58%)'
  },
  {
    id: 'sunset',
    light:
      'radial-gradient(900px 520px at 0% 0%, rgba(236, 72, 153, 0.15), transparent 60%), radial-gradient(800px 520px at 100% 10%, rgba(249, 115, 22, 0.15), transparent 60%)',
    dark:
      'radial-gradient(900px 520px at 0% 0%, rgba(236, 72, 153, 0.22), transparent 60%), radial-gradient(800px 520px at 100% 10%, rgba(249, 115, 22, 0.17), transparent 60%)'
  },
  {
    id: 'ocean',
    light: 'linear-gradient(160deg, #e4f2ff 0%, #f2f5fa 48%, #e3f6f3 100%)',
    dark: 'linear-gradient(160deg, #0b1828 0%, #0f1115 55%, #0b1a1c 100%)'
  },
  {
    id: 'forest',
    light: 'linear-gradient(160deg, #e7f5eb 0%, #f2f6f3 50%, #eff4e3 100%)',
    dark: 'linear-gradient(160deg, #0c1a13 0%, #0f1115 55%, #12190f 100%)'
  },
  {
    id: 'mono',
    light: 'linear-gradient(160deg, #e9ebf0 0%, #f6f7f9 100%)',
    dark: 'linear-gradient(160deg, #15181e 0%, #0f1115 100%)'
  }
]

export const THEME_OPTIONS: readonly ThemeMode[] = ['light', 'dark', 'system']

export const DENSITY_OPTIONS: readonly Density[] = ['comfortable', 'compact']

/** Maximum number of undo steps kept in memory. */
export const HISTORY_LIMIT = 100
