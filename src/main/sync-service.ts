import { promises as fs } from 'node:fs'
import { dirname, join } from 'node:path'
import { app, safeStorage } from 'electron'
import type {
  SyncAutoSyncConfig,
  SyncConfig,
  SyncConfigureInput,
  SyncErrorCode,
  SyncProvider,
  SyncProviderConfig,
  SyncPullResult,
  SyncPushResult
} from '@shared/ipc'
import { isRecord } from '@shared/utils'

const GITHUB_API_BASE = 'https://api.github.com'
const GITHUB_API_VERSION = '2022-11-28'
const DEFAULT_GITLAB_BASE_URL = 'https://gitlab.com'
const DEFAULT_FILE_NAME = 'kanban-desktop.json'
const MAX_FILE_BYTES = 25 * 1024 * 1024
const CONFIG_FILE_NAME = 'sync-config.json'
const LEGACY_CONFIG_FILE_NAME = 'github-sync.json'
const DEFAULT_AUTO_SYNC_INTERVAL_MINUTES = 15
const MIN_AUTO_SYNC_INTERVAL_MINUTES = 1
const MAX_AUTO_SYNC_INTERVAL_MINUTES = 1440

type SyncDirection = 'push' | 'pull'

interface StoredProviderConfig {
  token?: string
  targetId: string
  fileName: string
  lastSyncAt: string | null
  lastSyncDirection: SyncDirection | null
}

interface StoredGitLabConfig extends StoredProviderConfig {
  baseUrl: string
}

interface StoredConfig {
  provider: SyncProvider
  github: StoredProviderConfig
  gitlab: StoredGitLabConfig
  autoSync: SyncAutoSyncConfig
}

interface PushOutcome {
  targetId: string
  url?: string
  updatedAt?: string
}

interface PullOutcome {
  data: string
  updatedAt?: string
  exportedAt?: string
}

class SyncApiError extends Error {
  readonly code: SyncErrorCode

  constructor(code: SyncErrorCode, message: string) {
    super(message)
    this.code = code
  }
}

function isNotFoundError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'ENOENT'
  )
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function encodeToken(token: string): string {
  try {
    if (safeStorage.isEncryptionAvailable()) {
      return `enc:${safeStorage.encryptString(token).toString('base64')}`
    }
  } catch (error) {
    console.warn('[sync] failed to encrypt token with safeStorage', error)
  }
  return `raw:${Buffer.from(token, 'utf8').toString('base64')}`
}

function decodeToken(stored: string | undefined): string | null {
  if (!stored) return null
  try {
    if (stored.startsWith('enc:')) {
      if (!safeStorage.isEncryptionAvailable()) return null
      return safeStorage.decryptString(Buffer.from(stored.slice(4), 'base64'))
    }
    if (stored.startsWith('raw:')) {
      return Buffer.from(stored.slice(4), 'base64').toString('utf8')
    }
    // Legacy plain value.
    return stored
  } catch (error) {
    console.warn('[sync] failed to decrypt token', error)
    return null
  }
}

function normalizeGistId(value: unknown): string {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  if (!trimmed) return ''
  const fromUrl = /gist\.github\.com\/(?:[^/]+\/)?([a-zA-Z0-9]+)/i.exec(trimmed)
  if (fromUrl?.[1]) return fromUrl[1]
  return /^[a-zA-Z0-9]+$/.test(trimmed) ? trimmed : ''
}

function normalizeSnippetId(value: unknown): string {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  if (!trimmed) return ''
  if (/^\d+$/.test(trimmed)) return trimmed
  const fromUrl = /snippets\/(\d+)/i.exec(trimmed)
  if (fromUrl?.[1]) return fromUrl[1]
  return ''
}

function sanitizeFileName(value: unknown): string {
  if (typeof value === 'string' && /^[\w.\- ]+\.json$/i.test(value)) return value
  return DEFAULT_FILE_NAME
}

