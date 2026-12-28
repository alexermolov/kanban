import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode
} from 'react'
import { createPortal } from 'react-dom'
import { cx } from '@renderer/lib/cx'
import styles from './Menu.module.css'

export interface MenuItem {
  key: string
  label: string
  icon?: ReactNode
  danger?: boolean
  disabled?: boolean
  /** Hide the item completely (e.g. show only when relevant). */
  hidden?: boolean
  separatorBefore?: boolean
  /** Render a custom element (e.g. a color picker) instead of the default row. */
  render?: (helpers: { close: () => void }) => ReactNode
  onSelect?: () => void
}

interface MenuTriggerProps {
  onClick: (event: MouseEvent<HTMLButtonElement>) => void
  'aria-expanded': boolean
  'aria-haspopup': 'menu'
}

interface MenuProps {
  items: MenuItem[]
  trigger: (props: MenuTriggerProps) => ReactNode
  align?: 'start' | 'end'
  className?: string
}

/** Dropdown menu rendered in a portal so it is never clipped by scroll containers. */
export function Menu({ items, trigger, align = 'end', className }: MenuProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const visibleItems = items.filter((item) => !item.hidden)

  useLayoutEffect(() => {
    if (!open) return
    const triggerEl = rootRef.current
    const menuEl = menuRef.current
    if (!triggerEl || !menuEl) return

    const triggerRect = triggerEl.getBoundingClientRect()
    const menuRect = menuEl.getBoundingClientRect()
    const gap = 6
    const margin = 8

    let top = triggerRect.bottom + gap
    if (top + menuRect.height > window.innerHeight - margin) {
      top = Math.max(margin, triggerRect.top - menuRect.height - gap)
    }
    let left = align === 'end' ? triggerRect.right - menuRect.width : triggerRect.left
    left = Math.min(Math.max(margin, left), window.innerWidth - menuRect.width - margin)

    menuEl.style.top = `${top}px`
    menuEl.style.left = `${left}px`
  }, [open, align])

  useEffect(() => {
    if (!open) return

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null
      if (target && (rootRef.current?.contains(target) || menuRef.current?.contains(target))) {
        return
      }
      setOpen(false)
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
    }
    const close = () => setOpen(false)

    window.addEventListener('pointerdown', handlePointerDown, true)
    window.addEventListener('keydown', handleKeyDown, true)
    window.addEventListener('resize', close)
    window.addEventListener('scroll', close, true)
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown, true)
      window.removeEventListener('keydown', handleKeyDown, true)
      window.removeEventListener('resize', close)
      window.removeEventListener('scroll', close, true)
    }
  }, [open])

  return (
    <div className={cx(styles.root, className)} ref={rootRef}>
      {trigger({
        onClick: (event) => {
          event.stopPropagation()
          setOpen((value) => !value)
        },
        'aria-expanded': open,
        'aria-haspopup': 'menu'
      })}
      {open &&
        createPortal(
          <div
            ref={menuRef}
            className={styles.menu}
            role="menu"
            style={{ top: -9999, left: -9999 }}
          >
            {visibleItems.map((item) => (
              <Fragment key={item.key}>
                {item.separatorBefore && <div className={styles.separator} role="separator" />}
                {item.render ? (
                  <div className={styles.customItem}>{item.render({ close: () => setOpen(false) })}</div>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    className={cx(styles.item, item.danger && styles.danger)}
                    onClick={() => {
                      setOpen(false)
                      item.onSelect?.()
                    }}
                  >
                    {item.icon && <span className={styles.itemIcon}>{item.icon}</span>}
                    <span className={styles.itemLabel}>{item.label}</span>
                  </button>
                )}
              </Fragment>
            ))}
          </div>,
          document.body
        )}
    </div>
  )
}
