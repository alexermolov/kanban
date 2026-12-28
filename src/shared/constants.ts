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

/**
 * Colors offered for column headers and card accents. Slightly stronger hues
 * than LABEL_COLORS so the tint stays visible on both light and dark themes.
 */
export const ACCENT_ELEMENT_COLORS: readonly string[] = [
  '#e11d48',
  '#ea580c',
  '#ca8a04',
  '#16a34a',
  '#0d9488',
  '#0284c7',
  '#4f46e5',
  '#9333ea',
  '#db2777',
  '#475569'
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
      'radial-gradient(1100px 640px at 6% -14%, rgba(99, 102, 241, 0.34), transparent 60%), radial-gradient(900px 560px at 102% -2%, rgba(14, 165, 233, 0.28), transparent 56%), radial-gradient(1000px 700px at 55% 118%, rgba(168, 85, 247, 0.22), transparent 62%)',
    dark:
      'radial-gradient(1100px 640px at 6% -14%, rgba(99, 102, 241, 0.42), transparent 60%), radial-gradient(900px 560px at 102% -2%, rgba(14, 165, 233, 0.34), transparent 56%), radial-gradient(1000px 700px at 55% 118%, rgba(168, 85, 247, 0.28), transparent 62%)'
  },
  {
    id: 'sunset',
    light:
      'radial-gradient(1100px 640px at -2% -4%, rgba(236, 72, 153, 0.3), transparent 58%), radial-gradient(950px 600px at 102% 6%, rgba(249, 115, 22, 0.28), transparent 58%), radial-gradient(900px 620px at 50% 116%, rgba(234, 179, 8, 0.18), transparent 60%)',
    dark:
      'radial-gradient(1100px 640px at -2% -4%, rgba(236, 72, 153, 0.38), transparent 58%), radial-gradient(950px 600px at 102% 6%, rgba(249, 115, 22, 0.32), transparent 58%), radial-gradient(900px 620px at 50% 116%, rgba(234, 179, 8, 0.2), transparent 60%)'
  },
  {
    id: 'ocean',
    light:
      'linear-gradient(160deg, #d3e9ff 0%, #e9f1fa 46%, #d2f1ec 100%), radial-gradient(900px 560px at 100% 108%, rgba(14, 165, 233, 0.22), transparent 60%)',
    dark:
      'linear-gradient(160deg, #16233a 0%, #1b1e24 55%, #14262a 100%), radial-gradient(900px 560px at 100% 108%, rgba(14, 165, 233, 0.26), transparent 60%)'
  },
  {
    id: 'forest',
    light:
      'linear-gradient(160deg, #d9f0e0 0%, #eaf2ec 50%, #e4eecf 100%), radial-gradient(900px 560px at 0% 108%, rgba(34, 197, 94, 0.2), transparent 60%)',
    dark:
      'linear-gradient(160deg, #15241b 0%, #1b1e24 55%, #182216 100%), radial-gradient(900px 560px at 0% 108%, rgba(34, 197, 94, 0.22), transparent 60%)'
  },
  {
    id: 'mono',
    light: 'linear-gradient(160deg, #e2e5ec 0%, #f4f5f8 100%)',
    dark: 'linear-gradient(160deg, #23262d 0%, #1b1e24 100%)'
  }
]

export const THEME_OPTIONS: readonly ThemeMode[] = ['light', 'dark', 'system']

export const DENSITY_OPTIONS: readonly Density[] = ['comfortable', 'compact']

/** Maximum number of undo steps kept in memory. */
export const HISTORY_LIMIT = 100
