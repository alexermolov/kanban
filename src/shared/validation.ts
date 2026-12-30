import { BOARD_BACKGROUNDS, LABEL_COLORS, LANGUAGES, PRIORITY_ORDER } from './constants'
import { DEFAULT_SETTINGS } from './defaults'
import { translate } from './i18n'
import type {
  Board,
  BoardBackground,
  Card,
  ChecklistItem,
  Column,
  Comment,
  Density,
  Label,
  Language,
  Mindmap,
  MindmapLayout,
  MindmapNode,
  MindmapSide,
  PersistedState,
  Priority,
  Settings,
  SortMode,
  ThemeMode,
  WorkspaceMode
} from './types'
import { isRecord, newId, parseDateKey } from './utils'

const HEX_COLOR = /^#[0-9a-f]{6}$/i

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function optId(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null
}

function hexColor(value: unknown, fallback: string): string {
  return typeof value === 'string' && HEX_COLOR.test(value) ? value.toLowerCase() : fallback
}

function uniqueId(candidate: string | null, seen: Set<string>): string {
  let id = candidate ?? newId()
  while (seen.has(id)) id = newId()
  seen.add(id)
  return id
}

function sanitizeDueDate(value: unknown): string | null {
  return typeof value === 'string' && parseDateKey(value) ? value : null
}

const TIME_KEY = /^([01]\d|2[0-3]):([0-5]\d)$/

function sanitizeDueTime(value: unknown): string | null {
  return typeof value === 'string' && TIME_KEY.test(value) ? value : null
}

function sanitizeReminderMinutes(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null
  // Cap at one week so a corrupted value cannot schedule a reminder far away.
  return Math.min(Math.floor(value), 7 * 24 * 60)
}

function sanitizeComments(raw: unknown, seen: Set<string>): Comment[] {
  if (!Array.isArray(raw)) return []
  const now = new Date().toISOString()
  const comments: Comment[] = []
  for (const entry of raw) {
    if (!isRecord(entry)) continue
    const text = str(entry.text)
    if (!text.trim()) continue
    comments.push({
      id: uniqueId(optId(entry.id), seen),
      text,
      createdAt: str(entry.createdAt) || now
    })
  }
  return comments
}

function sanitizePriority(value: unknown): Priority {
  return PRIORITY_ORDER.includes(value as Priority) ? (value as Priority) : 'none'
}

function sanitizeSortBy(value: unknown): SortMode | null {
  if (value === 'priority' || value === 'dueDate' || value === 'createdAt' || value === 'title') return value
  return null
}

function sanitizeChecklist(raw: unknown, seen: Set<string>): ChecklistItem[] {
  if (!Array.isArray(raw)) return []
  const items: ChecklistItem[] = []
  for (const entry of raw) {
    if (!isRecord(entry)) continue
    items.push({
      id: uniqueId(optId(entry.id), seen),
      text: str(entry.text),
      done: entry.done === true
    })
  }
  return items
}

function sanitizeCard(raw: unknown, id: string, seen: Set<string>, language: Language): Card | null {
  if (!isRecord(raw)) return null
  const now = new Date().toISOString()
  const archived = raw.archived === true
  return {
    id,
    title: str(raw.title).trim() || translate(language, 'default.untitled'),
    description: str(raw.description),
    labelIds: Array.isArray(raw.labelIds)
      ? raw.labelIds.filter((value): value is string => typeof value === 'string')
      : [],
    dueDate: sanitizeDueDate(raw.dueDate),
    dueTime: sanitizeDueTime(raw.dueTime),
    reminderMinutes: sanitizeReminderMinutes(raw.reminderMinutes),
    priority: sanitizePriority(raw.priority),
    color: sanitizeOptionalColor(raw.color),
    checklist: sanitizeChecklist(raw.checklist, seen),
    comments: sanitizeComments(raw.comments, seen),
    relatedCardIds: Array.isArray(raw.relatedCardIds)
      ? raw.relatedCardIds.filter((value): value is string => typeof value === 'string')
      : [],
    archived,
    // Archived cards saved before `archivedAt` existed fall back to `updatedAt`.
    archivedAt: archived ? str(raw.archivedAt) || str(raw.updatedAt) || now : null,
    createdAt: str(raw.createdAt) || now,
    updatedAt: str(raw.updatedAt) || now
  }
}

function sanitizeWipLimit(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null
  return Math.floor(value)
}