function normalizeBaseUrl(value: unknown): string {
  if (typeof value !== 'string') return DEFAULT_GITLAB_BASE_URL
  const trimmed = value.trim()
  if (!trimmed) return DEFAULT_GITLAB_BASE_URL
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return DEFAULT_GITLAB_BASE_URL
    const pathname = url.pathname.replace(/\/+$/, '').replace(/\/api\/v4$/i, '')
    return `${url.origin}${pathname}`
  } catch {
    return DEFAULT_GITLAB_BASE_URL
  }
}

function defaultProviderConfig(): StoredProviderConfig {
  return {
    targetId: '',
    fileName: DEFAULT_FILE_NAME,
    lastSyncAt: null,
    lastSyncDirection: null
  }
}

function defaultAutoSyncConfig(): SyncAutoSyncConfig {
  return { enabled: false, intervalMinutes: DEFAULT_AUTO_SYNC_INTERVAL_MINUTES }
}

function normalizeIntervalMinutes(value: unknown): number {
  const num =
    typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : Number.NaN
  if (!Number.isFinite(num)) return DEFAULT_AUTO_SYNC_INTERVAL_MINUTES
  const rounded = Math.round(num)
  if (rounded < MIN_AUTO_SYNC_INTERVAL_MINUTES) return MIN_AUTO_SYNC_INTERVAL_MINUTES
  if (rounded > MAX_AUTO_SYNC_INTERVAL_MINUTES) return MAX_AUTO_SYNC_INTERVAL_MINUTES
  return rounded
}

function sanitizeAutoSyncConfig(raw: unknown): SyncAutoSyncConfig {
  if (!isRecord(raw)) return defaultAutoSyncConfig()
  return {
    enabled: raw.enabled === true,
    intervalMinutes: normalizeIntervalMinutes(raw.intervalMinutes)
  }
}

function defaultConfig(): StoredConfig {
  return {
    provider: 'github',
    github: defaultProviderConfig(),
    gitlab: { ...defaultProviderConfig(), baseUrl: DEFAULT_GITLAB_BASE_URL },
    autoSync: defaultAutoSyncConfig()
  }
}

function sanitizeDirection(value: unknown): SyncDirection | null {
  return value === 'push' || value === 'pull' ? value : null
}

function sanitizeProviderConfig(raw: unknown, normalizeTarget: (value: unknown) => string): StoredProviderConfig {
  if (!isRecord(raw)) return defaultProviderConfig()
  return {
    token: typeof raw.token === 'string' && raw.token !== '' ? raw.token : undefined,
    targetId: normalizeTarget(raw.targetId),
    fileName: sanitizeFileName(raw.fileName),
    lastSyncAt: typeof raw.lastSyncAt === 'string' && raw.lastSyncAt !== '' ? raw.lastSyncAt : null,
    lastSyncDirection: sanitizeDirection(raw.lastSyncDirection)
  }
}

function sanitizeStoredConfig(raw: unknown): StoredConfig {
  if (!isRecord(raw)) return defaultConfig()
  const provider: SyncProvider = raw.provider === 'gitlab' ? 'gitlab' : 'github'
  const github = sanitizeProviderConfig(raw.github, normalizeGistId)
  const gitlabBase = sanitizeProviderConfig(raw.gitlab, normalizeSnippetId)
  const baseUrl = isRecord(raw.gitlab) ? normalizeBaseUrl(raw.gitlab.baseUrl) : DEFAULT_GITLAB_BASE_URL
  return {
    provider,
    github,
    gitlab: { ...gitlabBase, baseUrl },
    autoSync: sanitizeAutoSyncConfig(raw.autoSync)
  }
}

