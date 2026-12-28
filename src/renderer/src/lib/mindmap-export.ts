import type { Mindmap } from '@shared/types'
import {
  ROOT_ACCENT_COLOR,
  compileMindmapLayout,
  nodeFontCss,
  nodeSpecForDepth,
  type PositionedNode
} from './mindmap-layout'
import { wrapTextLines } from './text-measure'

export interface MindmapExportOptions {
  theme: 'light' | 'dark'
  accent: string
}

export interface MindmapExportResult {
  svg: string
  width: number
  height: number
}

const PADDING = 48
const FALLBACK_ACCENT = '#6366f1'

const FONT_FAMILY =
  '"Inter Variable", Inter, "Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, sans-serif'

interface ExportPalette {
  background: string
  surface: string
  border: string
  text: string
  rootText: string
}

const PALETTES: Record<'light' | 'dark', ExportPalette> = {
  light: {
    background: '#f2f3f7',
    surface: '#ffffff',
    border: '#e2e5ec',
    text: '#171a21',
    rootText: '#ffffff'
  },
  dark: {
    background: '#1b1e24',
    surface: '#232830',
    border: '#333a46',
    text: '#eef0f4',
    rootText: '#ffffff'
  }
}

type Rgb = [number, number, number]

function parseHex(value: string | null | undefined): Rgb | null {
  if (!value) return null
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim())
  if (!match) return null
  let hex = match[1]!
  if (hex.length === 3) {
    hex = hex
      .split('')
      .map((char) => char + char)
      .join('')
  }
  return [
    parseInt(hex.slice(0, 2), 16),
    parseInt(hex.slice(2, 4), 16),
    parseInt(hex.slice(4, 6), 16)
  ]
}

function channelToHex(channel: number): string {
  return Math.max(0, Math.min(255, Math.round(channel)))
    .toString(16)
    .padStart(2, '0')
}

function hexOf(rgb: Rgb): string {
  return `#${channelToHex(rgb[0])}${channelToHex(rgb[1])}${channelToHex(rgb[2])}`
}

function normalizeHex(value: string | null | undefined, fallback: string): string {
  return parseHex(value) ? value!.trim().toLowerCase() : fallback
}

/** Blends `base` and `other`, where `amount` is the share of `other` (0..1). */
function mix(base: string, other: string, amount: number): string {
  const a = parseHex(base)
  const b = parseHex(other)
  if (!a || !b) return base
  return hexOf([
    a[0] * (1 - amount) + b[0] * amount,
    a[1] * (1 - amount) + b[1] * amount,
    a[2] * (1 - amount) + b[2] * amount
  ])
}

function resolveColor(color: string | null | undefined, accent: string): string {
  if (!color || color === ROOT_ACCENT_COLOR || color.startsWith('var(')) return accent
  return normalizeHex(color, accent)
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function renderNode(
  node: PositionedNode,
  mindmap: Mindmap,
  palette: ExportPalette,
  accent: string
): string {
  const source = mindmap.nodes[node.id]
  const text = source?.text ?? ''
  const spec = nodeSpecForDepth(node.depth)
  const isRoot = node.depth === 0
  const done = source?.done === true
  const color = resolveColor(node.color, accent)

  let fill: string
  let stroke = 'none'
  let strokeWidth = 0
  if (isRoot) {
    fill = 'url(#mm-root)'
  } else if (node.depth === 1) {
    fill = mix(palette.surface, color, 0.13)
    stroke = mix(palette.border, color, 0.55)
    strokeWidth = 1.5
  } else {
    fill = mix(palette.surface, color, 0.05)
    stroke = mix(palette.border, color, 0.34)
    strokeWidth = 1
  }

  const radius = isRoot ? 16 : 12
  const inset = strokeWidth / 2
  const rectAttrs = [
    `x="${node.x + inset}"`,
    `y="${node.y + inset}"`,
    `width="${node.width - strokeWidth}"`,
    `height="${node.height - strokeWidth}"`,
    `rx="${radius}"`,
    `fill="${fill}"`,
    stroke !== 'none' ? `stroke="${stroke}" stroke-width="${strokeWidth}"` : ''
  ]
    .filter(Boolean)
    .join(' ')

  const lines = wrapTextLines(text || ' ', nodeFontCss(spec), spec.maxTextWidth)
  const lineHeight = spec.lineHeight
  const blockHeight = lines.length * lineHeight
  const blockTop = node.y + (node.height - blockHeight) / 2
  const textX = isRoot ? node.x + node.width / 2 : node.x + spec.paddingX
  const anchor = isRoot ? 'middle' : 'start'
  const textFill = done
    ? mix(palette.background, isRoot ? palette.rootText : palette.text, 0.55)
    : isRoot
      ? palette.rootText
      : palette.text

  const tspans = lines
    .map((line, index) => {
      const baseline = blockTop + index * lineHeight + lineHeight / 2 + spec.fontSize * 0.35
      const content = line.length > 0 ? escapeXml(line) : ' '
      return `<tspan x="${textX}" y="${baseline}"${done ? ' text-decoration="line-through"' : ''}>${content}</tspan>`
    })
    .join('')

  return [
    `<rect ${rectAttrs}/>`,
    `<text font-family="${FONT_FAMILY.replace(/"/g, "'")}" font-size="${spec.fontSize}" font-weight="${spec.fontWeight}" fill="${textFill}" text-anchor="${anchor}">${tspans}</text>`
  ].join('')
}

/** Renders a mind map to a standalone SVG document with a solid background. */
export function buildMindmapSvg(
  mindmap: Mindmap,
  options: MindmapExportOptions
): MindmapExportResult {
  const layout = compileMindmapLayout(mindmap)
  const palette = PALETTES[options.theme]
  const accent = normalizeHex(options.accent, FALLBACK_ACCENT)
  const width = Math.max(1, Math.ceil(layout.width + PADDING * 2))
  const height = Math.max(1, Math.ceil(layout.height + PADDING * 2))

  const parts: string[] = []
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`
  )
  parts.push('<defs>')
  parts.push(
    `<linearGradient id="mm-root" x1="0" y1="0" x2="1" y2="1">` +
      `<stop offset="0" stop-color="${accent}"/>` +
      `<stop offset="1" stop-color="${mix(accent, '#ffffff', 0.38)}"/>` +
      `</linearGradient>`
  )
  parts.push('</defs>')
  parts.push(`<rect width="${width}" height="${height}" fill="${palette.background}"/>`)
  parts.push(`<g transform="translate(${PADDING} ${PADDING})">`)

  parts.push('<g fill="none" stroke-linecap="round">')
  for (const connector of layout.connectors) {
    parts.push(
      `<path d="${connector.path}" stroke="${resolveColor(connector.color, accent)}" stroke-width="${connector.strokeWidth}"/>`
    )
  }
  parts.push('</g>')

  for (const node of layout.nodes) {
    parts.push(renderNode(node, mindmap, palette, accent))
  }

  parts.push('</g>')
  parts.push('</svg>')

  return { svg: parts.join('\n'), width, height }
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Failed to rasterize SVG'))
    image.src = url
  })
}

/** Rasterizes an SVG string to a PNG data URL at the given scale. */
export async function svgToPngDataUrl(
  svg: string,
  width: number,
  height: number,
  scale = 2
): Promise<string> {
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  try {
    const image = await loadImage(url)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas is not available')
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/png')
  } finally {
    URL.revokeObjectURL(url)
  }
}