function sanitizeBoard(raw: unknown, language: Language): Board | null {
  if (!isRecord(raw)) return null
  const now = new Date().toISOString()
  const seen = new Set<string>()
  const id = uniqueId(optId(raw.id), seen)

  const labels: Label[] = []
  if (Array.isArray(raw.labels)) {
    for (const entry of raw.labels) {
      if (!isRecord(entry)) continue
      const fallbackColor = LABEL_COLORS[labels.length % LABEL_COLORS.length] ?? '#64748b'
      labels.push({
        id: uniqueId(optId(entry.id), seen),
        name: str(entry.name).trim() || translate(language, 'default.label'),
        color: hexColor(entry.color, fallbackColor)
      })
    }
  }
  const labelIdSet = new Set(labels.map((label) => label.id))

  // Raw columns keep references to raw card keys until cards are sanitized.
  const rawColumns: { id: string; title: string; wipLimit: number | null; color: string | null; sortBy: SortMode | null; rawCardIds: string[] }[] = []
  if (Array.isArray(raw.columns)) {
    for (const entry of raw.columns) {
      if (!isRecord(entry)) continue
      rawColumns.push({
        id: uniqueId(optId(entry.id), seen),
        title: str(entry.title).trim() || translate(language, 'default.column'),
        wipLimit: sanitizeWipLimit(entry.wipLimit),
        color: sanitizeOptionalColor(entry.color),
        sortBy: sanitizeSortBy(entry.sortBy),
        rawCardIds: Array.isArray(entry.cardIds)
          ? entry.cardIds.filter((value): value is string => typeof value === 'string')
          : []
      })
    }
  }

  const cards: Record<string, Card> = {}
  const cardKeyMap = new Map<string, string>()
  if (isRecord(raw.cards)) {
    for (const [key, value] of Object.entries(raw.cards)) {
      if (!isRecord(value)) continue
      const cardId = uniqueId(optId(value.id) ?? optId(key), seen)
      const card = sanitizeCard(value, cardId, seen, language)
      if (!card) continue
      card.labelIds = [...new Set(card.labelIds.filter((labelId) => labelIdSet.has(labelId)))]
      cards[card.id] = card
      cardKeyMap.set(key, card.id)
      const rawId = optId(value.id)
      if (rawId && !cardKeyMap.has(rawId)) cardKeyMap.set(rawId, card.id)
    }
  }

  const placed = new Set<string>()
  const columns: Column[] = rawColumns.map((rawColumn) => {
    const cardIds: string[] = []
    for (const rawCardId of rawColumn.rawCardIds) {
      const cardId = cardKeyMap.get(rawCardId)
      if (cardId && !placed.has(cardId)) {
        placed.add(cardId)
        cardIds.push(cardId)
      }
    }
    return {
      id: rawColumn.id,
      title: rawColumn.title,
      cardIds,
      wipLimit: rawColumn.wipLimit,
      color: rawColumn.color,
      sortBy: rawColumn.sortBy
    }
  })

  // Cards that were not referenced by any column are attached to the first column
  // so that no user data is silently lost.
  const orphans = Object.values(cards)
    .filter((card) => !placed.has(card.id))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const firstColumn = columns[0]
  if (firstColumn && orphans.length > 0) {
    for (const card of orphans) {
      firstColumn.cardIds.push(card.id)
      placed.add(card.id)
    }
  }
  for (const cardId of Object.keys(cards)) {
    if (!placed.has(cardId)) delete cards[cardId]
  }

  return {
    id,
    title: str(raw.title).trim() || translate(language, 'default.untitled'),
    description: str(raw.description),
    columns,
    cards,
    labels,
    createdAt: str(raw.createdAt) || now,
    updatedAt: str(raw.updatedAt) || now
  }
}

const THEMES: readonly ThemeMode[] = ['light', 'dark', 'system']
const DENSITIES: readonly Density[] = ['comfortable', 'compact']
const MAX_ARCHIVE_RETENTION_DAYS = 3650

function sanitizeArchiveRetentionDays(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return DEFAULT_SETTINGS.archiveRetentionDays
  }
  return Math.min(Math.floor(value), MAX_ARCHIVE_RETENTION_DAYS)
}

function sanitizeMindmapSide(value: unknown): MindmapSide {
  return value === 'left' ? 'left' : 'right'
}

