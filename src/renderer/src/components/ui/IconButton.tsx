import type { ButtonHTMLAttributes } from 'react'
import { cx } from '@renderer/lib/cx'
import styles from './IconButton.module.css'

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Accessible name, also shown as a native tooltip. */
  label: string
  size?: 'sm' | 'md'
  active?: boolean
  danger?: boolean
}

export function IconButton({
  label,
  size = 'md',
  active = false,
  danger = false,
  className,
  children,
  type = 'button',
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cx(
        styles.iconButton,
        styles[size],
        active && styles.active,
        danger && styles.danger,
        className
      )}
      {...rest}
    >
      {children}
    </button>
  )
}
