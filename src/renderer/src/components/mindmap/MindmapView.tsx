import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Network, Plus } from 'lucide-react'
import { BOARD_BACKGROUNDS } from '@shared/constants'
import {
  countDescendants,
  findParentId,
  findRootBranchId,
  isDescendantOf
} from '@shared/mindmap-tree'
import {
  buildMindmapFromOutline,
  extractOpmlTitle,
  parseMarkdownOutline,
  parseOpmlOutline
} from '@shared/mindmap-import'
import type { MindmapSide } from '@shared/types'
import { NEW_NODE_EVENT } from '@renderer/hooks/useHotkeys'
import { useResolvedTheme } from '@renderer/hooks/useResolvedTheme'
import { useI18n } from '@renderer/i18n'
import { buildMindmapSvg, svgToPngDataUrl } from '@renderer/lib/mindmap-export'
import { useAppStore } from '@renderer/store/store'
import { Button } from '@renderer/components/ui/Button'
import { ConfirmDialog } from '@renderer/components/ui/ConfirmDialog'
import { Modal } from '@renderer/components/ui/Modal'
import { MindmapCanvas, type MindmapDropPlacement } from './MindmapCanvas'
import { MindmapHeader } from './MindmapHeader'
import styles from './MindmapView.module.css'

interface ConfirmState {
  title: string
  message: string
  confirmLabel: string
  onConfirm: () => void
}

interface EditSession {
  nodeId: string
  originalText: string
  isNew: boolean
  parentId: string | null
}

