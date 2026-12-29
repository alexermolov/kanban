import { Moon, Network, Redo2, Search, Settings, SquareKanban, Sun, Undo2 } from 'lucide-react'
import { cx } from '@renderer/lib/cx'
import { useResolvedTheme } from '@renderer/hooks/useResolvedTheme'
import { useI18n } from '@renderer/i18n'
import { useAppStore } from '@renderer/store/store'
import { AppLogo } from '@renderer/components/ui/AppLogo'
import { IconButton } from '@renderer/components/ui/IconButton'
import styles from './Titlebar.module.css'

interface TitlebarProps {
  onOpenSettings: () => void
  onOpenSearch: () => void
}

export function Titlebar({ onOpenSettings, onOpenSearch }: TitlebarProps) {
  const resolvedTheme = useResolvedTheme()
  const { t } = useI18n()
  const mode = useAppStore((state) => state.mode)
  const setMode = useAppStore((state) => state.setMode)
  const canUndo = useAppStore((state) => state.historyPast.length > 0 && state.txDepth === 0)
  const canRedo = useAppStore((state) => state.historyFuture.length > 0 && state.txDepth === 0)
  const undo = useAppStore((state) => state.undo)
  const redo = useAppStore((state) => state.redo)
  const updateSettings = useAppStore((state) => state.updateSettings)

  const toggleTheme = () => {
    updateSettings({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' })
  }

  return (
    <header className={styles.titlebar}>
      <div className={styles.brand}>
        <span className={styles.logo}>
          <AppLogo size={26} />
        </span>
        <span className={styles.brandName}>Kanban</span>
      </div>

      <div className={styles.modeSwitch} role="tablist" aria-label={t('titlebar.workspaceMode')}>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'kanban'}
          className={cx(styles.modeButton, mode === 'kanban' && styles.modeButtonActive)}
          title={t('titlebar.kanbanTitle')}
          onClick={() => setMode('kanban')}
        >
          <SquareKanban size={15} />
          <span>{t('titlebar.kanban')}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'mindmap'}
          className={cx(styles.modeButton, mode === 'mindmap' && styles.modeButtonActive)}
          title={t('titlebar.mindmap')}
          onClick={() => setMode('mindmap')}
        >
          <Network size={15} />
          <span>{t('titlebar.mindmap')}</span>
        </button>
      </div>

      <div className={styles.spacer} />
      <div className={styles.actions}>
        <IconButton label={t('titlebar.search')} onClick={onOpenSearch}>
          <Search size={17} />
        </IconButton>
        <span className={styles.divider} />
        <IconButton label={t('titlebar.undo')} disabled={!canUndo} onClick={undo}>
          <Undo2 size={17} />
        </IconButton>
        <IconButton label={t('titlebar.redo')} disabled={!canRedo} onClick={redo}>
          <Redo2 size={17} />
        </IconButton>
        <span className={styles.divider} />
        <IconButton
          label={resolvedTheme === 'dark' ? t('titlebar.lightTheme') : t('titlebar.darkTheme')}
          onClick={toggleTheme}
        >
          {resolvedTheme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
        </IconButton>
        <IconButton label={t('titlebar.settings')} onClick={onOpenSettings}>
          <Settings size={17} />
        </IconButton>
      </div>
    </header>
  )
}
