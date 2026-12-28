import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent
} from 'react'
import { Maximize, ZoomIn, ZoomOut } from 'lucide-react'
import { collectSubtreeIds, findParentId } from '@shared/mindmap-tree'
import type { Mindmap, MindmapSide } from '@shared/types'
import { clamp } from '@shared/utils'
import { useMindmapViewport, type Viewport } from '@renderer/hooks/useMindmapViewport'
import { useI18n } from '@renderer/i18n'
import { cx } from '@renderer/lib/cx'
import {
  clearMindmapMeasureCache,
  compileMindmapLayout,
  type CompiledLayout,
  type PositionedNode
} from '@renderer/lib/mindmap-layout'
import { IconButton } from '@renderer/components/ui/IconButton'
import { MindmapNode } from './MindmapNode'
import styles from './MindmapCanvas.module.css'

export interface MindmapDropPlacement {
  parentId: string
  index: number
  side?: MindmapSide
}

interface MindmapCanvasProps {
  mindmap: Mindmap
  selectedNodeId: string | null
  editingNodeId: string | null
  focusNodeId?: string | null
  focusNonce?: number
  onFocusNodeComplete?: () => void
  onSelectNode: (nodeId: string | null) => void
  onStartEdit: (nodeId: string) => void
  onTextChange: (nodeId: string, text: string) => void
  onFinishEdit: (commit: boolean) => void
  onToggleCollapse: (nodeId: string) => void
  onToggleDone: (nodeId: string) => void
  onMoveNode: (nodeId: string, placement: MindmapDropPlacement) => void
}

type DropHint =
  | { kind: 'child'; nodeId: string }
  | { kind: 'before'; nodeId: string }
  | { kind: 'after'; nodeId: string }

interface DragSession {
  nodeId: string
  pointerId: number
  startX: number
  startY: number
  lastX: number
  lastY: number
  started: boolean
}

interface DragOverlayState {
  nodeId: string
  x: number
  y: number
}

interface PanSession {
  pointerId: number
  startX: number
  startY: number
  originX: number
  originY: number
}

const DRAG_THRESHOLD = 5
const HIT_MARGIN_X = 8
const HIT_MARGIN_Y = 6
const WHEEL_ZOOM_SPEED = 0.0012
const LINE_DELTA = 32

function isBackgroundTarget(target: EventTarget | null, container: Element): boolean {
  if (!(target instanceof Element)) return false
  if (target === container) return true
  return target.getAttribute('data-canvas-background') === 'true'
}

function pickDropHint(
  layout: CompiledLayout,
  mindmap: Mindmap,
  viewport: Viewport,
  rect: DOMRect,
  clientX: number,
  clientY: number,
  draggedId: string
): DropHint | null {
  const worldX = (clientX - rect.left - viewport.x) / viewport.scale
  const worldY = (clientY - rect.top - viewport.y) / viewport.scale
  const excluded = new Set(collectSubtreeIds(mindmap.nodes, draggedId))

  let best: PositionedNode | null = null
  let bestDistance = Infinity
  for (const positioned of layout.nodes) {
    if (excluded.has(positioned.id)) continue
    if (
      worldX < positioned.x - HIT_MARGIN_X ||
      worldX > positioned.x + positioned.width + HIT_MARGIN_X ||
      worldY < positioned.y - HIT_MARGIN_Y ||
      worldY > positioned.y + positioned.height + HIT_MARGIN_Y
    ) {
      continue
    }
    const dx = worldX - (positioned.x + positioned.width / 2)
    const dy = worldY - (positioned.y + positioned.height / 2)
    const distance = dx * dx + dy * dy
    if (distance < bestDistance) {
      bestDistance = distance
      best = positioned
    }
  }

  if (!best) return null
  if (best.id === mindmap.rootId) return { kind: 'child', nodeId: best.id }

  const relY = (worldY - best.y) / Math.max(1, best.height)
  if (relY < 0.28) return { kind: 'before', nodeId: best.id }
  if (relY > 0.72) return { kind: 'after', nodeId: best.id }
  return { kind: 'child', nodeId: best.id }
}

