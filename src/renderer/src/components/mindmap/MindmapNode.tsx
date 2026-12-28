import {
  useEffect,
  useRef,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent
} from 'react'
import { Check, ExternalLink, Minus } from 'lucide-react'
import type { MindmapNode as MindmapNodeModel } from '@shared/types'
import { useI18n } from '@renderer/i18n'
import { cx } from '@renderer/lib/cx'
import { nodeSpecForDepth, nodeTextLines, type PositionedNode } from '@renderer/lib/mindmap-layout'
import styles from './MindmapNode.module.css'

interface MindmapNodeProps {
  node: MindmapNodeModel
  positioned: PositionedNode
  isRoot: boolean
  isSelected: boolean
  isEditing: boolean
  isDragSource: boolean
  isDropTarget: boolean
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>, nodeId: string) => void
  onDoubleClick: (nodeId: string) => void
  onToggleCollapse: (nodeId: string) => void
  onToggleDone: (nodeId: string) => void
  onTextChange: (nodeId: string, text: string) => void
  onFinishEdit: (commit: boolean) => void
}

export function MindmapNode({
  node,
  positioned,
  isRoot,
  isSelected,
  isEditing,
  isDragSource,
  isDropTarget,
  onPointerDown,
  onDoubleClick,
  onToggleCollapse,
  onToggleDone,
  onTextChange,
  onFinishEdit
}: MindmapNodeProps) {
  const { t } = useI18n()
  const editorRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (!isEditing) return
    const textarea = editorRef.current
    if (!textarea) return
    textarea.focus()
    textarea.select()
  }, [isEditing])

  // The inline metrics must stay in sync with the measurement in
  // `mindmap-layout.ts`, otherwise text wrapping and node bounds would drift.
  const spec = nodeSpecForDepth(positioned.depth)
  const style = {
    left: positioned.x,
    top: positioned.y,
    width: positioned.width,
    height: positioned.height,
    '--node-color': positioned.color,
    fontSize: spec.fontSize,
    fontWeight: spec.fontWeight,
    lineHeight: `${spec.lineHeight}px`,
    padding: `${spec.paddingY}px ${spec.paddingX}px`
  } as CSSProperties

  const depthClass = isRoot ? styles.root : positioned.depth === 1 ? styles.branch : styles.leaf
  const className = cx(
    styles.node,
    depthClass,
    isSelected && styles.selected,
    isEditing && styles.editing,
    isDragSource && styles.dragSource,
    isDropTarget && styles.dropTarget,
    node.done && styles.done
  )

  // Render the lines the layout already computed so the DOM never re-wraps
  // text on its own (CSS wrapping would split words mid-way). `nodeTextLines`
  // is cached at module level and cleared when web fonts finish loading.
  const lines = nodeTextLines(node.text, positioned.depth)

  const handleEditorKeyDown = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      event.stopPropagation()
      onFinishEdit(true)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      onFinishEdit(false)
    } else if (event.key === 'Tab') {
      event.preventDefault()
      event.stopPropagation()
      onFinishEdit(true)
    }
  }

  return (
    <div
      className={className}
      style={style}
      data-node-id={node.id}
      role="treeitem"
      aria-selected={isSelected}
      onPointerDown={(event) => onPointerDown(event, node.id)}
      onDoubleClick={(event) => {
        const target = event.target as Element | null
        if (target && target.closest('textarea, button')) return
        event.stopPropagation()
        onDoubleClick(node.id)
      }}
    >
      {isEditing ? (
        <textarea
          ref={editorRef}
          className={styles.editor}
          value={node.text}
          aria-label={t('mindmap.nodeText')}
          spellCheck={false}
          onChange={(event) => onTextChange(node.id, event.target.value)}
          onKeyDown={handleEditorKeyDown}
          onBlur={() => onFinishEdit(true)}
        />
      ) : (
        <span className={styles.text}>
          {lines.map((line, index) => (
            // `white-space: pre` keeps lines exactly as wrapped; an empty line
            // still needs a glyph so the row keeps its height.
            <span key={index} className={styles.line}>
              {line === '' ? '\u00a0' : line}
            </span>
          ))}
        </span>
      )}

      {positioned.hasChildren && !isEditing && (
        <button
          type="button"
          className={cx(
            styles.toggle,
            positioned.side === 'left' ? styles.toggleLeft : styles.toggleRight,
            node.collapsed && styles.toggleCollapsed
          )}
          aria-label={
            node.collapsed
              ? t('mindmap.expandBranchCount', { count: positioned.hiddenDescendants })
              : t('mindmap.collapseBranch')
          }
          title={node.collapsed ? t('mindmap.expand') : t('mindmap.collapse')}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation()
            onToggleCollapse(node.id)
          }}
        >
          {node.collapsed ? positioned.hiddenDescendants : <Minus size={13} />}
        </button>
      )}

      {!isEditing && (
        <button
          type="button"
          className={cx(styles.doneToggle, node.done && styles.doneToggleActive)}
          aria-label={node.done ? t('mindmap.undoneBranch') : t('mindmap.doneBranch')}
          title={node.done ? t('mindmap.undoneBranch') : t('mindmap.doneBranch')}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation()
            onToggleDone(node.id)
          }}
        >
          <Check size={13} strokeWidth={3} />
        </button>
      )}

      {!isEditing && node.url && (
        <button
          type="button"
          className={styles.linkButton}
          aria-label={t('mindmap.openLink')}
          title={node.url}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation()
            window.open(node.url ?? '', '_blank', 'noopener,noreferrer')
          }}
        >
          <ExternalLink size={13} />
        </button>
      )}
    </div>
  )
}