function sanitizeMindmapLayout(value: unknown): MindmapLayout {
  return value === 'right' ? 'right' : 'balanced'
}

function sanitizeNodeColor(value: unknown): string | null {
  return typeof value === 'string' && HEX_COLOR.test(value) ? value.toLowerCase() : null
}

function sanitizeNodeUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return null
  return /^https?:\/\//i.test(trimmed) ? trimmed : null
}

/** Optional hex color for cards and columns; invalid or missing values become `null`. */
function sanitizeOptionalColor(value: unknown): string | null {
  return sanitizeNodeColor(value)
}

/**
 * Restores a mindmap tree from untrusted data: fixes broken parent/child links,
 * drops cycles and attaches unreachable nodes to the root so no data is lost.
 */
function sanitizeMindmap(raw: unknown, language: Language): Mindmap | null {
  if (!isRecord(raw)) return null
  const now = new Date().toISOString()
  const seen = new Set<string>()
  const id = uniqueId(optId(raw.id), seen)

  interface RawNode {
    id: string
    text: string
    color: string | null
    side: MindmapSide
    collapsed: boolean
    done: boolean
    url: string | null
    childKeys: string[]
  }

  const rawNodes = new Map<string, RawNode>()
  const keyMap = new Map<string, string>()
  if (isRecord(raw.nodes)) {
    for (const [key, value] of Object.entries(raw.nodes)) {
      if (!isRecord(value)) continue
      const nodeId = uniqueId(optId(value.id) ?? optId(key), seen)
      rawNodes.set(nodeId, {
        id: nodeId,
        text: str(value.text).trim() || translate(language, 'default.branch'),
        color: sanitizeNodeColor(value.color),
        side: sanitizeMindmapSide(value.side),
        collapsed: value.collapsed === true,
        done: value.done === true,
        url: sanitizeNodeUrl(value.url),
        childKeys: Array.isArray(value.children)
          ? value.children.filter((entry): entry is string => typeof entry === 'string')
          : []
      })
      if (!keyMap.has(key)) keyMap.set(key, nodeId)
      const rawId = optId(value.id)
      if (rawId && !keyMap.has(rawId)) keyMap.set(rawId, nodeId)
    }
  }
  if (rawNodes.size === 0) return null

  const rawRootId = optId(raw.rootId)
  let rootId = rawRootId ? (keyMap.get(rawRootId) ?? null) : null
  if (!rootId || !rawNodes.has(rootId)) {
    rootId = rawNodes.keys().next().value ?? null
  }
  if (!rootId) return null

  const visited = new Set<string>()
  const nodes: Record<string, MindmapNode> = {}

  const buildNode = (nodeId: string): void => {
    const rawNode = rawNodes.get(nodeId)
    if (!rawNode) return
    visited.add(nodeId)
    const children: string[] = []
    for (const key of rawNode.childKeys) {
      const childId = keyMap.get(key)
      if (!childId || visited.has(childId) || childId === nodeId) continue
      if (!rawNodes.has(childId)) continue
      visited.add(childId)
      children.push(childId)
      buildNode(childId)
    }
    nodes[nodeId] = {
      id: nodeId,
      text: rawNode.text,
      color: rawNode.color,
      side: rawNode.side,
      collapsed: rawNode.collapsed,
      done: rawNode.done,
      url: rawNode.url,
      children,
      createdAt: now,
      updatedAt: now
    }
  }

  buildNode(rootId)

  const rootNode = nodes[rootId]
  if (rootNode) {
    for (const nodeId of rawNodes.keys()) {
      if (visited.has(nodeId)) continue
      visited.add(nodeId)
      buildNode(nodeId)
      rootNode.children.push(nodeId)
    }
  }

  return {
    id,
    title: str(raw.title).trim() || translate(language, 'default.untitled'),
    layout: sanitizeMindmapLayout(raw.layout),
    rootId,
    nodes,
    createdAt: str(raw.createdAt) || now,
    updatedAt: str(raw.updatedAt) || now
  }
}