function resolvePlacement(
  mindmap: Mindmap,
  layout: CompiledLayout,
  draggedId: string,
  hint: DropHint,
  worldX: number
): MindmapDropPlacement | null {
  const nodes = mindmap.nodes
  const rootId = mindmap.rootId

  if (hint.kind === 'child') {
    const target = nodes[hint.nodeId]
    if (!target) return null
    const index = target.children.filter((id) => id !== draggedId).length
    let side: MindmapSide | undefined
    if (hint.nodeId === rootId && mindmap.layout === 'balanced') {
      const rootBox = layout.nodeById[rootId]
      if (rootBox) side = worldX < rootBox.x + rootBox.width / 2 ? 'left' : 'right'
    }
    return { parentId: hint.nodeId, index, side }
  }

  const targetNode = nodes[hint.nodeId]
  const parentId = findParentId(nodes, hint.nodeId)
  const parent = parentId ? nodes[parentId] : undefined
  if (!targetNode || !parentId || !parent) return null

  const siblings = parent.children.filter((id) => id !== draggedId)
  let index = siblings.indexOf(hint.nodeId)
  if (index === -1) index = siblings.length
  else if (hint.kind === 'after') index += 1

  const side = parentId === rootId ? targetNode.side : undefined
  return { parentId, index, side }
}