/** Migrates the config file written by the GitHub-only sync implementation. */
function migrateLegacyConfig(raw: unknown): StoredConfig {
  const config = defaultConfig()
  if (!isRecord(raw)) return config
  config.provider = 'github'
  config.github = {
    token: typeof raw.token === 'string' && raw.token !== '' ? raw.token : undefined,
    targetId: normalizeGistId(raw.gistId),
    fileName: sanitizeFileName(raw.fileName),
    lastSyncAt: typeof raw.lastSyncAt === 'string' && raw.lastSyncAt !== '' ? raw.lastSyncAt : null,
    lastSyncDirection: sanitizeDirection(raw.lastSyncDirection)
  }
  return config
}

function toPublicProvider(config: StoredProviderConfig): SyncProviderConfig {
  return {
    hasToken: decodeToken(config.token) !== null,
    targetId: config.targetId,
    fileName: config.fileName,
    lastSyncAt: config.lastSyncAt,
    lastSyncDirection: config.lastSyncDirection
  }
}

function toPublicConfig(config: StoredConfig): SyncConfig {
  return {
    provider: config.provider,
    github: toPublicProvider(config.github),
    gitlab: { ...toPublicProvider(config.gitlab), baseUrl: config.gitlab.baseUrl },
    autoSync: config.autoSync
  }
}

function activeProviderConfig(config: StoredConfig): StoredProviderConfig {
  return config.provider === 'gitlab' ? config.gitlab : config.github
}

function extractErrorMessage(body: unknown, fallback: string): string {
  if (isRecord(body) && typeof body.message === 'string' && body.message) return body.message
  return fallback
}

async function readErrorBody(response: Awaited<ReturnType<typeof fetch>>): Promise<unknown> {
  try {
    return (await response.json()) as unknown
  } catch {
    return null
  }
}

function mapStatusToCode(status: number): SyncErrorCode | null {
  if (status === 401 || status === 403) return 'unauthorized'
  if (status === 404) return 'target_not_found'
  if (status === 413) return 'too_large'
  return null
}

function failure(
  provider: SyncProvider,
  error: unknown
): { ok: false; provider: SyncProvider; errorCode: SyncErrorCode; error: string } {
  if (error instanceof SyncApiError) {
    return { ok: false, provider, errorCode: error.code, error: error.message }
  }
  return { ok: false, provider, errorCode: 'unknown', error: errorMessage(error) }
}

async function githubRequest(
  path: string,
  token: string,
  init: { method?: string; body?: string } = {}
): Promise<unknown> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': GITHUB_API_VERSION,
    'User-Agent': 'kanban-desktop'
  }
  if (init.body !== undefined) headers['Content-Type'] = 'application/json'

  let response: Awaited<ReturnType<typeof fetch>>
  try {
    response = await fetch(`${GITHUB_API_BASE}${path}`, {
      method: init.method ?? 'GET',
      headers,
      body: init.body
    })
  } catch (error) {
    throw new SyncApiError('network', errorMessage(error))
  }

  if (!response.ok) {
    const body = await readErrorBody(response)
    const detail = extractErrorMessage(body, `GitHub API responded with ${response.status}`)
    throw new SyncApiError(mapStatusToCode(response.status) ?? 'unknown', detail)
  }

  try {
    return (await response.json()) as unknown
  } catch (error) {
    throw new SyncApiError('invalid_data', errorMessage(error))
  }
}

interface GistFile {
  content?: string
  truncated?: boolean
  raw_url?: string
}

interface GistResponse {
  id?: string
  html_url?: string
  updated_at?: string
  files?: Record<string, GistFile | null | undefined>
}

function asGist(value: unknown): GistResponse {
  return isRecord(value) ? (value as GistResponse) : {}
}

async function fetchRawText(url: string, headers: Record<string, string>, serviceName: string): Promise<string> {
  let response: Awaited<ReturnType<typeof fetch>>
  try {
    response = await fetch(url, { headers })
  } catch (error) {
    throw new SyncApiError('network', errorMessage(error))
  }
  if (!response.ok) {
    throw new SyncApiError(
      mapStatusToCode(response.status) ?? 'unknown',
      `${serviceName} raw file responded with ${response.status}`
    )
  }
  return response.text()
}

