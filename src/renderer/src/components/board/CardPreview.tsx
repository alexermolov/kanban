import type { CSSProperties } from 'react'
import type { Card, Label } from '@shared/types'
import { CardContent } from './CardContent'
import styles from './CardPreview.module.css'

interface CardPreviewProps {
  card: Card
  labels: Label[]
}

/** Card shown inside the drag overlay while dragging. */
export function CardPreview({ card, labels }: CardPreviewProps) {
  const style = (card.color ? { '--card-color': card.color } : {}) as CSSProperties
  return (
    <div className={styles.card} style={style} {...(card.color ? { 'data-card-color': '' } : {})}>
      <CardContent card={card} labels={labels} />
    </div>
  )
}
