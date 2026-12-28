import { useEffect, useRef } from 'react'
import { Check } from 'lucide-react'
import { useI18n } from '@renderer/i18n'
import { cx } from '@renderer/lib/cx'
import styles from './ColorSwatches.module.css'

interface ColorSwatchesProps {
  /** Palette offered to the user. */
  colors: readonly string[]
  /** Currently selected color, or `null` for the default style. */
  selected: string | null
  /** Label of the "reset to default" option. */
  noneLabel: string
  /** Accessible group label. */
  groupLabel: string
  /** Called with the picked color, or `null` for the default style. */
  onSelect: (color: string | null) => void
  /** Closes the parent popover after a selection. */
  onClose: () => void
}

/** Compact inline color picker rendered inside a menu or modal. */
export function ColorSwatches({
  colors,
  selected,
  noneLabel,
  groupLabel,
  onSelect,
  onClose
}: ColorSwatchesProps) {
  const { t } = useI18n()
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown, true)
    return () => window.removeEventListener('keydown', handleKeyDown, true)
  }, [onClose])

  const pick = (color: string | null) => {
    onSelect(color)
    onClose()
  }

  return (
    <div
      ref={rootRef}
      className={styles.root}
      role="group"
      aria-label={groupLabel}
      onClick={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        className={cx(styles.swatch, styles.none, selected === null && styles.selected)}
        aria-label={noneLabel}
        aria-pressed={selected === null}
        title={noneLabel}
        onClick={() => pick(null)}
      >
        {selected === null && <Check size={11} strokeWidth={3} />}
      </button>
      {colors.map((color) => {
        const active = selected?.toLowerCase() === color.toLowerCase()
        return (
          <button
            key={color}
            type="button"
            className={cx(styles.swatch, active && styles.selected)}
            style={{ background: color }}
            aria-label={t('labels.colorAria', { color })}
            aria-pressed={active}
            title={color}
            onClick={() => pick(color)}
          >
            {active && <Check size={11} strokeWidth={3} />}
          </button>
        )
      })}
    </div>
  )
}