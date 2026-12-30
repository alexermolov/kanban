import { translate, type TranslationKey } from './i18n'
import { dateKeyFromToday, newId } from './utils'
import type {
  Board,
  Card,
  Column,
  Filters,
  Label,
  Language,
  Mindmap,
  MindmapNode,
  MindmapSide,
  PersistedState,
  Priority,
  Settings
} from './types'

export const DEFAULT_SETTINGS: Settings = {
  language: 'ru',
  theme: 'system',
  accent: '#6366f1',
  density: 'comfortable',
  background: 'default',
  confirmDelete: true,
  dueNotifications: true,
  archiveRetentionDays: 30
}

export function createEmptyFilters(): Filters {
  return { search: '', labelIds: [], priorities: [], due: 'any', checklist: 'any' }
}

export function defaultLabels(language: Language): Label[] {
  return [
    { id: newId(), name: translate(language, 'default.labelDesign'), color: '#ec4899' },
    { id: newId(), name: translate(language, 'default.labelDevelopment'), color: '#6366f1' },
    { id: newId(), name: translate(language, 'default.labelTesting'), color: '#14b8a6' },
    { id: newId(), name: translate(language, 'default.labelDocumentation'), color: '#64748b' }
  ]
}

export function defaultColumnTitles(language: Language): string[] {
  return [
    translate(language, 'default.columnTodo'),
    translate(language, 'default.columnInProgress'),
    translate(language, 'default.columnDone')
  ]
}

export function createEmptyColumn(title: string, wipLimit: number | null = null): Column {
  return { id: newId(), title, cardIds: [], wipLimit, color: null, sortBy: null }
}

export function createEmptyBoard(title: string, language: Language): Board {
  const now = new Date().toISOString()
  return {
    id: newId(),
    title,
    description: '',
    columns: defaultColumnTitles(language).map((columnTitle) => createEmptyColumn(columnTitle)),
    cards: {},
    labels: defaultLabels(language),
    createdAt: now,
    updatedAt: now
  }
}

export function createMindmapNode(text: string, side: MindmapSide = 'right'): MindmapNode {
  const now = new Date().toISOString()
  return {
    id: newId(),
    text,
    color: null,
    side,
    collapsed: false,
    done: false,
    url: null,
    children: [],
    createdAt: now,
    updatedAt: now
  }
}

export function createEmptyMindmap(title: string, language: Language): Mindmap {
  const now = new Date().toISOString()
  const root = createMindmapNode(translate(language, 'default.centralTopic'))
  const branches: [text: string, side: MindmapSide][] = [
    [translate(language, 'default.idea1'), 'right'],
    [translate(language, 'default.idea2'), 'right'],
    [translate(language, 'default.idea3'), 'left']
  ]
  const nodes: Record<string, MindmapNode> = { [root.id]: root }
  for (const [text, side] of branches) {
    const node = createMindmapNode(text, side)
    nodes[node.id] = node
    root.children.push(node.id)
  }
  return {
    id: newId(),
    title,
    layout: 'balanced',
    rootId: root.id,
    nodes,
    createdAt: now,
    updatedAt: now
  }
}

function buildDemoMindmap(language: Language): Mindmap {
  const now = new Date().toISOString()
  const tr = (key: TranslationKey): string => translate(language, key)
  const root = createMindmapNode(tr('demo.productLaunch'))
  const nodes: Record<string, MindmapNode> = { [root.id]: root }

  const branches: {
    text: string
    side: MindmapSide
    children: [text: string, detail?: string][]
  }[] = [
    {
      text: tr('demo.research'),
      side: 'right',
      children: [
        [tr('demo.competitors')],
        [tr('demo.userInterviews')],
        [tr('demo.marketAnalysis')]
      ]
    },
    {
      text: tr('default.labelDesign'),
      side: 'right',
      children: [
        [tr('demo.prototype')],
        [tr('demo.designSystem')],
        [tr('demo.landing'), tr('demo.landingCopy')]
      ]
    },
    {
      text: tr('default.labelDevelopment'),
      side: 'left',
      children: [
        [tr('demo.auth')],
        ['API'],
        ['CI/CD'],
        [tr('demo.mobileVersion')]
      ]
    },
    {
      text: tr('demo.marketing'),
      side: 'left',
      children: [
        [tr('demo.promotionChannels')],
        [tr('demo.budget')],
        [tr('demo.contentPlan')]
      ]
    }
  ]

  for (const branch of branches) {
    const branchNode = createMindmapNode(branch.text, branch.side)
    nodes[branchNode.id] = branchNode
    root.children.push(branchNode.id)
    for (const [childText, detail] of branch.children) {
      const childNode = createMindmapNode(childText, branch.side)
      nodes[childNode.id] = childNode
      branchNode.children.push(childNode.id)
      if (detail) {
        const detailNode = createMindmapNode(detail, branch.side)
        nodes[detailNode.id] = detailNode
        childNode.children.push(detailNode.id)
      }
    }
  }

  return {
    id: newId(),
    title: tr('demo.productLaunch'),
    layout: 'balanced',
    rootId: root.id,
    nodes,
    createdAt: now,
    updatedAt: now
  }
}

interface DemoCardInput {
  titleKey: TranslationKey
  descriptionKey?: TranslationKey
  labels?: Label[]
  priority?: Priority
  color?: string | null
  dueInDays?: number | null
  checklist?: [key: TranslationKey, done: boolean][]
  createdDaysAgo?: number
}

