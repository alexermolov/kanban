import { useEffect, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { Check, Archive, Copy, Link, Plus, Tags, Trash2, X } from 'lucide-react'
import { ACCENT_ELEMENT_COLORS, PRIORITY_ORDER } from '@shared/constants'
import type { TranslationKey } from '@shared/i18n'
import type { Card, Priority } from '@shared/types'
import { newId } from '@shared/utils'
import { useI18n } from '@renderer/i18n'
import { cx } from '@renderer/lib/cx'
import { formatDateTime, formatDueDateTime } from '@renderer/lib/format'
import { useAppStore } from '@renderer/store/store'
import { Button } from '@renderer/components/ui/Button'
import { ConfirmDialog } from '@renderer/components/ui/ConfirmDialog'
import { IconButton } from '@renderer/components/ui/IconButton'
import { Modal } from '@renderer/components/ui/Modal'
import { ColorSwatches } from '@renderer/components/board/ColorSwatches'
import { MarkdownRenderer } from './MarkdownRenderer'
import styles from './CardModal.module.css'

interface CardModalProps {
  boardId: string
  cardId: string
  onClose: () => void
  onOpenLabels: () => void
}

const REMINDER_OPTIONS: readonly { minutes: number; key: TranslationKey }[] = [
  { minutes: 0, key: 'reminder.atDue' },
  { minutes: 5, key: 'reminder.min5' },
  { minutes: 15, key: 'reminder.min15' },
  { minutes: 30, key: 'reminder.min30' },
  { minutes: 60, key: 'reminder.hour1' },
  { minutes: 120, key: 'reminder.hour2' },
  { minutes: 1440, key: 'reminder.day1' }
]

export function CardModal({ boardId, cardId, onClose, onOpenLabels }: CardModalProps) {
  const { language, t, priorityLabel } = useI18n()
  const board = useAppStore((state) => state.boards.find((item) => item.id === boardId))
  const card = board?.cards[cardId]
  const updateCard = useAppStore((state) => state.updateCard)
  const moveCard = useAppStore((state) => state.moveCard)
  const duplicateCard = useAppStore((state) => state.duplicateCard)
  const deleteCard = useAppStore((state) => state.deleteCard)
  const archiveCard = useAppStore((state) => state.archiveCard)
  const confirmDelete = useAppStore((state) => state.settings.confirmDelete)

  const [titleDraft, setTitleDraft] = useState(card?.title ?? '')
  const [newItem, setNewItem] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [descriptionMode, setDescriptionMode] = useState<'edit' | 'preview'>('edit')
  const [mainTab, setMainTab] = useState<'details' | 'comments'>('details')
  const [commentDraft, setCommentDraft] = useState('')

  const externalTitle = card?.title ?? ''
  useEffect(() => {
    setTitleDraft(externalTitle)
  }, [externalTitle])

  // All edits inside the modal belong to one undo step.
  useEffect(() => {
    useAppStore.getState().beginTransaction()
    return () => {
      useAppStore.getState().commitTransaction()
    }
  }, [boardId, cardId])

  if (!board || !card) return null

  const column = board.columns.find((item) => item.cardIds.includes(card.id))

  const relatedCards = card.relatedCardIds
    .map((id) => board.cards[id])
    .filter((c): c is Card => Boolean(c))
  const relationCandidates = Object.values(board.cards).filter(
    (c) => c.id !== card.id && !card.relatedCardIds.includes(c.id) && !c.archived
  )

  const commitTitle = () => {
    const trimmed = titleDraft.trim()
    const next = trimmed || t('default.untitled')
    if (next !== card.title) updateCard(boardId, cardId, { title: next })
    if (!trimmed) setTitleDraft(next)
  }

  const handleTitleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      event.currentTarget.blur()
    }
  }

  const toggleLabel = (labelId: string) => {
    const next = card.labelIds.includes(labelId)
      ? card.labelIds.filter((id) => id !== labelId)
      : [...card.labelIds, labelId]
    updateCard(boardId, cardId, { labelIds: next })
  }

  const setChecklist = (checklist: Card['checklist']) => {
    updateCard(boardId, cardId, { checklist })
  }

  const toggleChecklistItem = (itemId: string) => {
    setChecklist(
      card.checklist.map((item) => (item.id === itemId ? { ...item, done: !item.done } : item))
    )
  }

  const setChecklistItemText = (itemId: string, text: string) => {
    setChecklist(card.checklist.map((item) => (item.id === itemId ? { ...item, text } : item)))
  }

  const removeChecklistItem = (itemId: string) => {
    setChecklist(card.checklist.filter((item) => item.id !== itemId))
  }

  const addChecklistItem = () => {
    const trimmed = newItem.trim()
    if (!trimmed) return
    setChecklist([...card.checklist, { id: newId(), text: trimmed, done: false }])
    setNewItem('')
  }

  const handleDueChange = (value: string) => {
    if (value) {
      updateCard(boardId, cardId, { dueDate: value })
    } else {
      updateCard(boardId, cardId, { dueDate: null, dueTime: null, reminderMinutes: null })
    }
  }

  const handleDueTimeChange = (value: string) => {
    updateCard(boardId, cardId, {
      dueTime: value || null,
      reminderMinutes: value ? (card.reminderMinutes ?? 0) : null
    })
  }

  const handleReminderChange = (value: string) => {
    updateCard(boardId, cardId, { reminderMinutes: Number(value) })
  }

  const addComment = () => {
    const trimmed = commentDraft.trim()
    if (!trimmed) return
    updateCard(boardId, cardId, {
      comments: [
        ...card.comments,
        { id: newId(), text: trimmed, createdAt: new Date().toISOString() }
      ]
    })
    setCommentDraft('')
  }

  const removeComment = (commentId: string) => {
    updateCard(boardId, cardId, {
      comments: card.comments.filter((comment) => comment.id !== commentId)
    })
  }

  const handleColumnChange = (value: string) => {
    const target = board.columns.find((item) => item.id === value)
    if (!target) return
    moveCard(boardId, cardId, target.id, target.cardIds.length)
  }

  const handleDuplicate = () => {
    duplicateCard(boardId, cardId)
    onClose()
  }

  const handleArchive = () => {
    archiveCard(boardId, cardId)
    onClose()
  }

  const runDelete = () => {
    deleteCard(boardId, cardId)
    onClose()
  }

  const handleDelete = () => {
    if (confirmDelete) setConfirmOpen(true)
    else runDelete()
  }

  const checklistTotal = card.checklist.length
  const checklistDone = card.checklist.filter((item) => item.done).length
  const dueHint = card.dueDate
    ? formatDueDateTime(card.dueDate, card.dueTime, language)
    : null

  return (
    <>
      <Modal open onClose={onClose} size="lg" hideHeader>
        <div
          className={styles.top}
          style={card.color ? ({ '--card-color': card.color } as CSSProperties) : undefined}
          {...(card.color ? { 'data-card-color': '' } : {})}
        >
          <div className={styles.titleRow}>
            <textarea
              className={styles.titleInput}
              value={titleDraft}
              data-autofocus
              rows={1}
              placeholder={t('card.titlePlaceholder')}
              aria-label={t('card.titleLabel')}
              onChange={(event) => setTitleDraft(event.target.value)}
              onBlur={commitTitle}
              onKeyDown={handleTitleKeyDown}
            />
            <IconButton label={t('common.close')} className={styles.closeButton} onClick={onClose}>
              <X size={18} />
            </IconButton>
          </div>
          <span className={styles.subtitle}>
            {column ? t('card.inColumn', { title: column.title }) : t('card.subtitleFallback')}
          </span>
        </div>

        <div className={styles.layout}>
          <div className={styles.main}>
            <div className={styles.mainTabs} role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mainTab === 'details'}
                className={cx(styles.mainTab, mainTab === 'details' && styles.mainTabActive)}
                onClick={() => setMainTab('details')}
              >
                {t('card.detailsTab')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mainTab === 'comments'}
                className={cx(styles.mainTab, mainTab === 'comments' && styles.mainTabActive)}
                onClick={() => setMainTab('comments')}
              >
                {t('card.commentsTab')}
                {card.comments.length > 0 && (
                  <span className={styles.tabCount}>{card.comments.length}</span>
                )}
              </button>
            </div>

            {mainTab === 'details' ? (
              <>
                <section>
                  <div className={styles.descriptionHeader}>
                    <h3 className={styles.sectionTitle}>{t('card.description')}</h3>
                    <div className={styles.descriptionTabs}>
                      <button
                        type="button"
                        className={cx(styles.tab, descriptionMode === 'edit' && styles.tabActive)}
                        onClick={() => setDescriptionMode('edit')}
                      >
                        {t('card.editTab')}
                      </button>
                      <button
                        type="button"
                        className={cx(styles.tab, descriptionMode === 'preview' && styles.tabActive)}
                        onClick={() => setDescriptionMode('preview')}
                      >
                        {t('card.previewTab')}
                      </button>
                    </div>
                  </div>
                  {descriptionMode === 'edit' ? (
                    <textarea
                      className={styles.description}
                      rows={5}
                      value={card.description}
                      placeholder={t('card.descriptionPlaceholder')}
                      aria-label={t('card.descriptionLabel')}
                      onChange={(event) =>
                        updateCard(boardId, cardId, { description: event.target.value })
                      }
                    />
                  ) : (
                    <div className={styles.markdownBody}>
                      <MarkdownRenderer text={card.description} />
                    </div>
                  )}
                </section>

                <section>
                  <h3 className={styles.sectionTitle}>
                    <span>{t('card.checklist')}</span>
                    {checklistTotal > 0 && (
                      <span className={styles.sectionMeta}>
                        {t('card.checklistProgress', { done: checklistDone, total: checklistTotal })}
                      </span>
                    )}
                  </h3>
                  {checklistTotal > 0 && (
                    <>
                      <div className={styles.progress} aria-hidden>
                        <div
                          className={styles.progressFill}
                          style={{ width: `${(checklistDone / checklistTotal) * 100}%` }}
                        />
                      </div>
                      <ul className={styles.checklist}>
                        {card.checklist.map((item) => (
                          <li key={item.id} className={styles.checkItem}>
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={item.done}
                              aria-label={item.done ? t('card.unmark') : t('card.markDone')}
                              className={cx(styles.checkbox, item.done && styles.checkboxDone)}
                              onClick={() => toggleChecklistItem(item.id)}
                            >
                              {item.done && <Check size={13} strokeWidth={3} />}
                            </button>
                            <input
                              className={cx(styles.checkText, item.done && styles.checkTextDone)}
                              value={item.text}
                              placeholder={t('card.itemPlaceholder')}
                              aria-label={t('card.itemLabel')}
                              onChange={(event) => setChecklistItemText(item.id, event.target.value)}
                            />
                            <IconButton
                              label={t('card.removeItem')}
                              size="sm"
                              danger
                              className={styles.removeItem}
                              onClick={() => removeChecklistItem(item.id)}
                            >
                              <X size={14} />
                            </IconButton>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                  <div className={styles.addItemRow}>
                    <input
                      className={styles.input}
                      value={newItem}
                      placeholder={t('card.newItemPlaceholder')}
                      aria-label={t('card.newItemLabel')}
                      onChange={(event) => setNewItem(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault()
                          addChecklistItem()
                        }
                      }}
                    />
                    <Button
                      variant="secondary"
                      icon={<Plus size={15} />}
                      disabled={!newItem.trim()}
                      onClick={addChecklistItem}
                    >
                      {t('common.add')}
                    </Button>
                  </div>
                </section>
              </>
            ) : (
              <section>
                <h3 className={styles.sectionTitle}>
                  <span>{t('card.comments')}</span>
                  {card.comments.length > 0 && (
                    <span className={styles.sectionMeta}>{card.comments.length}</span>
                  )}
                </h3>
                {card.comments.length > 0 ? (
                  <ul className={styles.commentList}>
                    {card.comments.map((comment) => (
                      <li key={comment.id} className={styles.commentItem}>
                        <div className={styles.commentHeader}>
                          <span className={styles.commentDate}>
                            {formatDateTime(comment.createdAt, language)}
                          </span>
                          <IconButton
                            label={t('card.deleteComment')}
                            size="sm"
                            danger
                            className={styles.removeComment}
                            onClick={() => removeComment(comment.id)}
                          >
                            <X size={14} />
                          </IconButton>
                        </div>
                        <p className={styles.commentText}>{comment.text}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={styles.mutedText}>{t('card.noComments')}</p>
                )}
                <div className={styles.commentComposer}>
                  <textarea
                    className={styles.commentInput}
                    rows={2}
                    value={commentDraft}
                    placeholder={t('card.commentPlaceholder')}
                    aria-label={t('card.commentLabel')}
                    onChange={(event) => setCommentDraft(event.target.value)}
                  />
                  <Button
                    variant="secondary"
                    icon={<Plus size={15} />}
                    disabled={!commentDraft.trim()}
                    onClick={addComment}
                  >
                    {t('card.addComment')}
                  </Button>
                </div>
              </section>
            )}
          </div>

          <aside className={styles.side}>
            <section className={styles.sideSection}>
              <h3 className={styles.sectionTitle}>{t('card.labels')}</h3>
              {board.labels.length > 0 ? (
                <div className={styles.labelList}>
                  {board.labels.map((label) => {
                    const active = card.labelIds.includes(label.id)
                    return (
                      <button
                        key={label.id}
                        type="button"
                        className={cx(styles.labelToggle, active && styles.labelToggleActive)}
                        style={{ '--label-color': label.color } as CSSProperties}
                        aria-pressed={active}
                        onClick={() => toggleLabel(label.id)}
                      >
                        <span className={styles.labelDot} />
                        <span className={styles.labelName}>{label.name}</span>
                        {active && <Check size={14} className={styles.labelCheck} />}
                      </button>
                    )
                  })}
                </div>
              ) : (
                <p className={styles.mutedText}>{t('card.noLabels')}</p>
              )}
              <Button
                variant="ghost"
                size="sm"
                icon={<Tags size={14} />}
                className={styles.manageLabels}
                onClick={onOpenLabels}
              >
                {t('card.manageLabels')}
              </Button>
            </section>

            <section className={styles.sideSection}>
              <h3 className={styles.sectionTitle}>
                <Link size={14} />
                <span>{t('card.related')}</span>
              </h3>
              {relatedCards.length > 0 && (
                <ul className={styles.relatedList}>
                  {relatedCards.map((related) => (
                    <li key={related.id} className={styles.relatedItem}>
                      <span className={styles.relatedTitle}>{related.title}</span>
                      <IconButton
                        label={t('card.removeRelation')}
                        size="sm"
                        onClick={() =>
                          updateCard(boardId, cardId, {
                            relatedCardIds: card.relatedCardIds.filter((id) => id !== related.id)
                          })
                        }
                      >
                        <X size={14} />
                      </IconButton>
                    </li>
                  ))}
                </ul>
              )}
              {relationCandidates.length > 0 && (
                <select
                  className={styles.select}
                  value=""
                  onChange={(event) => {
                    const value = event.target.value
                    if (value) {
                      updateCard(boardId, cardId, {
                        relatedCardIds: [...card.relatedCardIds, value]
                      })
                      event.target.value = ''
                    }
                  }}
                >
                  <option value="">{t('card.addRelation')}</option>
                  {relationCandidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              )}
              {relatedCards.length === 0 && relationCandidates.length === 0 && (
                <p className={styles.mutedText}>{t('card.noRelated')}</p>
              )}
            </section>

            <section className={styles.sideSection}>
              <h3 className={styles.sectionTitle}>{t('card.color')}</h3>
              <ColorSwatches
                colors={ACCENT_ELEMENT_COLORS}
                selected={card.color}
                noneLabel={t('card.colorNone')}
                groupLabel={t('card.colorGroup')}
                onSelect={(color) => updateCard(boardId, cardId, { color })}
                onClose={() => {}}
              />
            </section>

            <section className={styles.sideSection}>
              <h3 className={styles.sectionTitle}>{t('card.priority')}</h3>
              <select
                className={styles.select}
                value={card.priority}
                aria-label={t('card.priority')}
                onChange={(event) =>
                  updateCard(boardId, cardId, { priority: event.target.value as Priority })
                }
              >
                {PRIORITY_ORDER.map((priority) => (
                  <option key={priority} value={priority}>
                    {priorityLabel(priority)}
                  </option>
                ))}
              </select>
            </section>

            <section className={styles.sideSection}>
              <h3 className={styles.sectionTitle}>{t('card.due')}</h3>
              <div className={styles.dueRow}>
                <input
                  className={styles.input}
                  type="date"
                  value={card.dueDate ?? ''}
                  aria-label={t('card.due')}
                  onChange={(event) => handleDueChange(event.target.value)}
                />
                {card.dueDate && (
                  <IconButton label={t('card.clearDue')} size="sm" onClick={() => handleDueChange('')}>
                    <X size={14} />
                  </IconButton>
                )}
              </div>
              {card.dueDate && (
                <div className={styles.dueTimeRow}>
                  <input
                    className={styles.input}
                    type="time"
                    value={card.dueTime ?? ''}
                    aria-label={t('card.dueTime')}
                    onChange={(event) => handleDueTimeChange(event.target.value)}
                  />
                  {card.dueTime && (
                    <IconButton
                      label={t('card.clearDueTime')}
                      size="sm"
                      onClick={() => handleDueTimeChange('')}
                    >
                      <X size={14} />
                    </IconButton>
                  )}
                </div>
              )}
              {card.dueDate && card.dueTime && (
                <select
                  className={cx(styles.select, styles.dueSelect)}
                  value={String(card.reminderMinutes ?? 0)}
                  aria-label={t('card.reminder')}
                  onChange={(event) => handleReminderChange(event.target.value)}
                >
                  {REMINDER_OPTIONS.map((option) => (
                    <option key={option.minutes} value={option.minutes}>
                      {t(option.key)}
                    </option>
                  ))}
                </select>
              )}
              {dueHint && <p className={styles.dueHint}>{dueHint}</p>}
            </section>

            <section className={styles.sideSection}>
              <h3 className={styles.sectionTitle}>{t('card.column')}</h3>
              <select
                className={styles.select}
                value={column?.id ?? ''}
                aria-label={t('card.column')}
                onChange={(event) => handleColumnChange(event.target.value)}
              >
                {board.columns.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </section>

            <div className={styles.timestamps}>
              <span>{t('card.created', { date: formatDateTime(card.createdAt, language) })}</span>
              <span>{t('card.updated', { date: formatDateTime(card.updatedAt, language) })}</span>
            </div>

            <div className={styles.actions}>
              <Button variant="ghost" block icon={<Copy size={15} />} onClick={handleDuplicate}>
                {t('common.duplicate')}
              </Button>
              <Button variant="ghost" block icon={<Archive size={15} />} onClick={handleArchive}>
                {t('card.archive')}
              </Button>
              <Button
                variant="dangerGhost"
                block
                icon={<Trash2 size={15} />}
                onClick={handleDelete}
              >
                {t('card.delete')}
              </Button>
            </div>
          </aside>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        title={t('confirm.deleteCard.title')}
        message={t('confirm.deleteCard.message', { title: card.title })}
        confirmLabel={t('common.delete')}
        onConfirm={() => {
          setConfirmOpen(false)
          runDelete()
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}
