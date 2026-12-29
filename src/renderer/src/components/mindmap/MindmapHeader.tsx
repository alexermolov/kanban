import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import {
  ArrowLeftRight,
  Check,
  CheckCheck,
  ChevronsDownUp,
  ChevronsUpDown,
  Code,
  Copy,
  FileCode,
  FileText,
  GitBranchPlus,
  Image,
  Link,
  MoreHorizontal,
  Palette,
  Pencil,
  Plus,
  Trash2
} from 'lucide-react'
import { MINDMAP_COLORS } from '@shared/constants'
import type { Mindmap, MindmapNode } from '@shared/types'
import { useI18n } from '@renderer/i18n'
import { cx } from '@renderer/lib/cx'
import { useAppStore } from '@renderer/store/store'
import { Button } from '@renderer/components/ui/Button'
import { IconButton } from '@renderer/components/ui/IconButton'
import { Menu } from '@renderer/components/ui/Menu'
import styles from './MindmapHeader.module.css'

interface MindmapHeaderProps {
  mindmap: Mindmap
  selectedNode: MindmapNode | null
  isRootSelected: boolean
  canFlipSide: boolean
  onAddChild: () => void
  onAddSibling: () => void
  onEditSelected: () => void
  onToggleDoneSelected: () => void
  onDeleteSelected: () => void
  onToggleCollapseSelected: () => void
  onSetColor: (color: string | null) => void
  onFlipSide: () => void
  onEditUrl: () => void
  onRequestDuplicate: () => void
  onRequestDelete: () => void
  onImport: (format: 'markdown' | 'opml') => void
  onExport: (format: 'svg' | 'png') => void
}

