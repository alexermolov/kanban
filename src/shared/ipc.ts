/** IPC channel names shared between main, preload and renderer. */
export const IPC = {
  LoadState: 'state:load',
  SaveState: 'state:save',
  FlushRequest: 'state:flush-request',
  FlushDone: 'state:flush-done',
  ExportData: 'data:export',
  ImportData: 'data:import',
  SetWindowChrome: 'window:set-chrome'
} as const

export interface ExportResult {
  ok: boolean
  canceled?: boolean
  path?: string
  error?: string
}

export interface ImportResult {
  ok: boolean
  canceled?: boolean
  data?: string
  error?: string
}

export interface WindowChrome {
  theme: 'light' | 'dark'
  /** Window title bar background color. */
  color: string
  /** Color of the native window control icons. */
  symbolColor: string
}

/** API exposed to the renderer through `contextBridge` as `window.api`. */
export interface KanbanApi {
  readonly platform: string
  loadState(): Promise<unknown>
  saveState(state: unknown): Promise<void>
  /** Registers a handler the main process calls to flush pending saves before closing. */
  onFlushRequest(handler: () => Promise<void> | void): void
  exportData(payload: string, suggestedName: string): Promise<ExportResult>
  importData(): Promise<ImportResult>
  setWindowChrome(chrome: WindowChrome): Promise<void>
}
