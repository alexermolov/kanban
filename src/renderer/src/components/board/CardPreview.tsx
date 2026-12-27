import type { Card, Label } from '@shared/types'
import { CardContent } from './CardContent'
import styles from './CardPreview.module.css'

interface CardPreviewProps {
  card: Card
  labels: Label[]
}

/** Card shown inside the drag overlay while dragging. */
export function CardPreview({ card, labels }: CardPreviewProps) {
  return (
    <div className={styles.card}>
      <CardContent card={card} labels={labels} />
    </div>
  )
}