async function pushGitHub(
  config: StoredProviderConfig,
  token: string,
  payload: string
): Promise<PushOutcome> {
  let gist: GistResponse
  let targetId = config.targetId
  if (targetId) {
    gist = asGist(
      await githubRequest(`/gists/${targetId}`, token, {
        method: 'PATCH',
        body: JSON.stringify({ files: { [config.fileName]: { content: payload } } })
      })
    )
  } else {
    gist = asGist(
      await githubRequest('/gists', token, {
        method: 'POST',
        body: JSON.stringify({
          description: 'Kanban Desktop backup',
          public: false,
          files: { [config.fileName]: { content: payload } }
        })
      })
    )
    const createdId = typeof gist.id === 'string' ? gist.id : ''
    if (!createdId) {
      throw new SyncApiError('invalid_data', 'GitHub did not return a gist id')
    }
    targetId = createdId
  }

  return {
    targetId,
    url: typeof gist.html_url === 'string' ? gist.html_url : undefined,
    updatedAt: typeof gist.updated_at === 'string' ? gist.updated_at : undefined
  }
}

async function pullGitHub(
  config: StoredProviderConfig,
  token: string
): Promise<PullOutcome> {
  const gist = asGist(await githubRequest(`/gists/${config.targetId}`, token))
  const file = gist.files?.[config.fileName] ?? undefined
  if (!file) {
    throw new SyncApiError('empty', `Gist has no ${config.fileName} file`)
  }

  let content = file.content ?? ''
  if (file.truncated && file.raw_url) {
    content = await fetchRawText(
      file.raw_url,
      { Authorization: `Bearer ${token}`, 'User-Agent': 'kanban-desktop' },
      'GitHub'
    )
  }

  return {
    data: content,
    updatedAt: typeof gist.updated_at === 'string' ? gist.updated_at : undefined
  }
}

interface GitLabSnippetFile {
  path?: string
  raw_url?: string
}

interface GitLabSnippetResponse {
  id?: number | string
  web_url?: string
  updated_at?: string
  files?: GitLabSnippetFile[]
}

function asSnippet(value: unknown): GitLabSnippetResponse {
  return isRecord(value) ? (value as GitLabSnippetResponse) : {}
}

async function gitlabRequest(
  baseUrl: string,
  path: string,
  token: string,
  init: { method?: string; body?: string } = {}
): Promise<unknown> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'PRIVATE-TOKEN': token,
    'User-Agent': 'kanban-desktop'
  }
  if (init.body !== undefined) headers['Content-Type'] = 'application/json'

  let response: Awaited<ReturnType<typeof fetch>>
  try {
    response = await fetch(`${baseUrl}/api/v4${path}`, {
      method: init.method ?? 'GET',
      headers,
      body: init.body
    })
  } catch (error) {
    throw new SyncApiError('network', errorMessage(error))
  }

  if (!response.ok) {
    const body = await readErrorBody(response)
    const detail = extractErrorMessage(body, `GitLab API responded with ${response.status}`)
    throw new SyncApiError(mapStatusToCode(response.status) ?? 'unknown', detail)
  }

  try {
    return (await response.json()) as unknown
  } catch (error) {
    throw new SyncApiError('invalid_data', errorMessage(error))
  }
}

async function pushGitLab(
  config: StoredGitLabConfig,
  token: string,
  payload: string
): Promise<PushOutcome> {
  let snippet: GitLabSnippetResponse
  let targetId = config.targetId
  if (targetId) {
    snippet = asSnippet(
      await gitlabRequest(config.baseUrl, `/snippets/${targetId}`, token, {
        method: 'PUT',
        body: JSON.stringify({ content: payload, file_name: config.fileName })
      })
    )
  } else {
    snippet = asSnippet(
      await gitlabRequest(config.baseUrl, '/snippets', token, {
        method: 'POST',
        body: JSON.stringify({
          title: 'Kanban Desktop backup',
          file_name: config.fileName,
          content: payload,
          visibility: 'private'
        })
      })
    )
    const createdId =
      typeof snippet.id === 'number' || typeof snippet.id === 'string' ? String(snippet.id) : ''
    if (!createdId) {
      throw new SyncApiError('invalid_data', 'GitLab did not return a snippet id')
    }
    targetId = createdId
  }

  return {
    targetId,
    url: typeof snippet.web_url === 'string' ? snippet.web_url : undefined,
    updatedAt: typeof snippet.updated_at === 'string' ? snippet.updated_at : undefined
  }
}

