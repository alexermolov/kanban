export type Priority = 'none' | 'low' | 'medium' | 'high' | 'urgent'

/** Top-level workspace mode: kanban boards or mindmap editor. */
export type WorkspaceMode = 'kanban' | 'mindmap'

export interface Label {
  id: string
  name: string
  /** Hex color, e.g. `#ef4444`. */
  color: string
}

export interface ChecklistItem {
  id: string
  text: string
  done: boolean
}

export interface Comment {
  id: string
  text: string
  /** ISO timestamp when the comment was created. */
  createdAt: string
}

export interface Card {
  id: string
  title: string
  description: string
  labelIds: string[]
  /** Local date in `YYYY-MM-DD` format, or `null` when no due date is set. */
  dueDate: string | null
  /** Local time in `HH:MM` format, or `null` when no due time is set. */
  dueTime: string | null
  /** Minutes before the due moment to remind, or `null` to remind at the due moment. */
  reminderMinutes: number | null
  priority: Priority
  /** Hex accent color of the card, or `null` to inherit the default card style. */
  color: string | null
  checklist: ChecklistItem[]
  /** Chronological notes / change history entries (single-user "comments"). */
  comments: Comment[]
  /** IDs of related cards on the same board. */
  relatedCardIds: string[]
  /** Archived cards live in the board's archive column instead of the regular columns. */
  archived: boolean
  /** ISO timestamp of when the card was archived, or `null` for active cards. */
  archivedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface Column {
  id: string
  title: string
  cardIds: string[]
  /** Maximum number of cards allowed in the column, or `null` for unlimited. */
  wipLimit: number | null
  /** Hex accent color of the column header strip, or `null` for the default style. */
  color: string | null
  /** Automatic card sort mode, or `null` for manual order. */
  sortBy: SortMode | null
}

export interface Board {
  id: string
  title: string
  description: string
  columns: Column[]
  cards: Record<string, Card>
  labels: Label[]
  createdAt: string
  updatedAt: string
}

export type MindmapSide = 'left' | 'right'
export type MindmapLayout = 'balanced' | 'right'

export interface MindmapNode {
  id: string
  text: string
  /** Hex color of the branch, or `null` to inherit from the nearest colored ancestor. */
  color: string | null
  /** Which side of the root the branch grows on (meaningful for root children). */
  side: MindmapSide
  collapsed: boolean
  /** Marks the branch as done: the node is struck through and dimmed. */
  done: boolean
  /** Optional URL attached to the node (external link or resource). */
  url: string | null
  /** Ordered child node ids. */
  children: string[]
  createdAt: string
  updatedAt: string
}

export interface Mindmap {
  id: string
  title: string
  layout: MindmapLayout
  rootId: string
  nodes: Record<string, MindmapNode>
  createdAt: string
  updatedAt: string
}

export type ThemeMode = 'light' | 'dark' | 'system'
export type Density = 'comfortable' | 'compact'
export type BoardBackground = 'default' | 'aurora' | 'sunset' | 'ocean' | 'forest' | 'mono'
export type Language = 'ru' | 'en'

export interface Settings {
  /** Interface language. */
  language: Language
  theme: ThemeMode
  /** Accent color as a hex string. */
  accent: string
  density: Density
  background: BoardBackground
  /** Ask for confirmation before destructive actions. */
  confirmDelete: boolean
  /** Show desktop notifications for cards that are due today or overdue. */
  dueNotifications: boolean
  /**
   * Days an archived card stays visible in the archive column. Older cards are
   * hidden from the column but kept in the archive until the user deletes them.
   * `0` disables hiding.
   */
  archiveRetentionDays: number
}

export type SortMode = 'manual' | 'priority' | 'dueDate' | 'createdAt' | 'title'

export type DueFilter = 'any' | 'overdue' | 'today' | 'week' | 'noDate'
export type ChecklistFilter = 'any' | 'incomplete' | 'complete'

export interface Filters {
  search: string
  labelIds: string[]
  priorities: Priority[]
  due: DueFilter
  checklist: ChecklistFilter
}

/** Everything that is persisted to disk. */
export interface PersistedState {
  boards: Board[]
  activeBoardId: string | null
  mindmaps: Mindmap[]
  activeMindmapId: string | null
  mode: WorkspaceMode
  settings: Settings
}

/** Shape of an exported `.json` file. */
export interface ExportEnvelope {
  app: 'kanban-desktop'
  version: 1
  exportedAt: string
  state: PersistedState
}