export function MindmapView() {
  const { t, tc, language } = useI18n()
  const mindmap = useAppStore(
    (state) => state.mindmaps.find((item) => item.id === state.activeMindmapId) ?? null
  )
  const mindmapsCount = useAppStore((state) => state.mindmaps.length)
  const background = useAppStore((state) => state.settings.background)
  const confirmDelete = useAppStore((state) => state.settings.confirmDelete)
  const createMindmap = useAppStore((state) => state.createMindmap)
  const pendingFocusNode = useAppStore((state) => state.pendingFocusNode)

  const resolvedTheme = useResolvedTheme()

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null)
  const [focusNodeId, setFocusNodeId] = useState<string | null>(null)
  const [focusNonce, setFocusNonce] = useState(0)
  const [confirm, setConfirm] = useState<ConfirmState | null>(null)
  const [linkPrompt, setLinkPrompt] = useState<{ nodeId: string; value: string } | null>(null)
  const editSessionRef = useRef<EditSession | null>(null)
  const addSiblingRef = useRef<(() => void) | null>(null)

  const mindmapId = mindmap?.id ?? null
  const rootId = mindmap?.rootId ?? null

  // Switching maps must never keep another map's selection, inline editor or dialog.
  useEffect(() => {
    if (editSessionRef.current) {
      editSessionRef.current = null
      useAppStore.getState().cancelTransaction()
    }
    setEditingNodeId(null)
    setConfirm(null)
    setSelectedNodeId(rootId)
    setFocusNodeId(null)
  }, [mindmapId, rootId])

  // Focus a node requested by search/navigation: reveal it (expanding collapsed
  // ancestors) and ask the canvas to center the viewport on it.
  useEffect(() => {
    if (!mindmapId || !pendingFocusNode) return
    if (pendingFocusNode.mindmapId !== mindmapId) return
    const store = useAppStore.getState()
    const map = store.mindmaps.find((item) => item.id === mindmapId)
    if (!map || !map.nodes[pendingFocusNode.nodeId]) {
      store.clearPendingFocusNode()
      return
    }
    const ancestors: string[] = []
    let currentId = pendingFocusNode.nodeId
    while (currentId !== map.rootId) {
      const parentId = findParentId(map.nodes, currentId)
      if (!parentId) break
      ancestors.push(parentId)
      currentId = parentId
    }
    const collapsed = ancestors.filter((id) => map.nodes[id]?.collapsed)
    if (collapsed.length > 0) {
      store.beginTransaction()
      for (const id of collapsed) {
        store.updateMindmapNode(map.id, id, { collapsed: false })
      }
      store.commitTransaction()
    }
    if (editSessionRef.current) {
      editSessionRef.current = null
      store.cancelTransaction()
      setEditingNodeId(null)
    }
    setSelectedNodeId(pendingFocusNode.nodeId)
    setFocusNodeId(pendingFocusNode.nodeId)
    setFocusNonce((value) => value + 1)
    store.clearPendingFocusNode()
  }, [mindmapId, pendingFocusNode])

  // Keep the selection valid when undo/redo removes the selected node.
  useEffect(() => {
    if (!mindmap || selectedNodeId === null) return
    if (!mindmap.nodes[selectedNodeId]) setSelectedNodeId(mindmap.rootId)
  }, [mindmap, selectedNodeId])

  // Never leave an open edit transaction behind when the view unmounts.
  useEffect(() => {
    return () => {
      if (editSessionRef.current) {
        editSessionRef.current = null
        useAppStore.getState().cancelTransaction()
      }
    }
  }, [])

  const selectedNode = mindmap && selectedNodeId ? (mindmap.nodes[selectedNodeId] ?? null) : null
  const isRootSelected = mindmap !== null && selectedNodeId === mindmap.rootId

  // --- Inline editing -------------------------------------------------------

  const finishEditing = (commit: boolean) => {
    const session = editSessionRef.current
    if (!session) {
      setEditingNodeId(null)
      return
    }
    editSessionRef.current = null
    setEditingNodeId(null)

    const store = useAppStore.getState()
    if (!commit) {
      store.cancelTransaction()
      setSelectedNodeId(session.isNew ? session.parentId : session.nodeId)
      return
    }

    const activeMap = store.mindmaps.find((item) => item.id === store.activeMindmapId)
    const node = activeMap?.nodes[session.nodeId]
    if (activeMap && node) {
      const text = node.text.trim()
      if (!text) {
        store.updateMindmapNode(activeMap.id, session.nodeId, {
          text: session.isNew
            ? t('default.branch')
            : session.originalText || t('default.branch')
        })
      } else if (text !== node.text) {
        store.updateMindmapNode(activeMap.id, session.nodeId, { text })
      }
    }
    store.commitTransaction()
  }

  const startEditing = (nodeId: string) => {
    const map = mindmap
    if (!map) return
    const node = map.nodes[nodeId]
    if (!node) return
    if (editSessionRef.current?.nodeId === nodeId) return
    if (editSessionRef.current) finishEditing(true)

    const store = useAppStore.getState()
    store.beginTransaction()
    editSessionRef.current = {
      nodeId,
      originalText: node.text,
      isNew: false,
      parentId: findParentId(map.nodes, nodeId)
    }
    setSelectedNodeId(nodeId)
    setEditingNodeId(nodeId)
  }

  const beginNewNodeSession = (
    nodeId: string,
    parentId: string,
    originalText: string
  ) => {
    editSessionRef.current = { nodeId, originalText, isNew: true, parentId }
    setSelectedNodeId(nodeId)
    setEditingNodeId(nodeId)
  }

  const addChild = () => {
    const map = mindmap
    if (!map) return
    if (editSessionRef.current) finishEditing(true)

    const parentId =
      selectedNodeId && map.nodes[selectedNodeId] ? selectedNodeId : map.rootId
    const parent = map.nodes[parentId]
    if (!parent) return

    const side: MindmapSide | undefined =
      parentId === map.rootId && map.layout === 'balanced' ? 'right' : undefined

    const store = useAppStore.getState()
    store.beginTransaction()
    const nodeId = store.addMindmapNode(map.id, parentId, {
      text: t('default.newBranch'),
      side
    })
    if (!nodeId) {
      store.cancelTransaction()
      return
    }
    beginNewNodeSession(nodeId, parentId, t('default.newBranch'))
  }

  const addSibling = () => {
    const map = mindmap
    const selected = selectedNodeId ? map?.nodes[selectedNodeId] : undefined
    if (!map || !selected || selected.id === map.rootId) {
      addChild()
      return
    }
    if (editSessionRef.current) finishEditing(true)

    const parentId = findParentId(map.nodes, selected.id)
    const parent = parentId ? map.nodes[parentId] : undefined
    if (!parentId || !parent) {
      addChild()
      return
    }

    const side: MindmapSide | undefined = parentId === map.rootId ? selected.side : undefined

    const store = useAppStore.getState()
    store.beginTransaction()
    const nodeId = store.addMindmapNode(map.id, parentId, {
      text: t('default.newBranch'),
      afterNodeId: selected.id,
      side
    })
    if (!nodeId) {
      store.cancelTransaction()
      return
    }
    beginNewNodeSession(nodeId, parentId, t('default.newBranch'))
  }

  addSiblingRef.current = addSibling

  const handleSelectNode = (nodeId: string | null) => {
    if (editSessionRef.current) finishEditing(true)
    setSelectedNodeId(nodeId)
  }

  const handleTextChange = (nodeId: string, text: string) => {
    if (!mindmap) return
    useAppStore.getState().updateMindmapNode(mindmap.id, nodeId, { text })
  }

  const openLinkPrompt = () => {
    if (!selectedNode) return
    setLinkPrompt({ nodeId: selectedNode.id, value: selectedNode.url ?? '' })
  }

  const closeLinkPrompt = () => setLinkPrompt(null)

  const commitLinkPrompt = () => {
    const map = mindmap
    const prompt = linkPrompt
    if (!map || !prompt) return
    const trimmed = prompt.value.trim()
    const normalized =
      trimmed && !/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? `https://${trimmed}` : trimmed
    useAppStore.getState().updateMindmapNode(map.id, prompt.nodeId, {
      url: normalized || null
    })
    setLinkPrompt(null)
  }

  // --- Structure actions ----------------------------------------------------

  const deleteNode = (nodeId: string) => {
    const map = mindmap
    if (!map || nodeId === map.rootId) return
    if (editSessionRef.current) finishEditing(true)
    const parentId = findParentId(map.nodes, nodeId)
    useAppStore.getState().deleteMindmapNode(map.id, nodeId)
    if (parentId) setSelectedNodeId(parentId)
  }

  const requestDeleteNode = () => {
    const map = mindmap
    if (!map || !selectedNode || selectedNode.id === map.rootId) return
    const nestedCount = countDescendants(map.nodes, selectedNode.id)
    const run = () => deleteNode(selectedNode.id)
    if (!confirmDelete || nestedCount === 0) {
      run()
      return
    }
    setConfirm({
      title: t('confirm.deleteBranch.title'),
      message: t('confirm.deleteBranch.message', {
        title: selectedNode.text,
        nodes: tc(nestedCount, 'node')
      }),
      confirmLabel: t('common.delete'),
      onConfirm: () => {
        setConfirm(null)
        run()
      }
    })
  }

  const toggleCollapse = (nodeId: string) => {
    const map = mindmap
    if (!map) return
    const node = map.nodes[nodeId]
    if (!node || node.children.length === 0) return
    const nextCollapsed = !node.collapsed

    if (
      nextCollapsed &&
      editSessionRef.current &&
      isDescendantOf(map.nodes, editSessionRef.current.nodeId, nodeId)
    ) {
      finishEditing(true)
    }

    useAppStore.getState().updateMindmapNode(map.id, nodeId, { collapsed: nextCollapsed })

    if (nextCollapsed && selectedNodeId && selectedNodeId !== nodeId) {
      if (isDescendantOf(map.nodes, selectedNodeId, nodeId)) setSelectedNodeId(nodeId)
    }
  }

  const toggleDone = (nodeId: string) => {
    const map = mindmap
    if (!map) return
    const node = map.nodes[nodeId]
    if (!node) return
    if (editSessionRef.current) finishEditing(true)
    useAppStore.getState().setMindmapNodeDone(map.id, nodeId, !node.done)
  }

  const moveNode = (nodeId: string, placement: MindmapDropPlacement) => {
    const map = mindmap
    if (!map) return
    if (editSessionRef.current) finishEditing(true)
    useAppStore
      .getState()
      .moveMindmapNode(
        map.id,
        nodeId,
        placement.parentId,
        placement.index,
        placement.side ? { side: placement.side } : undefined
      )
    setSelectedNodeId(nodeId)
  }

  const handleSetColor = (color: string | null) => {
    const map = mindmap
    if (!map || !selectedNode || selectedNode.id === map.rootId) return
    useAppStore.getState().updateMindmapNode(map.id, selectedNode.id, { color })
  }

  const handleFlipSide = () => {
    const map = mindmap
    if (!map || !selectedNode) return
    if (findParentId(map.nodes, selectedNode.id) !== map.rootId) return
    const nextSide: MindmapSide = selectedNode.side === 'left' ? 'right' : 'left'
    useAppStore.getState().setMindmapNodeSide(map.id, selectedNode.id, nextSide)
  }

  const requestDuplicateMindmap = () => {
    if (!mindmap) return
    useAppStore.getState().duplicateMindmap(mindmap.id)
  }

  const requestDeleteMindmap = () => {
    const map = mindmap
    if (!map) return
    const run = () => {
      setConfirm(null)
      useAppStore.getState().deleteMindmap(map.id)
    }
    if (!confirmDelete) {
      run()
      return
    }
    setConfirm({
      title: t('confirm.deleteMindmap.title'),
      message: t('confirm.deleteMindmap.message', { title: map.title }),
      confirmLabel: t('common.delete'),
      onConfirm: run
    })
  }

  const exportMindmap = async (format: 'svg' | 'png') => {
    const state = useAppStore.getState()
    const map = state.mindmaps.find((item) => item.id === state.activeMindmapId)
    if (!map) return
    try {
      const { svg, width, height } = buildMindmapSvg(map, {
        theme: resolvedTheme,
        accent: state.settings.accent
      })
      const baseName = map.title.trim() || 'mindmap'
      if (format === 'svg') {
        await window.api.saveFile({
          suggestedName: `${baseName}.svg`,
          extension: 'svg',
          encoding: 'text',
          data: svg
        })
      } else {
        const dataUrl = await svgToPngDataUrl(svg, width, height)
        const comma = dataUrl.indexOf(',')
        await window.api.saveFile({
          suggestedName: `${baseName}.png`,
          extension: 'png',
          encoding: 'base64',
          data: comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl
        })
      }
    } catch (error) {
      console.error('[mindmap] export failed', error)
      window.alert(t('mindmap.exportFailed'))
    }
  }

  const importMindmap = async (format: 'markdown' | 'opml') => {
    const extensions = format === 'markdown' ? ['md', 'markdown'] : ['opml', 'xml']
    try {
      const result = await window.api.openTextFile(extensions)
      if (result.canceled) return
      if (!result.ok || typeof result.data !== 'string') {
        window.alert(result.error ?? t('mindmap.importFailed'))
        return
      }
      const text = result.data
      const outline = format === 'markdown' ? parseMarkdownOutline(text) : parseOpmlOutline(text)
      if (outline.length === 0) {
        window.alert(t('mindmap.importEmpty'))
        return
      }
      const fileName = result.path ? (result.path.split(/[\\/]/).pop() ?? '') : ''
      const baseName = fileName.replace(/\.[^.]+$/, '').trim()
      const title =
        format === 'opml' ? (extractOpmlTitle(text) ?? (baseName || null)) : baseName || null
      const map = buildMindmapFromOutline(outline, { title, language })
      if (!map) {
        window.alert(t('mindmap.importEmpty'))
        return
      }
      useAppStore.getState().importMindmap(map)
    } catch (error) {
      console.error('[mindmap] import failed', error)
      window.alert(t('mindmap.importFailed'))
    }
  }

  // --- Keyboard navigation --------------------------------------------------

  useEffect(() => {
    if (!mindmap) return

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : null
      if (target) {
        if (target.closest('input, textarea, select, [contenteditable="true"]')) return
        if (
          (event.key === ' ' || event.key === 'Enter') &&
          target.closest('button, a, [role="button"]')
        ) {
          return
        }
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (document.querySelector('[data-modal-root]')) return

      const store = useAppStore.getState()
      const currentMap = store.mindmaps.find((item) => item.id === store.activeMindmapId)
      if (!currentMap) return
      const selectedId = selectedNodeId
      const selected = selectedId ? currentMap.nodes[selectedId] : undefined
      const root = currentMap.nodes[currentMap.rootId]

      const navigateSibling = (direction: -1 | 1) => {
        if (!selected || selected.id === currentMap.rootId) return
        const parentId = findParentId(currentMap.nodes, selected.id)
        const parent = parentId ? currentMap.nodes[parentId] : undefined
        if (!parentId || !parent) return
        let siblings = parent.children.filter((id) => currentMap.nodes[id] !== undefined)
        if (parentId === currentMap.rootId && currentMap.layout === 'balanced') {
          siblings = siblings.filter((id) => currentMap.nodes[id]?.side === selected.side)
        }
        const nextId = siblings[siblings.indexOf(selected.id) + direction]
        if (nextId) setSelectedNodeId(nextId)
      }

      const navigateLevel = (arrow: 'left' | 'right') => {
        if (!selected || !root) return
        if (selected.id === currentMap.rootId) {
          const side: MindmapSide =
            currentMap.layout === 'right' ? 'right' : arrow === 'right' ? 'right' : 'left'
          const childId =
            currentMap.layout === 'right'
              ? root.children[0]
              : root.children.find((id) => currentMap.nodes[id]?.side === side)
          if (childId) setSelectedNodeId(childId)
          return
        }
        const branchId = findRootBranchId(currentMap.nodes, currentMap.rootId, selected.id)
        const branchSide: MindmapSide =
          currentMap.layout === 'right'
            ? 'right'
            : branchId
              ? (currentMap.nodes[branchId]?.side ?? 'right')
              : 'right'
        const deeper = (arrow === 'right') === (branchSide === 'right')
        if (deeper) {
          if (!selected.collapsed) {
            const childId = selected.children.find((id) => currentMap.nodes[id] !== undefined)
            if (childId) setSelectedNodeId(childId)
          }
        } else {
          const parentId = findParentId(currentMap.nodes, selected.id)
          if (parentId) setSelectedNodeId(parentId)
        }
      }

      switch (event.key) {
        case 'Tab':
          event.preventDefault()
          addChild()
          break
        case 'Enter':
          event.preventDefault()
          addSibling()
          break
        case 'F2':
          if (selectedId) {
            event.preventDefault()
            startEditing(selectedId)
          }
          break
        case 'Delete':
        case 'Backspace':
          event.preventDefault()
          if (selected && selected.id !== currentMap.rootId) requestDeleteNode()
          break
        case ' ': {
          if (selected) {
            event.preventDefault()
            toggleCollapse(selected.id)
          }
          break
        }
        case 'Escape':
          event.preventDefault()
          handleSelectNode(null)
          break
        case 'ArrowUp':
          event.preventDefault()
          navigateSibling(-1)
          break
        case 'ArrowDown':
          event.preventDefault()
          navigateSibling(1)
          break
        case 'ArrowLeft':
          event.preventDefault()
          navigateLevel('left')
          break
        case 'ArrowRight':
          event.preventDefault()
          navigateLevel('right')
          break
        default:
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    mindmap,
    selectedNodeId,
    editingNodeId,
    confirmDelete,
    addChild,
    addSibling,
    startEditing,
    handleSelectNode,
    requestDeleteNode,
    toggleCollapse
  ])

  useEffect(() => {
    const handleNewNode = () => {
      addSiblingRef.current?.()
    }
    window.addEventListener(NEW_NODE_EVENT, handleNewNode)
    return () => window.removeEventListener(NEW_NODE_EVENT, handleNewNode)
  }, [])

  // --- Render ----------------------------------------------------------------

  const backgroundDef = BOARD_BACKGROUNDS.find((def) => def.id === background)
  const backgroundImage = backgroundDef
    ? resolvedTheme === 'dark'
      ? backgroundDef.dark
      : backgroundDef.light
    : 'transparent'
  const rootStyle: CSSProperties =
    backgroundImage !== 'transparent' ? { backgroundImage } : {}

  if (!mindmap) {
    return (
      <div className={styles.mindmapView} style={rootStyle}>
        <div className={styles.empty}>
          <div className={styles.emptyIcon}>
            <Network size={26} />
          </div>
          <h2 className={styles.emptyTitle}>
            {mindmapsCount === 0 ? t('mindmap.emptyTitleNone') : t('mindmap.emptyTitleSelect')}
          </h2>
          <p className={styles.emptyText}>
            {mindmapsCount === 0 ? t('mindmap.emptyTextNone') : t('mindmap.emptyTextSelect')}
          </p>
          {mindmapsCount === 0 && (
            <Button variant="primary" icon={<Plus size={16} />} onClick={() => createMindmap()}>
              {t('mindmap.create')}
            </Button>
          )}
        </div>
      </div>
    )
  }

  const canFlipSide =
    selectedNode !== null &&
    selectedNode.id !== mindmap.rootId &&
    findParentId(mindmap.nodes, selectedNode.id) === mindmap.rootId &&
    mindmap.layout === 'balanced'

  return (
    <div className={styles.mindmapView} style={rootStyle}>
      <MindmapHeader
        mindmap={mindmap}
        selectedNode={selectedNode}
        isRootSelected={isRootSelected}
        canFlipSide={canFlipSide}
        onAddChild={addChild}
        onAddSibling={addSibling}
        onEditSelected={() => {
          if (selectedNodeId) startEditing(selectedNodeId)
        }}
        onToggleDoneSelected={() => {
          if (selectedNodeId) toggleDone(selectedNodeId)
        }}
        onDeleteSelected={requestDeleteNode}
        onToggleCollapseSelected={() => {
          if (selectedNodeId) toggleCollapse(selectedNodeId)
        }}
        onSetColor={handleSetColor}
        onFlipSide={handleFlipSide}
        onEditUrl={openLinkPrompt}
        onRequestDuplicate={requestDuplicateMindmap}
        onRequestDelete={requestDeleteMindmap}
        onImport={(format) => void importMindmap(format)}
        onExport={(format) => void exportMindmap(format)}
      />

      <div className={styles.canvasArea}>
        <MindmapCanvas
          mindmap={mindmap}
          selectedNodeId={selectedNodeId}
          editingNodeId={editingNodeId}
          focusNodeId={focusNodeId}
          focusNonce={focusNonce}
          onFocusNodeComplete={() => setFocusNodeId(null)}
          onSelectNode={handleSelectNode}
          onStartEdit={startEditing}
          onTextChange={handleTextChange}
          onFinishEdit={finishEditing}
          onToggleCollapse={toggleCollapse}
          onToggleDone={toggleDone}
          onMoveNode={moveNode}
        />
      </div>

      <ConfirmDialog
        open={confirm !== null}
        title={confirm?.title ?? ''}
        message={confirm?.message}
        confirmLabel={confirm?.confirmLabel}
        onConfirm={() => confirm?.onConfirm()}
        onCancel={() => setConfirm(null)}
      />

      <Modal
        open={linkPrompt !== null}
        onClose={closeLinkPrompt}
        size="sm"
        title={t('mindmap.editLink')}
        footer={
          <>
            <Button variant="ghost" onClick={closeLinkPrompt}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" onClick={commitLinkPrompt}>
              {t('common.save')}
            </Button>
          </>
        }
      >
        <input
          className={styles.linkInput}
          value={linkPrompt?.value ?? ''}
          data-autofocus
          onChange={(event) =>
            setLinkPrompt((current) =>
              current ? { ...current, value: event.target.value } : current
            )
          }
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              commitLinkPrompt()
            }
          }}
          placeholder={t('mindmap.linkPlaceholder')}
          aria-label={t('mindmap.linkLabel')}
          spellCheck={false}
        />
      </Modal>
    </div>
  )
}