async function pullGitLab(config: StoredGitLabConfig, token: string): Promise<PullOutcome> {
  const snippet = asSnippet(
    await gitlabRequest(config.baseUrl, `/snippets/${config.targetId}`, token)
  )
  const files = Array.isArray(snippet.files) ? snippet.files : []
  const file =
    files.find((entry) => entry && entry.path === config.fileName) ??
    (files.length === 1 ? files[0] : undefined)
  if (!file) {
    throw new SyncApiError('empty', `Snippet has no ${config.fileName} file`)
  }

  let rawUrl = typeof file.raw_url === 'string' && file.raw_url ? file.raw_url : ''
  if (rawUrl && !/^https?:\/\//i.test(rawUrl)) {
    rawUrl = `${config.baseUrl}/${rawUrl.replace(/^\/+/, '')}`
  }
  if (!rawUrl) {
    rawUrl = `${config.baseUrl}/api/v4/snippets/${config.targetId}/raw`
  }

  const data = await fetchRawText(
    rawUrl,
    { 'PRIVATE-TOKEN': token, 'User-Agent': 'kanban-desktop' },
    'GitLab'
  )

  return {
    data,
    updatedAt: typeof snippet.updated_at === 'string' ? snippet.updated_at : undefined
  }
}

/**
 * Synchronizes application data through a private GitHub Gist or a GitLab
 * Snippet, depending on the provider the user selected in the settings.
 * Tokens never leave the main process and are encrypted with safeStorage
 * when the operating system supports it.
 */
export class SyncService {
  private readonly filePath: string
  private readonly legacyFilePath: string
  private config: StoredConfig | null = null
  private writeChain: Promise<void> = Promise.resolve()

  constructor(
    filePath = join(app.getPath('userData'), CONFIG_FILE_NAME),
    legacyFilePath = join(app.getPath('userData'), LEGACY_CONFIG_FILE_NAME)
  ) {
    this.filePath = filePath
    this.legacyFilePath = legacyFilePath
  }

  private async loadConfig(): Promise<StoredConfig> {
    if (this.config) return this.config
    try {
      const text = await fs.readFile(this.filePath, 'utf8')
      this.config = sanitizeStoredConfig(JSON.parse(text) as unknown)
    } catch (error) {
      if (isNotFoundError(error)) {
        this.config = await this.loadLegacyConfig()
      } else {
        console.warn('[sync] failed to read sync config', error)
        this.config = defaultConfig()
      }
    }
    return this.config
  }

  private async loadLegacyConfig(): Promise<StoredConfig> {
    try {
      const text = await fs.readFile(this.legacyFilePath, 'utf8')
      return migrateLegacyConfig(JSON.parse(text) as unknown)
    } catch (error) {
      if (!isNotFoundError(error)) {
        console.warn('[sync] failed to read legacy GitHub sync config', error)
      }
      return defaultConfig()
    }
  }

  private saveConfig(config: StoredConfig): Promise<void> {
    this.config = config
    const payload = JSON.stringify(config, null, 2)
    const task = this.writeChain.then(async () => {
      await fs.mkdir(dirname(this.filePath), { recursive: true })
      await fs.writeFile(this.filePath, payload, { encoding: 'utf8', mode: 0o600 })
    })
    this.writeChain = task.catch((error: unknown) => {
      console.error('[sync] failed to save sync config', error)
    })
    return task
  }

  async getConfig(): Promise<SyncConfig> {
    return toPublicConfig(await this.loadConfig())
  }

