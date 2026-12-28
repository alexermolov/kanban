import { useEffect, useState } from 'react'
import { Cloud, CloudOff, Network, Plus, SquareKanban } from 'lucide-react'
import type { Board, Mindmap } from '@shared/types'
import type { SyncConfig } from '@shared/ipc'
import { cx } from '@renderer/lib/cx'
import { useI18n } from '@renderer/i18n'
import { useAppStore } from '@renderer/store/store'
import { SYNC_CONFIG_CHANGED_EVENT } from '@renderer/lib/sync-events'
import { Button } from '@renderer/components/ui/Button'
import styles from './Sidebar.module.css'

function BoardListItem({ board, active }: { board: Board; active: boolean }) {
  const setActiveBoard = useAppStore((state) => state.setActiveBoard)
  const cardCount = Object.values(board.cards).filter((card) => !card.archived).length
  return (
    <button
      type="button"
      className={cx(styles.boardItem, active && styles.boardItemActive)}
      onClick={() => setActiveBoard(board.id)}
      title={board.title}
      aria-current={active ? 'page' : undefined}
    >
      <SquareKanban size={16} className={styles.boardIcon} />
      <span className={styles.boardTitle}>{board.title}</span>
      <span className={styles.boardCount}>{cardCount}</span>
    </button>
  )
}

function MindmapListItem({ mindmap, active }: { mindmap: Mindmap; active: boolean }) {
  const setActiveMindmap = useAppStore((state) => state.setActiveMindmap)
  const nodeCount = Object.keys(mindmap.nodes).length
  return (
    <button
      type="button"
      className={cx(styles.boardItem, active && styles.boardItemActive)}
      onClick={() => setActiveMindmap(mindmap.id)}
      title={mindmap.title}
      aria-current={active ? 'page' : undefined}
    >
      <Network size={16} className={styles.boardIcon} />
      <span className={styles.boardTitle}>{mindmap.title}</span>
      <span className={styles.boardCount}>{nodeCount}</span>
    </button>
  )
}

export function Sidebar() {
  const { t, language } = useI18n()
  const mode = useAppStore((state) => state.mode)
  const boards = useAppStore((state) => state.boards)
  const activeBoardId = useAppStore((state) => state.activeBoardId)
  const createBoard = useAppStore((state) => state.createBoard)
  const mindmaps = useAppStore((state) => state.mindmaps)
  const activeMindmapId = useAppStore((state) => state.activeMindmapId)
  const createMindmap = useAppStore((state) => state.createMindmap)

  const [syncConfig, setSyncConfig] = useState<SyncConfig | null>(null)

  useEffect(() => {
    let cancelled = false
    void window.api
      .getSyncConfig()
      .then((config) => {
        if (!cancelled) setSyncConfig(config)
      })
      .catch((error: unknown) => {
        console.error('[sidebar] failed to load sync config', error)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const refresh = (): void => {
      void window.api
        .getSyncConfig()
        .then((config) => setSyncConfig(config))
        .catch((error: unknown) => {
          console.error('[sidebar] failed to refresh sync config', error)
        })
    }
    window.addEventListener(SYNC_CONFIG_CHANGED_EVENT, refresh)
    return () => window.removeEventListener(SYNC_CONFIG_CHANGED_EVENT, refresh)
  }, [])

  const activeProviderConfig =
    syncConfig === null ? null : syncConfig.provider === 'github' ? syncConfig.github : syncConfig.gitlab

  const providerLabel =
    syncConfig === null ? '' : syncConfig.provider === 'github' ? t('sync.providerGithub') : t('sync.providerGitlab')

  const syncStatus =
    activeProviderConfig?.hasToken
      ? activeProviderConfig.lastSyncAt
        ? t(
            activeProviderConfig.lastSyncDirection === 'pull'
              ? 'sidebar.lastSyncPull'
              : 'sidebar.lastSyncPush',
            {
              provider: providerLabel,
              time: new Date(activeProviderConfig.lastSyncAt).toLocaleString(
                language === 'ru' ? 'ru-RU' : 'en-US'
              )
            }
          )
        : t('sidebar.syncConfigured', { provider: providerLabel })
      : t('sidebar.localOnly')

  const isMindmapMode = mode === 'mindmap'

  return (
    <aside className={styles.sidebar}>
      <div className={styles.sectionHeader}>
        <span>{isMindmapMode ? t('sidebar.mindmaps') : t('sidebar.boards')}</span>
        <span className={styles.sectionCount}>
          {isMindmapMode ? mindmaps.length : boards.length}
        </span>
      </div>

      {isMindmapMode ? (
        <>
          <nav className={styles.list} aria-label={t('sidebar.mindmapsList')}>
            {mindmaps.map((mindmap) => (
              <MindmapListItem
                key={mindmap.id}
                mindmap={mindmap}
                active={mindmap.id === activeMindmapId}
              />
            ))}
            {mindmaps.length === 0 && (
              <p className={styles.empty}>{t('sidebar.noMindmaps')}</p>
            )}
          </nav>
          <Button
            variant="ghost"
            icon={<Plus size={16} />}
            className={styles.addButton}
            onClick={() => createMindmap()}
          >
            {t('sidebar.newMindmap')}
          </Button>
        </>
      ) : (
        <>
          <nav className={styles.list} aria-label={t('sidebar.boardsList')}>
            {boards.map((board) => (
              <BoardListItem key={board.id} board={board} active={board.id === activeBoardId} />
            ))}
            {boards.length === 0 && (
              <p className={styles.empty}>{t('sidebar.noBoards')}</p>
            )}
          </nav>
          <Button
            variant="ghost"
            icon={<Plus size={16} />}
            className={styles.addButton}
            onClick={() => createBoard()}
          >
            {t('sidebar.newBoard')}
          </Button>
        </>
      )}

      <div className={styles.spacer} />
      <div className={styles.footer}>
        {activeProviderConfig?.hasToken ? <Cloud size={14} /> : <CloudOff size={14} />}
        <span>{syncStatus}</span>
      </div>
    </aside>
  )
}
