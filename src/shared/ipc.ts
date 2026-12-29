/** IPC channel names shared between main, preload and renderer. */
export const IPC = {
  LoadState: 'state:load',
  SaveState: 'state:save',
  FlushRequest: 'state:flush-request',
  FlushDone: 'state:flush-done',
  ExportData: 'data:export',
  ImportData: 'data:import',
  ImportText: 'data:import-text',
  SaveFile: 'data:save-file',
  Notify: 'app:notify',
  SetWindowChrome: 'window:set-chrome',
  GetSyncConfig: 'sync:get-config',
  ConfigureSync: 'sync:configure',
  PushSync: 'sync:push',
  PullSync: 'sync:pull'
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
  /** Absolute path of the opened file, when available. */
  path?: string
  error?: string
}

export interface SaveFileInput {
  /** Suggested file name including the extension. */
  suggestedName: string
  /** Extension without the leading dot, e.g. `png` or `svg`. */
  extension: string
  /** `text` writes UTF-8, `base64` decodes binary content before writing. */
  encoding: 'text' | 'base64'
  data: string
}

export interface SaveFileResult {
  ok: boolean
  canceled?: boolean
  path?: string
  error?: string
}

export interface NotifyInput {
  title: string
  body: string
}

export interface WindowChrome {
  theme: 'light' | 'dark'
  /** Window title bar background color. */
  color: string
  /** Color of the native window control icons. */
  symbolColor: string
}

export type SyncProvider = 'github' | 'gitlab'

export type SyncErrorCode =
  | 'token_required'
  | 'unauthorized'
  | 'target_required'
  | 'target_not_found'
  | 'empty'
  | 'too_large'
  | 'invalid_data'
  | 'network'
  | 'unknown'

export interface SyncProviderConfig {
  hasToken: boolean
  /** Gist ID for GitHub or snippet ID for GitLab. */
  targetId: string
  fileName: string
  lastSyncAt: string | null
  lastSyncDirection: 'push' | 'pull' | null
}

export interface GitLabProviderConfig extends SyncProviderConfig {
  baseUrl: string
  /** Project path (`group/project`) for project snippets; empty for personal snippets. */
  project: string
}

export interface SyncAutoSyncConfig {
  enabled: boolean
  intervalMinutes: number
}

export interface SyncConfig {
  provider: SyncProvider
  github: SyncProviderConfig
  gitlab: GitLabProviderConfig
  autoSync: SyncAutoSyncConfig
}

export interface SyncAutoSyncInput {
  enabled?: boolean
  intervalMinutes?: number
}

export interface SyncConfigureInput {
  /** `undefined` keeps the current provider. */
  provider?: SyncProvider
  /** `undefined` keeps the saved token, `null` clears it, a string replaces it. */
  token?: string | null
  targetId?: string
  fileName?: string
  /** GitLab server URL; ignored for GitHub. */
  baseUrl?: string
  /** GitLab project path or project URL for project snippets; empty for personal snippets. */
  project?: string
  autoSync?: SyncAutoSyncInput
}

export interface SyncPushResult {
  ok: boolean
  provider?: SyncProvider
  targetId?: string
  url?: string
  updatedAt?: string
  errorCode?: SyncErrorCode
  error?: string
}

export interface SyncPullResult {
  ok: boolean
  provider?: SyncProvider
  data?: string
  targetId?: string
  updatedAt?: string
  exportedAt?: string
  errorCode?: SyncErrorCode
  error?: string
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
  /** Opens a text file filtered by the given extensions (without leading dots). */
  openTextFile(extensions: string[]): Promise<ImportResult>
  saveFile(input: SaveFileInput): Promise<SaveFileResult>
  notify(input: NotifyInput): Promise<void>
  setWindowChrome(chrome: WindowChrome): Promise<void>
  getSyncConfig(): Promise<SyncConfig>
  configureSync(input: SyncConfigureInput): Promise<SyncConfig>
  pushSync(payload: string): Promise<SyncPushResult>
  pullSync(): Promise<SyncPullResult>
}
