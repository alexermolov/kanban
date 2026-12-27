import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { app, dialog, ipcMain, type BrowserWindow } from 'electron'
import {
  IPC,
  type ExportResult,
  type ImportResult
} from '@shared/ipc'
import { resolveLanguageFromLocale, translate, type TranslationKey } from '@shared/i18n'
import { isRecord } from '@shared/utils'
import type { StateRepository } from './state-repository'

const MAX_IMPORT_BYTES = 25 * 1024 * 1024
const TITLEBAR_HEIGHT = 44
const DEFAULT_EXPORT_NAME = 'kanban-export.json'

interface IpcDeps {
  repository: StateRepository
  getWindow: () => BrowserWindow | null
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function msg(key: TranslationKey): string {
  return translate(resolveLanguageFromLocale(app.getLocale()), key)
}

function sanitizeExportName(value: unknown): string {
  if (typeof value === 'string' && /^[\w.\- ]+\.json$/i.test(value)) return value
  return DEFAULT_EXPORT_NAME
}

export function registerIpcHandlers({ repository, getWindow }: IpcDeps): void {
  ipcMain.handle(IPC.LoadState, async () => {
    try {
      return await repository.load()
    } catch (error) {
      console.error('[ipc] failed to load state', error)
      return null
    }
  })

  ipcMain.handle(IPC.SaveState, async (_event, state: unknown) => {
    if (!isRecord(state)) throw new Error(msg('ipc.invalidState'))
    await repository.save(state)
  })

  ipcMain.handle(
    IPC.ExportData,
    async (_event, payload: unknown, suggestedName: unknown): Promise<ExportResult> => {
      const window = getWindow()
      if (!window) return { ok: false, error: msg('ipc.windowNotFound') }
      if (typeof payload !== 'string') return { ok: false, error: msg('ipc.invalidExport') }

      try {
        const { canceled, filePath } = await dialog.showSaveDialog(window, {
          title: msg('ipc.exportDialogTitle'),
          defaultPath: join(app.getPath('documents'), sanitizeExportName(suggestedName)),
          filters: [{ name: 'JSON', extensions: ['json'] }]
        })
        if (canceled || !filePath) return { ok: false, canceled: true }
        await writeFile(filePath, payload, 'utf8')
        return { ok: true, path: filePath }
      } catch (error) {
        return { ok: false, error: errorMessage(error) }
      }
    }
  )

  ipcMain.handle(IPC.ImportData, async (): Promise<ImportResult> => {
    const window = getWindow()
    if (!window) return { ok: false, error: msg('ipc.windowNotFound') }

    try {
      const { canceled, filePaths } = await dialog.showOpenDialog(window, {
        title: msg('ipc.importDialogTitle'),
        properties: ['openFile'],
        filters: [{ name: 'JSON', extensions: ['json'] }]
      })
      const filePath = filePaths[0]
      if (canceled || !filePath) return { ok: false, canceled: true }
      const data = await readFile(filePath, 'utf8')
      if (data.length > MAX_IMPORT_BYTES) {
        return { ok: false, error: msg('ipc.fileTooLarge') }
      }
      return { ok: true, data }
    } catch (error) {
      return { ok: false, error: errorMessage(error) }
    }
  })

  ipcMain.handle(IPC.SetWindowChrome, (_event, chrome: unknown) => {
    if (!isRecord(chrome)) return
    const window = getWindow()
    if (!window) return
    const color = typeof chrome.color === 'string' ? chrome.color : null
    const symbolColor = typeof chrome.symbolColor === 'string' ? chrome.symbolColor : null
    if (!color || !symbolColor) return

    if (process.platform !== 'darwin') {
      try {
        window.setTitleBarOverlay({ color, symbolColor, height: TITLEBAR_HEIGHT })
      } catch (error) {
        console.warn('[ipc] setTitleBarOverlay failed', error)
      }
    }
    window.setBackgroundColor(color)
  })
}
