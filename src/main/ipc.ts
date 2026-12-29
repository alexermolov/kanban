import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { app, dialog, ipcMain, Notification, type BrowserWindow } from 'electron'
import {
  IPC,
  type ExportResult,
  type ImportResult,
  type SaveFileResult,
  type SyncAutoSyncInput,
  type SyncConfigureInput,
  type SyncPullResult,
  type SyncPushResult
} from '@shared/ipc'
import { resolveLanguageFromLocale, translate, type TranslationKey } from '@shared/i18n'
import { isRecord } from '@shared/utils'
import type { StateRepository } from './state-repository'
import type { SyncService } from './sync-service'

const MAX_IMPORT_BYTES = 25 * 1024 * 1024
const TITLEBAR_HEIGHT = 44
const DEFAULT_EXPORT_NAME = 'kanban-export.json'

interface IpcDeps {
  repository: StateRepository
  syncService: SyncService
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

function sanitizeFileBase(value: unknown, extension: string): string {
  const fallback = `export.${extension}`
  if (typeof value !== 'string') return fallback
  // Keep Unicode names (e.g. Cyrillic titles) but drop characters that are
  // invalid in file names on any supported platform.
  const cleaned = value
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 120)
    .trim()
  if (!cleaned) return fallback
  const suffix = `.${extension}`
  return cleaned.toLowerCase().endsWith(suffix) ? cleaned : `${cleaned}${suffix}`
}

export function registerIpcHandlers({ repository, syncService, getWindow }: IpcDeps): void {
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

  ipcMain.handle(IPC.ImportText, async (_event, extensions: unknown): Promise<ImportResult> => {
    const window = getWindow()
    if (!window) return { ok: false, error: msg('ipc.windowNotFound') }

    const allowed = Array.isArray(extensions)
      ? extensions
          .filter(
            (value): value is string => typeof value === 'string' && /^[a-z0-9]{1,8}$/i.test(value)
          )
          .map((value) => value.toLowerCase())
      : []
    const filters =
      allowed.length > 0
        ? [
            {
              name: allowed.map((extension) => extension.toUpperCase()).join(' / '),
              extensions: allowed
            }
          ]
        : []

    try {
      const { canceled, filePaths } = await dialog.showOpenDialog(window, {
        title: msg('ipc.importDialogTitle'),
        properties: ['openFile'],
        filters
      })
      const filePath = filePaths[0]
      if (canceled || !filePath) return { ok: false, canceled: true }
      const data = await readFile(filePath, 'utf8')
      if (data.length > MAX_IMPORT_BYTES) {
        return { ok: false, error: msg('ipc.fileTooLarge') }
      }
      return { ok: true, data, path: filePath }
    } catch (error) {
      return { ok: false, error: errorMessage(error) }
    }
  })

  ipcMain.handle(
    IPC.SaveFile,
    async (_event, input: unknown): Promise<SaveFileResult> => {
      const window = getWindow()
      if (!window) return { ok: false, error: msg('ipc.windowNotFound') }
      if (!isRecord(input) || typeof input.data !== 'string' || typeof input.extension !== 'string') {
        return { ok: false, error: msg('ipc.invalidExport') }
      }
      const extension = /^[a-z0-9]{1,8}$/i.test(input.extension) ? input.extension.toLowerCase() : null
      if (!extension) return { ok: false, error: msg('ipc.invalidExport') }
      const encoding = input.encoding === 'base64' ? 'base64' : 'text'

      try {
        const { canceled, filePath } = await dialog.showSaveDialog(window, {
          title: msg('ipc.exportDialogTitle'),
          defaultPath: join(app.getPath('documents'), sanitizeFileBase(input.suggestedName, extension)),
          filters: [{ name: extension.toUpperCase(), extensions: [extension] }]
        })
        if (canceled || !filePath) return { ok: false, canceled: true }
        if (encoding === 'base64') {
          await writeFile(filePath, Buffer.from(input.data, 'base64'))
        } else {
          await writeFile(filePath, input.data, 'utf8')
        }
        return { ok: true, path: filePath }
      } catch (error) {
        return { ok: false, error: errorMessage(error) }
      }
    }
  )

  ipcMain.handle(IPC.Notify, (_event, input: unknown) => {
    if (!isRecord(input)) return
    const title = typeof input.title === 'string' ? input.title.slice(0, 200) : ''
    const body = typeof input.body === 'string' ? input.body.slice(0, 500) : ''
    if (!title) return
    if (!Notification.isSupported()) return
    new Notification({ title, body }).show()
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

  ipcMain.handle(IPC.GetSyncConfig, () => syncService.getConfig())

  ipcMain.handle(IPC.ConfigureSync, async (_event, input: unknown) => {
    if (!isRecord(input)) return syncService.getConfig()
    const cleaned: SyncConfigureInput = {}
    if (input.provider === 'github' || input.provider === 'gitlab') {
      cleaned.provider = input.provider
    }
    if (typeof input.token === 'string' || input.token === null) {
      cleaned.token = typeof input.token === 'string' ? input.token : null
    }
    if (typeof input.targetId === 'string') cleaned.targetId = input.targetId
    if (typeof input.fileName === 'string') cleaned.fileName = input.fileName
    if (typeof input.baseUrl === 'string') cleaned.baseUrl = input.baseUrl
    if (typeof input.project === 'string') cleaned.project = input.project
    if (isRecord(input.autoSync)) {
      const autoSync: SyncAutoSyncInput = {}
      if (typeof input.autoSync.enabled === 'boolean') autoSync.enabled = input.autoSync.enabled
      if (
        typeof input.autoSync.intervalMinutes === 'number' &&
        Number.isFinite(input.autoSync.intervalMinutes)
      ) {
        autoSync.intervalMinutes = input.autoSync.intervalMinutes
      }
      if (autoSync.enabled !== undefined || autoSync.intervalMinutes !== undefined) {
        cleaned.autoSync = autoSync
      }
    }
    return syncService.configure(cleaned)
  })

  ipcMain.handle(IPC.PushSync, async (_event, payload: unknown): Promise<SyncPushResult> => {
    if (typeof payload !== 'string') {
      return { ok: false, errorCode: 'invalid_data', error: msg('ipc.invalidExport') }
    }
    if (payload.length > MAX_IMPORT_BYTES) {
      return { ok: false, errorCode: 'too_large' }
    }
    return syncService.push(payload)
  })

  ipcMain.handle(IPC.PullSync, async (): Promise<SyncPullResult> => syncService.pull())
}
