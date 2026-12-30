import {
  useRef,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent
} from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Archive, ArchiveRestore, Copy, MoreHorizontal, Palette, SquarePen, Trash2 } from 'lucide-react'
import { ACCENT_ELEMENT_COLORS } from '@shared/constants'
import type { Card, Label } from '@shared/types'
import { useI18n } from '@renderer/i18n'
import { cx } from '@renderer/lib/cx'
import { useAppStore } from '@renderer/store/store'
import { IconButton } from '@renderer/components/ui/IconButton'
import { Menu, type MenuItem } from '@renderer/components/ui/Menu'
import { ColorSwatches } from './ColorSwatches'
import { CardContent } from './CardContent'
import styles from './CardItem.module.css'

const SORT_TRANSITION = { duration: 180, easing: 'cubic-bezier(0.2, 0, 0, 1)' }

interface CardItemProps {
  boardId: string
  card: Card
  columnId: string
  labels: Label[]
  dragDisabled: boolean
  onOpen: (cardId: string) => void
  onDuplicate: (cardId: string) => void
  onRequestDelete: (card: Card) => void
}

export function CardItem({
  boardId,
  card,
  columnId,
  labels,
  dragDisabled,
  onOpen,
  onDuplicate,
  onRequestDelete
}: CardItemProps) {
  const { t } = useI18n()
  const updateCard = useAppStore((state) => state.updateCard)
  const archiveCard = useAppStore((state) => state.archiveCard)
  const restoreCard = useAppStore((state) => state.restoreCard)
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
    data: { type: 'card', columnId },
    disabled: dragDisabled,
    transition: SORT_TRANSITION
  })
  const pointerDownRef = useRef<{ x: number; y: number } | null>(null)

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition: transition ?? undefined,
    ...(card.color ? { '--card-color': card.color } : {})
  }

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (dragDisabled) return
    const target = event.target as HTMLElement
    if (target.closest('button, a, input, textarea, select')) return
    pointerDownRef.current = { x: event.clientX, y: event.clientY }
    listeners?.onPointerDown?.(event)
  }

  const handleClick = (event: MouseEvent<HTMLDivElement>) => {
    if (isDragging) return
    // Archived cards are read-only: clicking them must not open the editor.
    if (card.archived) return
    const start = pointerDownRef.current
    if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 5) return
    onOpen(card.id)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return
    if (card.archived) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onOpen(card.id)
    }
  }

  const menuItems: MenuItem[] = card.archived
    ? [
        {
          key: 'restore',
          label: t('archive.restore'),
          icon: <ArchiveRestore size={15} />,
          onSelect: () => restoreCard(boardId, card.id)
        },
        {
          key: 'delete',
          label: t('common.delete'),
          icon: <Trash2 size={15} />,
          danger: true,
          separatorBefore: true,
          onSelect: () => onRequestDelete(card)
        }
      ]
    : [
        {
          key: 'open',
          label: t('card.open'),
          icon: <SquarePen size={15} />,
          onSelect: () => onOpen(card.id)
        },
        {
          key: 'color',
          label: t('card.color'),
          icon: <Palette size={15} />,
          render: ({ close }) => (
            <ColorSwatches
              colors={ACCENT_ELEMENT_COLORS}
              selected={card.color}
              noneLabel={t('card.colorNone')}
              groupLabel={t('card.colorGroup')}
              onSelect={(color) => updateCard(boardId, card.id, { color })}
              onClose={close}
            />
          )
        },
        {
          key: 'clearColor',
          label: t('card.colorNone'),
          hidden: card.color === null,
          onSelect: () => updateCard(boardId, card.id, { color: null })
        },
        {
          key: 'duplicate',
          label: t('common.duplicate'),
          icon: <Copy size={15} />,
          onSelect: () => onDuplicate(card.id)
        },
        {
          key: 'archive',
          label: t('card.archive'),
          icon: <Archive size={15} />,
          onSelect: () => archiveCard(boardId, card.id)
        },
        {
          key: 'delete',
          label: t('common.delete'),
          icon: <Trash2 size={15} />,
          danger: true,
          separatorBefore: true,
          onSelect: () => onRequestDelete(card)
        }
      ]

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...(dragDisabled ? { role: 'button', tabIndex: 0 } : attributes)}
      onPointerDown={handlePointerDown}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={cx(
        styles.card,
        isDragging && styles.dragging,
        dragDisabled && styles.noDrag,
        card.archived && styles.archived
      )}
      {...(card.color ? { 'data-card-color': '' } : {})}
      {...(card.archived ? { 'data-archived': '' } : {})}
    >
      <CardContent card={card} labels={labels} />
      <div className={styles.menu}>
        <Menu
          items={menuItems}
          trigger={(props) => (
            <IconButton
              label={t('card.actions')}
              size="sm"
              className={styles.menuButton}
              {...props}
            >
              <MoreHorizontal size={15} />
            </IconButton>
          )}
        />
      </div>
    </div>
  )
}