  async configure(input: SyncConfigureInput): Promise<SyncConfig> {
    const config = await this.loadConfig()
    if (input.provider === 'github' || input.provider === 'gitlab') {
      config.provider = input.provider
    }
    const provider = config.provider
    const target = activeProviderConfig(config)
    if (input.token === null) {
      target.token = undefined
    } else if (typeof input.token === 'string' && input.token.trim() !== '') {
      target.token = encodeToken(input.token.trim())
    }
    if (typeof input.targetId === 'string') {
      target.targetId =
        provider === 'github'
          ? normalizeGistId(input.targetId)
          : normalizeSnippetId(input.targetId)
    }
    if (typeof input.fileName === 'string') {
      const fileName = sanitizeFileName(input.fileName)
      if (fileName) target.fileName = fileName
    }
    if (provider === 'gitlab' && typeof input.baseUrl === 'string') {
      config.gitlab.baseUrl = normalizeBaseUrl(input.baseUrl)
    }
    if (input.autoSync) {
      if (typeof input.autoSync.enabled === 'boolean') {
        config.autoSync.enabled = input.autoSync.enabled
      }
      if (input.autoSync.intervalMinutes !== undefined) {
        config.autoSync.intervalMinutes = normalizeIntervalMinutes(input.autoSync.intervalMinutes)
      }
    }
    await this.saveConfig(config)
    return toPublicConfig(config)
  }

  async push(payload: string): Promise<SyncPushResult> {
    const config = await this.loadConfig()
    const provider = config.provider
    const providerConfig = activeProviderConfig(config)
    const token = decodeToken(providerConfig.token)
    if (!token) return { ok: false, provider, errorCode: 'token_required' }

    try {
      const outcome =
        provider === 'github'
          ? await pushGitHub(providerConfig, token, payload)
          : await pushGitLab(providerConfig as StoredGitLabConfig, token, payload)
      providerConfig.targetId = outcome.targetId
      const now = new Date().toISOString()
      providerConfig.lastSyncAt = now
      providerConfig.lastSyncDirection = 'push'
      await this.saveConfig(config)
      return {
        ok: true,
        provider,
        targetId: outcome.targetId,
        url: outcome.url,
        updatedAt: outcome.updatedAt ?? now
      }
    } catch (error) {
      return failure(provider, error)
    }
  }

  async pull(): Promise<SyncPullResult> {
    const config = await this.loadConfig()
    const provider = config.provider
    const providerConfig = activeProviderConfig(config)
    const token = decodeToken(providerConfig.token)
    if (!token) return { ok: false, provider, errorCode: 'token_required' }
    if (!providerConfig.targetId) return { ok: false, provider, errorCode: 'target_required' }

    try {
      const outcome =
        provider === 'github'
          ? await pullGitHub(providerConfig, token)
          : await pullGitLab(providerConfig as StoredGitLabConfig, token)
      if (!outcome.data.trim()) return { ok: false, provider, errorCode: 'empty' }
      if (Buffer.byteLength(outcome.data, 'utf8') > MAX_FILE_BYTES) {
        return { ok: false, provider, errorCode: 'too_large' }
      }

      let exportedAt: string | undefined
      try {
        const parsed: unknown = JSON.parse(outcome.data)
        if (isRecord(parsed) && typeof parsed.exportedAt === 'string') {
          exportedAt = parsed.exportedAt
        }
      } catch {
        return { ok: false, provider, errorCode: 'invalid_data' }
      }

      const now = new Date().toISOString()
      providerConfig.lastSyncAt = now
      providerConfig.lastSyncDirection = 'pull'
      await this.saveConfig(config)
      const updatedAt = outcome.updatedAt ?? now
      return {
        ok: true,
        provider,
        data: outcome.data,
        targetId: providerConfig.targetId,
        updatedAt,
        exportedAt
      }
    } catch (error) {
      return failure(provider, error)
    }
  }
}