export function MindmapCanvas({
  mindmap,
  selectedNodeId,
  editingNodeId,
  focusNodeId,
  focusNonce,
  onFocusNodeComplete,
  onSelectNode,
  onStartEdit,
  onTextChange,
  onFinishEdit,
  onToggleCollapse,
  onToggleDone,
  onMoveNode
}: MindmapCanvasProps) {
  const { t } = useI18n()
  const { containerRef, viewport, containerSize, setViewport, fit, zoomAt, zoomBy, zoomTo, panTo } =
    useMindmapViewport()

  const [fontsReady, setFontsReady] = useState(() => document.fonts.status === 'loaded')
  const [panning, setPanning] = useState(false)
  const [dragOverlay, setDragOverlay] = useState<DragOverlayState | null>(null)
  const [dropHint, setDropHint] = useState<DropHint | null>(null)

  const layout = useMemo(() => compileMindmapLayout(mindmap), [mindmap, fontsReady])

  const layoutRef = useRef(layout)
  const viewportRef = useRef(viewport)
  const mindmapRef = useRef(mindmap)
  const onMoveNodeRef = useRef(onMoveNode)
  const dropHintRef = useRef<DropHint | null>(null)
  const dragRef = useRef<DragSession | null>(null)
  const panRef = useRef<PanSession | null>(null)
  const fittedRef = useRef('')
  const onFocusNodeCompleteRef = useRef(onFocusNodeComplete)

  useEffect(() => {
    layoutRef.current = layout
    viewportRef.current = viewport
    mindmapRef.current = mindmap
    onMoveNodeRef.current = onMoveNode
    onFocusNodeCompleteRef.current = onFocusNodeComplete
  })

  useEffect(() => {
    if (fontsReady) return
    let cancelled = false
    void document.fonts.ready.then(() => {
      if (cancelled) return
      clearMindmapMeasureCache()
      setFontsReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [fontsReady])

  useEffect(() => {
    if (!fontsReady) return
    if (containerSize.width === 0 || containerSize.height === 0 || layout.width === 0) return
    const key = `${mindmap.id}:${containerSize.width}x${containerSize.height}`
    if (fittedRef.current === key) return
    fittedRef.current = key
    fit(layout.width, layout.height)
  }, [mindmap.id, fontsReady, containerSize.width, containerSize.height, layout.width, layout.height, fit])

  // Center the viewport on a node requested via search / navigation. Waits for
  // container measurement so the auto-fit has already run before we pan.
  useEffect(() => {
    if (!focusNodeId) return
    if (containerSize.width === 0 || containerSize.height === 0) return
    const positioned = layout.nodeById[focusNodeId]
    if (!positioned) return
    panTo(positioned.x + positioned.width / 2, positioned.y + positioned.height / 2)
    onFocusNodeCompleteRef.current?.()
  }, [focusNodeId, focusNonce, layout, containerSize, panTo])

  useEffect(() => {
    const element = containerRef.current
    if (!element) return
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault()
      const delta = event.deltaMode === 1 ? event.deltaY * LINE_DELTA : event.deltaY
      const factor = clamp(Math.exp(-delta * WHEEL_ZOOM_SPEED), 0.6, 1.6)
      zoomAt(event.clientX, event.clientY, factor)
    }
    element.addEventListener('wheel', handleWheel, { passive: false })
    return () => element.removeEventListener('wheel', handleWheel)
  }, [containerRef, zoomAt])

  const applyDropHint = useCallback((hint: DropHint | null) => {
    dropHintRef.current = hint
    setDropHint((current) => {
      if (current === hint) return current
      if (current && hint && current.kind === hint.kind && current.nodeId === hint.nodeId) {
        return current
      }
      return hint
    })
  }, [])

  // Node dragging uses window listeners so the pointer can leave the node freely.
  useEffect(() => {
    const finishDrag = (event: PointerEvent, commit: boolean) => {
      const drag = dragRef.current
      if (!drag || drag.pointerId !== event.pointerId) return
      const hint = dropHintRef.current
      const started = drag.started
      dragRef.current = null
      setDragOverlay(null)
      applyDropHint(null)
      if (!commit || !started || !hint) return

      const element = containerRef.current
      if (!element) return
      const rect = element.getBoundingClientRect()
      const currentViewport = viewportRef.current
      const worldX = (drag.lastX - rect.left - currentViewport.x) / currentViewport.scale
      const placement = resolvePlacement(
        mindmapRef.current,
        layoutRef.current,
        drag.nodeId,
        hint,
        worldX
      )
      if (placement) onMoveNodeRef.current(drag.nodeId, placement)
    }

    const handlePointerMove = (event: PointerEvent) => {
      const drag = dragRef.current
      if (!drag || drag.pointerId !== event.pointerId) return
      drag.lastX = event.clientX
      drag.lastY = event.clientY
      if (!drag.started) {
        const distance = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY)
        if (distance < DRAG_THRESHOLD) return
        drag.started = true
      }
      const element = containerRef.current
      if (!element) return
      const rect = element.getBoundingClientRect()
      setDragOverlay({
        nodeId: drag.nodeId,
        x: event.clientX - rect.left,
        y: event.clientY - rect.top
      })
      applyDropHint(
        pickDropHint(
          layoutRef.current,
          mindmapRef.current,
          viewportRef.current,
          rect,
          event.clientX,
          event.clientY,
          drag.nodeId
        )
      )
    }

    const handlePointerUp = (event: PointerEvent) => finishDrag(event, true)
    const handlePointerCancel = (event: PointerEvent) => finishDrag(event, false)

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)
    window.addEventListener('pointercancel', handlePointerCancel)
    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
      window.removeEventListener('pointercancel', handlePointerCancel)
    }
  }, [applyDropHint, containerRef])

  const handleNodePointerDown = (event: ReactPointerEvent<HTMLDivElement>, nodeId: string) => {
    if (event.button !== 0) return
    const target = event.target as Element | null
    if (target && target.closest('textarea, input, button')) return
    event.stopPropagation()
    onSelectNode(nodeId)
    if (nodeId === mindmapRef.current.rootId) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      nodeId,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      started: false
    }
  }

  const handleCanvasPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.button !== 1) return
    if (!isBackgroundTarget(event.target, event.currentTarget)) return
    if (event.button === 1) event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    const currentViewport = viewportRef.current
    panRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: currentViewport.x,
      originY: currentViewport.y
    }
    setPanning(true)
    if (event.button === 0) onSelectNode(null)
  }

  const handleCanvasPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const pan = panRef.current
    if (!pan || pan.pointerId !== event.pointerId) return
    setViewport({
      x: pan.originX + (event.clientX - pan.startX),
      y: pan.originY + (event.clientY - pan.startY),
      scale: viewportRef.current.scale
    })
  }

  const endPan = (event: ReactPointerEvent<HTMLDivElement>) => {
    const pan = panRef.current
    if (!pan || pan.pointerId !== event.pointerId) return
    panRef.current = null
    setPanning(false)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const rootId = mindmap.rootId
  const gridSize = 28 * viewport.scale
  const canvasStyle: CSSProperties = {
    backgroundSize: `${gridSize}px ${gridSize}px`,
    backgroundPosition: `${viewport.x}px ${viewport.y}px`
  }
  const dragNode = dragOverlay ? layout.nodeById[dragOverlay.nodeId] : undefined
  const dragModel = dragOverlay ? mindmap.nodes[dragOverlay.nodeId] : undefined
  const dropHintNode =
    dropHint && dropHint.kind !== 'child' ? layout.nodeById[dropHint.nodeId] : undefined

  return (
    <div
      ref={containerRef}
      className={cx(styles.canvas, panning && styles.panning)}
      style={canvasStyle}
      role="tree"
      aria-label={t('mindmap.canvasAria', { title: mindmap.title })}
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={handleCanvasPointerMove}
      onPointerUp={endPan}
      onPointerCancel={endPan}
    >
      <div
        className={styles.layer}
        data-canvas-background="true"
        style={{ transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.scale})` }}
      >
        <div
          className={styles.content}
          data-canvas-background="true"
          style={{ width: layout.width, height: layout.height }}
        >
          <svg className={styles.connections} aria-hidden="true" focusable="false">
            {layout.connectors.map((connector) => (
              <g key={connector.id}>
                <path
                  d={connector.path}
                  className={styles.connectionGlow}
                  style={{ stroke: connector.color, strokeWidth: connector.strokeWidth + 4 }}
                />
                <path
                  d={connector.path}
                  className={styles.connection}
                  style={{ stroke: connector.color, strokeWidth: connector.strokeWidth }}
                />
              </g>
            ))}
          </svg>

          {layout.nodes.map((positioned) => {
            const node = mindmap.nodes[positioned.id]
            if (!node) return null
            return (
              <MindmapNode
                key={positioned.id}
                node={node}
                positioned={positioned}
                isRoot={positioned.id === rootId}
                isSelected={positioned.id === selectedNodeId}
                isEditing={positioned.id === editingNodeId}
                isDragSource={dragOverlay?.nodeId === positioned.id}
                isDropTarget={
                  dropHint !== null && dropHint.kind === 'child' && dropHint.nodeId === positioned.id
                }
                onPointerDown={handleNodePointerDown}
                onDoubleClick={onStartEdit}
                onToggleCollapse={onToggleCollapse}
                onToggleDone={onToggleDone}
                onTextChange={onTextChange}
                onFinishEdit={onFinishEdit}
              />
            )
          })}

          {dropHint && (dropHint.kind === 'before' || dropHint.kind === 'after') && dropHintNode && (
            <div
              className={styles.dropLine}
              style={{
                left: dropHintNode.x - 8,
                width: dropHintNode.width + 16,
                top: dropHint.kind === 'before' ? dropHintNode.y - 7 : dropHintNode.y + dropHintNode.height + 4
              }}
            />
          )}
        </div>
      </div>

      {dragOverlay && dragNode && dragModel && (
        <div
          className={styles.dragGhost}
          style={
            {
              left: dragOverlay.x,
              top: dragOverlay.y,
              '--node-color': dragNode.color
            } as CSSProperties
          }
        >
          {dragModel.text}
        </div>
      )}

      <div className={styles.hint}>{t('mindmap.hint')}</div>

      <div className={styles.zoomControls} onPointerDown={(event) => event.stopPropagation()}>
        <IconButton label={t('mindmap.zoomOut')} size="sm" onClick={() => zoomBy(1 / 1.2)}>
          <ZoomOut size={16} />
        </IconButton>
        <button
          type="button"
          className={styles.zoomValue}
          title={t('mindmap.zoomReset')}
          onClick={() => zoomTo(1)}
        >
          {Math.round(viewport.scale * 100)}%
        </button>
        <IconButton label={t('mindmap.zoomIn')} size="sm" onClick={() => zoomBy(1.2)}>
          <ZoomIn size={16} />
        </IconButton>
        <span className={styles.zoomDivider} />
        <IconButton
          label={t('mindmap.fit')}
          size="sm"
          onClick={() => fit(layout.width, layout.height)}
        >
          <Maximize size={15} />
        </IconButton>
      </div>
    </div>
  )
}
