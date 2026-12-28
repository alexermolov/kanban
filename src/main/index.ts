import { join } from 'node:path'
import {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  type IpcMainEvent,
  type MenuItemConstructorOptions
} from 'electron'
import { APP_NAME } from '@shared/constants'
import { resolveLanguageFromLocale, translate } from '@shared/i18n'
import { IPC } from '@shared/ipc'
import type { Language } from '@shared/types'
import { registerIpcHandlers } from './ipc'
import { StateRepository } from './state-repository'
import { SyncService } from './sync-service'
import { createMainWindow } from './window'

const USER_DATA_DIR_NAME = 'kanban-desktop'
const FLUSH_TIMEOUT_MS = 2000

// Pin the storage directory so kanban-data.json stays in place if the
// application name or productName changes in a future release.
app.setPath('userData', join(app.getPath('appData'), USER_DATA_DIR_NAME))

if (process.platform === 'win32') {
  app.setAppUserModelId('com.kanban.desktop')
}

let flushRequestId = 0

function requestRendererFlush(window: BrowserWindow): Promise<void> {
  const requestId = ++flushRequestId
  return new Promise((resolve) => {
    const finish = (): void => {
      clearTimeout(timeout)
      ipcMain.removeListener(IPC.FlushDone, onDone)
      resolve()
    }
    const onDone = (_event: IpcMainEvent, id: unknown): void => {
      if (id === requestId) finish()
    }
    const timeout = setTimeout(finish, FLUSH_TIMEOUT_MS)
    ipcMain.on(IPC.FlushDone, onDone)
    if (window.isDestroyed() || window.webContents.isDestroyed()) {
      finish()
      return
    }
    window.webContents.send(IPC.FlushRequest, requestId)
  })
}

function setupMenu(language: Language): void {
  if (process.platform !== 'darwin') {
    Menu.setApplicationMenu(null)
    return
  }
  // On macOS a minimal menu is required for standard text editing shortcuts.
  const template: MenuItemConstructorOptions[] = [
    {
      label: APP_NAME,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' }
      ]
    },
    {
      label: translate(language, 'menu.edit'),
      submenu: [
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' }
      ]
    },
    {
      label: translate(language, 'menu.window'),
      submenu: [{ role: 'minimize' }, { role: 'zoom' }, { role: 'front' }]
    }
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

const gotSingleInstanceLock = app.requestSingleInstanceLock()

if (!gotSingleInstanceLock) {
  app.quit()
} else {
  let mainWindow: BrowserWindow | null = null

  app.on('second-instance', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  })

  app.whenReady().then(() => {
    const repository = new StateRepository()
    const syncService = new SyncService()
    registerIpcHandlers({ repository, syncService, getWindow: () => mainWindow })
    setupMenu(resolveLanguageFromLocale(app.getLocale()))

    let allowQuit = false
    let flushingBeforeQuit = false

    const flushRendererAndRepository = async (window: BrowserWindow | null): Promise<void> => {
      if (window && !window.isDestroyed()) {
        await requestRendererFlush(window)
      }
      await repository.flush()
    }

    // Wait for the renderer's debounced state and the pending file write before
    // the process exits, so the last change is never lost on quit.
    app.on('before-quit', (event) => {
      if (allowQuit) return
      event.preventDefault()
      if (flushingBeforeQuit) return
      flushingBeforeQuit = true
      void flushRendererAndRepository(mainWindow)
        .catch((error: unknown) => console.error('[main] failed to flush state before quit', error))
        .finally(() => {
          allowQuit = true
          app.quit()
        })
    })

    const openWindow = (): void => {
      const window = createMainWindow()
      mainWindow = window
      let allowClose = false
      let closing = false

      window.on('close', (event) => {
        if (allowClose || allowQuit) return
        event.preventDefault()
        if (closing) return
        closing = true
        void flushRendererAndRepository(window)
          .catch((error: unknown) => console.error('[main] failed to flush state before close', error))
          .finally(() => {
            closing = false
            allowClose = true
            if (!window.isDestroyed()) window.close()
          })
      })

      window.on('closed', () => {
        mainWindow = null
      })
    }
    openWindow()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) openWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
