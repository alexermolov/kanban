import type { CSSProperties } from 'react'
import { GripVertical } from 'lucide-react'
import type { Column } from '@shared/types'
import styles from './ColumnPreview.module.css'

interface ColumnPreviewProps {
  column: Column
  count: number
}

/** Column shown inside the drag overlay while dragging a column. */
export function ColumnPreview({ column, count }: ColumnPreviewProps) {
  const label = column.wipLimit !== null ? `${count}/${column.wipLimit}` : String(count)
  const style = (column.color ? { '--column-color': column.color } : {}) as CSSProperties
  return (
    <div className={styles.column} style={style} {...(column.color ? { 'data-column-color': '' } : {})}>
      <div className={styles.header}>
        <GripVertical size={15} className={styles.grip} />
        <span className={styles.title}>{column.title}</span>
        <span className={styles.count}>{label}</span>
      </div>
    </div>
  )
}