export function MindmapHeader({
  mindmap,
  selectedNode,
  isRootSelected,
  canFlipSide,
  onAddChild,
  onAddSibling,
  onEditSelected,
  onToggleDoneSelected,
  onDeleteSelected,
  onToggleCollapseSelected,
  onSetColor,
  onFlipSide,
  onEditUrl,
  onRequestDuplicate,
  onRequestDelete,
  onImport,
  onExport
}: MindmapHeaderProps) {
  const { t, tc } = useI18n()
  const renameMindmap = useAppStore((state) => state.renameMindmap)
  const setMindmapLayout = useAppStore((state) => state.setMindmapLayout)

  const [titleDraft, setTitleDraft] = useState(mindmap.title)
  const cancelledRef = useRef(false)

  useEffect(() => {
    setTitleDraft(mindmap.title)
  }, [mindmap.title])

  const commitTitle = () => {
    if (cancelledRef.current) {
      cancelledRef.current = false
      setTitleDraft(mindmap.title)
      return
    }
    const trimmed = titleDraft.trim()
    if (!trimmed) {
      setTitleDraft(mindmap.title)
      return
    }
    if (trimmed !== mindmap.title) renameMindmap(mindmap.id, trimmed)
  }

  const handleTitleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      event.currentTarget.blur()
    } else if (event.key === 'Escape') {
      cancelledRef.current = true
      setTitleDraft(mindmap.title)
      event.currentTarget.blur()
    }
  }

  const root = mindmap.nodes[mindmap.rootId]
  const nodeCount = Object.keys(mindmap.nodes).length
  const branchCount = root ? root.children.length : 0
  const hasChildren = selectedNode !== null && selectedNode.children.length > 0
  const editable = selectedNode !== null && !isRootSelected

  return (
    <header className={styles.header}>
      <div className={styles.top}>
        <div className={styles.heading}>
          <input
            className={styles.titleInput}
            value={titleDraft}
            onChange={(event) => setTitleDraft(event.target.value)}
            onBlur={commitTitle}
            onKeyDown={handleTitleKeyDown}
            placeholder={t('mindmap.titlePlaceholder')}
            aria-label={t('mindmap.titleLabel')}
            spellCheck={false}
          />
          <div className={styles.stats}>
            <span>{tc(nodeCount, 'node')}</span>
            <span aria-hidden>·</span>
            <span>{tc(branchCount, 'branch')}</span>
          </div>
        </div>
        <div className={styles.actions}>
          <Menu
            items={[
              {
                key: 'duplicate',
                label: t('mindmap.duplicate'),
                icon: <Copy size={15} />,
                onSelect: onRequestDuplicate
              },
              {
                key: 'import-markdown',
                label: t('mindmap.importMarkdown'),
                icon: <FileText size={15} />,
                separatorBefore: true,
                onSelect: () => onImport('markdown')
              },
              {
                key: 'import-opml',
                label: t('mindmap.importOpml'),
                icon: <FileCode size={15} />,
                onSelect: () => onImport('opml')
              },
              {
                key: 'export-svg',
                label: t('mindmap.exportSvg'),
                icon: <Code size={15} />,
                separatorBefore: true,
                onSelect: () => onExport('svg')
              },
              {
                key: 'export-png',
                label: t('mindmap.exportPng'),
                icon: <Image size={15} />,
                onSelect: () => onExport('png')
              },
              {
                key: 'delete',
                label: t('mindmap.delete'),
                icon: <Trash2 size={15} />,
                danger: true,
                separatorBefore: true,
                onSelect: onRequestDelete
              }
            ]}
            trigger={(props) => (
              <IconButton label={t('mindmap.actions')} {...props}>
                <MoreHorizontal size={18} />
              </IconButton>
            )}
          />
        </div>
      </div>

      <div className={styles.toolbar}>
        <Button variant="secondary" icon={<Plus size={15} />} onClick={onAddChild}>
          {t('mindmap.addChild')}
        </Button>
        <Button
          variant="secondary"
          icon={<GitBranchPlus size={15} />}
          disabled={!selectedNode || isRootSelected}
          onClick={onAddSibling}
        >
          {t('mindmap.addSibling')}
        </Button>

        <span className={styles.divider} />

        <IconButton label={t('mindmap.edit')} disabled={!selectedNode} onClick={onEditSelected}>
          <Pencil size={16} />
        </IconButton>
        <IconButton
          label={
            selectedNode?.done ? t('mindmap.undoneBranch') : t('mindmap.doneBranch')
          }
          disabled={!selectedNode}
          onClick={onToggleDoneSelected}
        >
          <CheckCheck size={16} />
        </IconButton>
        <IconButton
          label={
            selectedNode?.collapsed ? t('mindmap.expandBranchSpace') : t('mindmap.collapseBranchSpace')
          }
          disabled={!hasChildren}
          onClick={onToggleCollapseSelected}
        >
          {selectedNode?.collapsed ? <ChevronsUpDown size={16} /> : <ChevronsDownUp size={16} />}
        </IconButton>
        {canFlipSide && (
          <IconButton label={t('mindmap.flipSide')} onClick={onFlipSide}>
            <ArrowLeftRight size={16} />
          </IconButton>
        )}
        <IconButton
          label={t('mindmap.deleteNode')}
          danger
          disabled={!editable}
          onClick={onDeleteSelected}
        >
          <Trash2 size={16} />
        </IconButton>
        <IconButton
          label={selectedNode?.url ? t('mindmap.editLink') : t('mindmap.setLink')}
          disabled={!selectedNode}
          onClick={onEditUrl}
        >
          <Link size={16} />
        </IconButton>

        {editable && selectedNode && (
          <>
            <span className={styles.divider} />
            <div className={styles.colors} role="group" aria-label={t('mindmap.branchColorGroup')}>
              <Palette size={15} className={styles.colorsIcon} aria-hidden />
              <button
                type="button"
                className={cx(styles.autoColor, selectedNode.color === null && styles.autoColorActive)}
                aria-pressed={selectedNode.color === null}
                title={t('mindmap.defaultColor')}
                onClick={() => onSetColor(null)}
              >
                {selectedNode.color === null && <Check size={12} />}
                {t('mindmap.autoColor')}
              </button>
              {MINDMAP_COLORS.map((color) => {
                const active = selectedNode.color?.toLowerCase() === color.toLowerCase()
                return (
                  <button
                    key={color}
                    type="button"
                    className={styles.swatch}
                    style={{ background: color }}
                    aria-label={t('labels.colorAria', { color })}
                    aria-pressed={active}
                    title={color}
                    onClick={() => onSetColor(color)}
                  >
                    {active && <Check size={12} strokeWidth={3} />}
                  </button>
                )
              })}
            </div>
          </>
        )}

        <div className={styles.spacer} />

        <div className={styles.layoutGroup} role="group" aria-label={t('mindmap.layoutGroup')}>
          <button
            type="button"
            className={cx(
              styles.layoutButton,
              mindmap.layout === 'balanced' && styles.layoutButtonActive
            )}
            aria-pressed={mindmap.layout === 'balanced'}
            onClick={() => setMindmapLayout(mindmap.id, 'balanced')}
          >
            {t('mindmap.layoutBalanced')}
          </button>
          <button
            type="button"
            className={cx(styles.layoutButton, mindmap.layout === 'right' && styles.layoutButtonActive)}
            aria-pressed={mindmap.layout === 'right'}
            onClick={() => setMindmapLayout(mindmap.id, 'right')}
          >
            {t('mindmap.layoutRight')}
          </button>
        </div>
      </div>
    </header>
  )
}
