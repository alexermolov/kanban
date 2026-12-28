import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction
} from 'react'
import { clamp } from '@shared/utils'

export interface Viewport {
  x: number
  y: number
  scale: number
}

export const MIN_MINDMAP_SCALE = 0.25
export const MAX_MINDMAP_SCALE = 2.5
const FIT_PADDING = 72
const MAX_FIT_SCALE = 1

export interface MindmapViewportApi {
  containerRef: RefObject<HTMLDivElement | null>
  viewport: Viewport
  containerSize: { width: number; height: number }
  setViewport: Dispatch<SetStateAction<Viewport>>
  /** Centers and scales the content to fit the canvas. */
  fit: (contentWidth: number, contentHeight: number) => void
  zoomAt: (clientX: number, clientY: number, factor: number) => void
  zoomBy: (factor: number) => void
  zoomTo: (scale: number) => void
  /** Pans the viewport so the given world point is centered. */
  panTo: (worldX: number, worldY: number) => void
}

/** Pan and zoom state for the mindmap canvas. */
export function useMindmapViewport(): MindmapViewportApi {
  const containerRef = useRef<HTMLDivElement>(null)
  const [viewport, setViewport] = useState<Viewport>({ x: 0, y: 0, scale: 1 })
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 })

  useLayoutEffect(() => {
    const element = containerRef.current
    if (!element) return
    const update = () => {
      const width = element.clientWidth
      const height = element.clientHeight
      setContainerSize((current) =>
        current.width === width && current.height === height ? current : { width, height }
      )
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const fit = useCallback((contentWidth: number, contentHeight: number) => {
    const element = containerRef.current
    if (!element) return
    const width = element.clientWidth
    const height = element.clientHeight
    if (width === 0 || height === 0 || contentWidth <= 0 || contentHeight <= 0) return
    const scale = clamp(
      Math.min(
        (width - FIT_PADDING * 2) / contentWidth,
        (height - FIT_PADDING * 2) / contentHeight
      ),
      MIN_MINDMAP_SCALE,
      MAX_FIT_SCALE
    )
    setViewport({
      scale,
      x: (width - contentWidth * scale) / 2,
      y: (height - contentHeight * scale) / 2
    })
  }, [])

  const zoomAt = useCallback((clientX: number, clientY: number, factor: number) => {
    const element = containerRef.current
    if (!element) return
    const rect = element.getBoundingClientRect()
    const pointX = clientX - rect.left
    const pointY = clientY - rect.top
    setViewport((current) => {
      const scale = clamp(current.scale * factor, MIN_MINDMAP_SCALE, MAX_MINDMAP_SCALE)
      if (scale === current.scale) return current
      const ratio = scale / current.scale
      return {
        scale,
        x: pointX - (pointX - current.x) * ratio,
        y: pointY - (pointY - current.y) * ratio
      }
    })
  }, [])

  const zoomBy = useCallback(
    (factor: number) => {
      const element = containerRef.current
      if (!element) return
      const rect = element.getBoundingClientRect()
      zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, factor)
    },
    [zoomAt]
  )

  const zoomTo = useCallback((scale: number) => {
    const element = containerRef.current
    if (!element) return
    const rect = element.getBoundingClientRect()
    const pointX = rect.width / 2
    const pointY = rect.height / 2
    setViewport((current) => {
      const nextScale = clamp(scale, MIN_MINDMAP_SCALE, MAX_MINDMAP_SCALE)
      if (nextScale === current.scale) return current
      const ratio = nextScale / current.scale
      return {
        scale: nextScale,
        x: pointX - (pointX - current.x) * ratio,
        y: pointY - (pointY - current.y) * ratio
      }
    })
  }, [])

  const panTo = useCallback((worldX: number, worldY: number) => {
    const element = containerRef.current
    if (!element) return
    const rect = element.getBoundingClientRect()
    setViewport((current) => ({
      ...current,
      x: rect.width / 2 - worldX * current.scale,
      y: rect.height / 2 - worldY * current.scale
    }))
  }, [])

  return { containerRef, viewport, containerSize, setViewport, fit, zoomAt, zoomBy, zoomTo, panTo }
}
