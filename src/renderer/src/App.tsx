import { useEffect, useState } from 'react'
import { Kanban, LoaderCircle } from 'lucide-react'
import { BoardView } from '@renderer/components/board/BoardView'
import { MindmapView } from '@renderer/components/mindmap/MindmapView'
import { Sidebar } from '@renderer/components/layout/Sidebar'
import { Titlebar } from '@renderer/components/layout/Titlebar'
import { CommandPalette } from '@renderer/components/CommandPalette'
import { SettingsModal } from '@renderer/components/settings/SettingsModal'
import { OPEN_PALETTE_EVENT, useAppHotkeys } from '@renderer/hooks/useHotkeys'
import { useAutoSync } from '@renderer/hooks/useAutoSync'
import { useDueNotifications } from '@renderer/hooks/useDueNotifications'
import { useTheme } from '@renderer/hooks/useTheme'
import { useI18n } from '@renderer/i18n'
import { useAppStore } from '@renderer/store/store'
import styles from './App.module.css'

export function App() {
  const hydrated = useAppStore((state) => state.hydrated)
  const mode = useAppStore((state) => state.mode)
  const { t } = useI18n()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)

  useTheme()
  useAppHotkeys()
  useAutoSync()
  useDueNotifications()

  useEffect(() => {
    const openPalette = () => setSearchOpen(true)
    window.addEventListener(OPEN_PALETTE_EVENT, openPalette)
    return () => window.removeEventListener(OPEN_PALETTE_EVENT, openPalette)
  }, [])

  if (!hydrated) {
    return (
      <div className={styles.splash}>
        <div className={styles.splashLogo}>
          <Kanban size={26} />
        </div>
        <LoaderCircle size={20} className={styles.spinner} aria-label={t('common.loading')} />
      </div>
    )
  }

  return (
    <div className={styles.app}>
      <Titlebar
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenSearch={() => setSearchOpen(true)}
      />
      <div className={styles.workspace}>
        <Sidebar />
        <main className={styles.main}>
          {mode === 'mindmap' ? <MindmapView key="mindmap" /> : <BoardView key="kanban" />}
        </main>
      </div>
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  )
}