function buildDemoState(language: Language): PersistedState {
  const now = Date.now()
  const tr = (key: TranslationKey): string => translate(language, key)
  const design: Label = { id: newId(), name: tr('default.labelDesign'), color: '#ec4899' }
  const dev: Label = { id: newId(), name: tr('default.labelDevelopment'), color: '#6366f1' }
  const qa: Label = { id: newId(), name: tr('default.labelTesting'), color: '#14b8a6' }
  const docs: Label = { id: newId(), name: tr('default.labelDocumentation'), color: '#64748b' }
  const bug: Label = { id: newId(), name: tr('default.labelBug'), color: '#ef4444' }

  const cards: Record<string, Card> = {}

  const makeCard = (input: DemoCardInput): Card => {
    const id = newId()
    const createdAt = new Date(now - (input.createdDaysAgo ?? 5) * 86_400_000).toISOString()
    cards[id] = {
      id,
      title: tr(input.titleKey),
      description: input.descriptionKey ? tr(input.descriptionKey) : '',
      labelIds: (input.labels ?? []).map((label) => label.id),
      dueDate: input.dueInDays == null ? null : dateKeyFromToday(input.dueInDays),
      dueTime: null,
      reminderMinutes: null,
      priority: input.priority ?? 'none',
      color: input.color ?? null,
      checklist: (input.checklist ?? []).map(([key, done]) => ({
        id: newId(),
        text: tr(key),
        done
      })),
      comments: [],
      relatedCardIds: [],
      archived: false,
      archivedAt: null,
      createdAt,
      updatedAt: createdAt
    }
    return cards[id]!
  }

  // Backlog
  const c1 = makeCard({
    titleKey: 'demo.card1.title',
    descriptionKey: 'demo.card1.description',
    labels: [design],
    priority: 'low',
    dueInDays: 6,
    checklist: [
      ['demo.card1.check1', true],
      ['demo.card1.check2', false],
      ['demo.card1.check3', false]
    ],
    createdDaysAgo: 12
  })
  const c2 = makeCard({
    titleKey: 'demo.card2.title',
    descriptionKey: 'demo.card2.description',
    labels: [design, dev],
    priority: 'medium',
    dueInDays: 3,
    checklist: [
      ['demo.card2.check1', true],
      ['demo.card2.check2', false],
      ['demo.card2.check3', false]
    ],
    createdDaysAgo: 9
  })
  const c3 = makeCard({
    titleKey: 'demo.card3.title',
    descriptionKey: 'demo.card3.description',
    labels: [dev],
    priority: 'high',
    dueInDays: 8,
    checklist: [
      ['demo.card3.check1', false],
      ['demo.card3.check2', false],
      ['demo.card3.check3', false]
    ],
    createdDaysAgo: 7
  })
  const c4 = makeCard({
    titleKey: 'demo.card4.title',
    descriptionKey: 'demo.card4.description',
    labels: [docs],
    dueInDays: null,
    createdDaysAgo: 5
  })

  // In progress
  const c5 = makeCard({
    titleKey: 'demo.card5.title',
    descriptionKey: 'demo.card5.description',
    labels: [design, dev],
    priority: 'high',
    dueInDays: -2,
    checklist: [
      ['demo.card5.check1', true],
      ['demo.card5.check2', true],
      ['demo.card5.check3', false],
      ['demo.card5.check4', false]
    ],
    createdDaysAgo: 14
  })
  const c6 = makeCard({
    titleKey: 'demo.card6.title',
    descriptionKey: 'demo.card6.description',
    labels: [dev],
    priority: 'urgent',
    dueInDays: 1,
    checklist: [
      ['demo.card6.check1', true],
      ['demo.card6.check2', true],
      ['demo.card6.check3', false],
      ['demo.card6.check4', false]
    ],
    createdDaysAgo: 10
  })

  // Review
  const c7 = makeCard({
    titleKey: 'demo.card7.title',
    descriptionKey: 'demo.card7.description',
    labels: [qa, bug],
    priority: 'medium',
    dueInDays: 0,
    checklist: [
      ['demo.card7.check1', false],
      ['demo.card7.check2', false]
    ],
    createdDaysAgo: 4
  })

  // Done
  const c8 = makeCard({
    titleKey: 'demo.card8.title',
    descriptionKey: 'demo.card8.description',
    labels: [dev],
    priority: 'medium',
    dueInDays: -4,
    checklist: [
      ['demo.card8.check1', true],
      ['demo.card8.check2', true],
      ['demo.card8.check3', true]
    ],
    createdDaysAgo: 18
  })
  const c9 = makeCard({
    titleKey: 'demo.card9.title',
    descriptionKey: 'demo.card9.description',
    labels: [design],
    priority: 'low',
    dueInDays: -6,
    createdDaysAgo: 21
  })

  const nowIso = new Date(now).toISOString()
  const board: Board = {
    id: newId(),
    title: tr('demo.productLaunch'),
    description: tr('demo.boardDescription'),
    labels: [design, dev, qa, docs, bug],
    columns: [
      { id: newId(), title: tr('demo.columnBacklog'), cardIds: [c1.id, c2.id, c3.id, c4.id], wipLimit: null, color: null, sortBy: null },
      { id: newId(), title: tr('default.columnInProgress'), cardIds: [c5.id, c6.id], wipLimit: 3, color: null, sortBy: null },
      { id: newId(), title: tr('demo.columnReview'), cardIds: [c7.id], wipLimit: null, color: null, sortBy: null },
      { id: newId(), title: tr('default.columnDone'), cardIds: [c8.id, c9.id], wipLimit: null, color: null, sortBy: null }
    ],
    cards,
    createdAt: nowIso,
    updatedAt: nowIso
  }

  const mindmap = buildDemoMindmap(language)

  return {
    boards: [board],
    activeBoardId: board.id,
    mindmaps: [mindmap],
    activeMindmapId: mindmap.id,
    mode: 'kanban',
    settings: { ...DEFAULT_SETTINGS, language }
  }
}

export function createDemoState(language: Language): PersistedState {
  return buildDemoState(language)
}