export function sanitizeSettings(raw: unknown): Settings {
  const source = isRecord(raw) ? raw : {}
  const theme = THEMES.includes(source.theme as ThemeMode)
    ? (source.theme as ThemeMode)
    : DEFAULT_SETTINGS.theme
  const density = DENSITIES.includes(source.density as Density)
    ? (source.density as Density)
    : DEFAULT_SETTINGS.density
  const background = BOARD_BACKGROUNDS.some((def) => def.id === source.background)
    ? (source.background as BoardBackground)
    : DEFAULT_SETTINGS.background
  const language = LANGUAGES.includes(source.language as Language)
    ? (source.language as Language)
    : DEFAULT_SETTINGS.language
  return {
    language,
    theme,
    accent: hexColor(source.accent, DEFAULT_SETTINGS.accent),
    density,
    background,
    confirmDelete:
      typeof source.confirmDelete === 'boolean' ? source.confirmDelete : DEFAULT_SETTINGS.confirmDelete,
    dueNotifications:
      typeof source.dueNotifications === 'boolean'
        ? source.dueNotifications
        : DEFAULT_SETTINGS.dueNotifications,
    archiveRetentionDays: sanitizeArchiveRetentionDays(source.archiveRetentionDays)
  }
}

/**
 * Validates untrusted data (saved file, imported JSON) and returns a consistent
 * application state. Returns `null` when the input is not a state at all.
 */
export function sanitizePersistedState(raw: unknown): PersistedState | null {
  if (!isRecord(raw)) return null
  const source = isRecord(raw.state) ? raw.state : raw

  // Accept the export envelope, a raw application state, and also a single
  // board or mind map so that individually exported items can be imported.
  let candidate: Record<string, unknown>
  if (Array.isArray(source.boards) || Array.isArray(source.mindmaps)) {
    candidate = source
  } else if (Array.isArray(source.columns) && isRecord(source.cards)) {
    candidate = { boards: [source] }
  } else if (isRecord(source.nodes) && typeof source.rootId === 'string') {
    candidate = { mindmaps: [source] }
  } else {
    return null
  }

  const rawBoards = Array.isArray(candidate.boards) ? candidate.boards : []
  const rawMindmaps = Array.isArray(candidate.mindmaps) ? candidate.mindmaps : []
  const boards: Board[] = []
  const boardIdMap = new Map<string, string>()
  const usedIds = new Set<string>()

  const settings = sanitizeSettings(candidate.settings)
  const language = settings.language

  for (const entry of rawBoards) {
    const board = sanitizeBoard(entry, language)
    if (!board) continue
    if (usedIds.has(board.id)) board.id = newId()
    usedIds.add(board.id)
    const rawId = isRecord(entry) ? optId(entry.id) : null
    if (rawId && !boardIdMap.has(rawId)) boardIdMap.set(rawId, board.id)
    boards.push(board)
  }

  const rawActiveId = optId(candidate.activeBoardId)
  const activeBoardId = rawActiveId
    ? boardIdMap.get(rawActiveId) ?? boards[0]?.id ?? null
    : boards[0]?.id ?? null

  const mindmaps: Mindmap[] = []
  const mindmapIdMap = new Map<string, string>()
  const usedMindmapIds = new Set<string>()
  if (Array.isArray(rawMindmaps)) {
    for (const entry of rawMindmaps) {
      const mindmap = sanitizeMindmap(entry, language)
      if (!mindmap) continue
      if (usedMindmapIds.has(mindmap.id)) mindmap.id = newId()
      usedMindmapIds.add(mindmap.id)
      const rawId = isRecord(entry) ? optId(entry.id) : null
      if (rawId && !mindmapIdMap.has(rawId)) mindmapIdMap.set(rawId, mindmap.id)
      mindmaps.push(mindmap)
    }
  }
  const rawActiveMindmapId = optId(candidate.activeMindmapId)
  const activeMindmapId = rawActiveMindmapId
    ? mindmapIdMap.get(rawActiveMindmapId) ?? mindmaps[0]?.id ?? null
    : mindmaps[0]?.id ?? null
  const mode: WorkspaceMode =
    candidate.mode === 'mindmap'
      ? 'mindmap'
      : candidate.mode === 'kanban'
        ? 'kanban'
        : boards.length === 0 && mindmaps.length > 0
          ? 'mindmap'
          : 'kanban'

  return {
    boards,
    activeBoardId,
    mindmaps,
    activeMindmapId,
    mode,
    settings
  }
}

/** Parses the text of an imported JSON file. Returns `null` when invalid. */
export function parseImportedState(text: string): PersistedState | null {
  try {
    return sanitizePersistedState(JSON.parse(text) as unknown)
  } catch {
    return null
  }
}
