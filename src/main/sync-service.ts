import { promises as fs } from 'node:fs'
import { dirname, join } from 'node:path'
import { app, net, safeStorage } from 'electron'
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
const LOG_BODY_PREVIEW_CHARS = 2000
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
  project: string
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

function normalizeProjectPath(value: unknown, baseUrl?: string): string {
  if (typeof value !== 'string') return ''
  let path = value.trim()
  if (!path) return ''
  if (/^https?:\/\//i.test(path)) {
    try {
      const url = new URL(path)
      path = url.pathname
      if (baseUrl) {
        const base = new URL(baseUrl)
        if (base.origin === url.origin) {
          const basePath = base.pathname.replace(/\/+$/, '')
          if (basePath && (path === basePath || path.startsWith(`${basePath}/`))) {
            path = path.slice(basePath.length)
          }
        }
      }
    } catch {
      return ''
    }
  }
  path = path.split(/[?#]/)[0] ?? ''
  path = path.replace(/\/-\/.*$/, '')
  path = path.replace(/\/api\/v4(?:\/.*)?$/i, '')
  path = path.replace(/\.git$/i, '')
  try {
    path = decodeURIComponent(path)
  } catch {
    // Keep the original path when it is not valid percent-encoding.
  }
  path = path.replace(/^\/+|\/+$/g, '').replace(/\/+/g, '/')
  if (!path) return ''
  const segments = path.split('/')
  if (segments.length < 2) return ''
  if (!segments.every((segment) => /^[^/\s?#]+$/.test(segment))) return ''
  return path
}

function extractProjectFromSnippetUrl(value: unknown, baseUrl?: string): string {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  if (!trimmed) return ''
  let path = trimmed
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed)
      path = url.pathname
      if (baseUrl) {
        const base = new URL(baseUrl)
        if (base.origin === url.origin) {
          const basePath = base.pathname.replace(/\/+$/, '')
          if (basePath && (path === basePath || path.startsWith(`${basePath}/`))) {
            path = path.slice(basePath.length)
          }
        }
      }
    } catch {
      return ''
    }
  }
  path = path.split(/[?#]/)[0] ?? ''
  const match =
    /^(.+?)\/-\/snippets\/\d+(?:\/|$)/i.exec(path) ??
    /^(.+?)\/snippets\/\d+(?:\/|$)/i.exec(path)
  if (!match?.[1]) return ''
  return normalizeProjectPath(match[1])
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
    gitlab: { ...defaultProviderConfig(), baseUrl: DEFAULT_GITLAB_BASE_URL, project: '' },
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
  const project = isRecord(raw.gitlab) ? normalizeProjectPath(raw.gitlab.project, baseUrl) : ''
  return {
    provider,
    github,
    gitlab: { ...gitlabBase, baseUrl, project },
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
    gitlab: {
      ...toPublicProvider(config.gitlab),
      baseUrl: config.gitlab.baseUrl,
      project: config.gitlab.project
    },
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

function redactHeaders(headers: Record<string, string>): Record<string, string> {
  const redacted: Record<string, string> = {}
  for (const [name, value] of Object.entries(headers)) {
    const lower = name.toLowerCase()
    redacted[name] =
      lower === 'authorization' || lower === 'private-token' || lower === 'cookie'
        ? '[redacted]'
        : value
  }
  return redacted
}

function previewBody(text: string): string {
  if (text.length <= LOG_BODY_PREVIEW_CHARS) return text
  return `${text.slice(0, LOG_BODY_PREVIEW_CHARS)}… (+${text.length - LOG_BODY_PREVIEW_CHARS} chars)`
}

function logRequest(
  service: string,
  method: string,
  url: string,
  headers: Record<string, string>,
  body?: string
): void {
  const bodyPart =
    body === undefined
      ? ''
      : ` bodyBytes=${Buffer.byteLength(body, 'utf8')} body=${previewBody(body)}`
  console.log(
    `[sync] ${service} request ${method} ${url} headers=${JSON.stringify(redactHeaders(headers))}${bodyPart}`
  )
}

function logResponse(
  service: string,
  method: string,
  url: string,
  response: Response,
  body: string
): void {
  const statusText = response.statusText ? ` ${response.statusText}` : ''
  console.log(
    `[sync] ${service} response ${method} ${url} status=${response.status}${statusText} ` +
      `bodyBytes=${Buffer.byteLength(body, 'utf8')} body=${previewBody(body)}`
  )
}

function parseJsonOrNull(text: string): unknown {
  try {
    return JSON.parse(text) as unknown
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

/**
 * Issues a request through Electron's Chromium network stack instead of Node's
 * bundled `fetch`. Chromium honours the OS certificate store and the system
 * proxy configuration, so corporate TLS chains (e.g. an internal root CA)
 * validate correctly. Node's `fetch` ships its own CA list and fails with
 * `SELF_SIGNED_CERT_IN_CHAIN` on such networks.
 */
function syncFetch(url: string, init: RequestInit): Promise<Response> {
  return net.fetch(url, init)
}

/** Turns a thrown network error into a user-facing message, surfacing TLS causes. */
function networkErrorMessage(error: unknown): string {
  const base = errorMessage(error)
  const cause =
    typeof error === 'object' && error !== null && 'cause' in error
      ? (error as { cause?: unknown }).cause
      : undefined
  const causeText = cause instanceof Error ? cause.message : ''
  const combined = `${base} ${causeText}`.toLowerCase()
  if (
    combined.includes('self_signed') ||
    combined.includes('certificate') ||
    combined.includes('cert_')
  ) {
    return `${base}${causeText ? ` (${causeText})` : ''}`
  }
  return base
}

async function githubRequest(
  path: string,
  token: string,
  init: { method?: string; body?: string } = {}
): Promise<unknown> {
  const method = init.method ?? 'GET'
  const url = `${GITHUB_API_BASE}${path}`
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': GITHUB_API_VERSION,
    'User-Agent': 'kanban-desktop'
  }
  if (init.body !== undefined) headers['Content-Type'] = 'application/json'
  logRequest('GitHub', method, url, headers, init.body)

  let response: Awaited<ReturnType<typeof syncFetch>>
  try {
    response = await syncFetch(url, {
      method,
      headers,
      body: init.body
    })
  } catch (error) {
    console.warn(`[sync] GitHub request failed ${method} ${url}`, networkErrorMessage(error))
    throw new SyncApiError('network', networkErrorMessage(error))
  }

  let bodyText: string
  try {
    bodyText = await response.text()
  } catch (error) {
    console.warn(`[sync] GitHub failed to read response body ${method} ${url}`, errorMessage(error))
    throw new SyncApiError('network', networkErrorMessage(error))
  }
  logResponse('GitHub', method, url, response, bodyText)

  if (!response.ok) {
    const body = parseJsonOrNull(bodyText)
    const detail = extractErrorMessage(body, `GitHub API responded with ${response.status}`)
    throw new SyncApiError(mapStatusToCode(response.status) ?? 'unknown', detail)
  }

  try {
    return JSON.parse(bodyText) as unknown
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
  logRequest(serviceName, 'GET', url, headers)
  let response: Awaited<ReturnType<typeof syncFetch>>
  try {
    response = await syncFetch(url, { headers })
  } catch (error) {
    console.warn(`[sync] ${serviceName} raw request failed GET ${url}`, networkErrorMessage(error))
    throw new SyncApiError('network', networkErrorMessage(error))
  }

  let text: string
  try {
    text = await response.text()
  } catch (error) {
    console.warn(`[sync] ${serviceName} failed to read raw response GET ${url}`, errorMessage(error))
    throw new SyncApiError('network', networkErrorMessage(error))
  }
  logResponse(serviceName, 'GET', url, response, text)

  if (!response.ok) {
    throw new SyncApiError(
      mapStatusToCode(response.status) ?? 'unknown',
      `${serviceName} raw file responded with ${response.status}`
    )
  }
  return text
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

interface GitLabSnippetResponse {
  id?: number | string
  web_url?: string
  updated_at?: string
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
  const method = init.method ?? 'GET'
  const url = `${baseUrl}/api/v4${path}`
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'PRIVATE-TOKEN': token,
    'User-Agent': 'kanban-desktop'
  }
  if (init.body !== undefined) headers['Content-Type'] = 'application/json'
  logRequest('GitLab', method, url, headers, init.body)

  let response: Awaited<ReturnType<typeof syncFetch>>
  try {
    response = await syncFetch(url, {
      method,
      headers,
      body: init.body
    })
  } catch (error) {
    console.warn(`[sync] GitLab request failed ${method} ${url}`, networkErrorMessage(error))
    throw new SyncApiError('network', networkErrorMessage(error))
  }

  let bodyText: string
  try {
    bodyText = await response.text()
  } catch (error) {
    console.warn(`[sync] GitLab failed to read response body ${method} ${url}`, errorMessage(error))
    throw new SyncApiError('network', networkErrorMessage(error))
  }
  logResponse('GitLab', method, url, response, bodyText)

  if (!response.ok) {
    const body = parseJsonOrNull(bodyText)
    const detail = extractErrorMessage(body, `GitLab API responded with ${response.status}`)
    throw new SyncApiError(mapStatusToCode(response.status) ?? 'unknown', detail)
  }

  try {
    return JSON.parse(bodyText) as unknown
  } catch (error) {
    throw new SyncApiError('invalid_data', errorMessage(error))
  }
}

function gitlabSnippetScope(config: StoredGitLabConfig): string {
  return config.project ? `/projects/${encodeURIComponent(config.project)}` : ''
}

async function pushGitLab(
  config: StoredGitLabConfig,
  token: string,
  payload: string
): Promise<PushOutcome> {
  const scope = gitlabSnippetScope(config)
  let snippet: GitLabSnippetResponse
  let targetId = config.targetId
  if (targetId) {
    snippet = asSnippet(
      await gitlabRequest(config.baseUrl, `${scope}/snippets/${targetId}`, token, {
        method: 'PUT',
        body: JSON.stringify({ content: payload, file_name: config.fileName })
      })
    )
  } else {
    snippet = asSnippet(
      await gitlabRequest(config.baseUrl, `${scope}/snippets`, token, {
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
  const scope = gitlabSnippetScope(config)
  const snippet = asSnippet(
    await gitlabRequest(config.baseUrl, `${scope}/snippets/${config.targetId}`, token)
  )

  // file.raw_url from the snippet API points at a Web UI path (/snippets/:id/raw/master/:file)
  // that requires session authentication and returns an HTML login page when accessed with
  // PRIVATE-TOKEN. Always use the API raw endpoint instead: it accepts PRIVATE-TOKEN directly.
  const rawUrl = `${config.baseUrl}/api/v4${scope}/snippets/${config.targetId}/raw`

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
    console.log(`[sync] loaded config from ${this.filePath}`, {
      provider: this.config.provider,
      githubTargetId: this.config.github.targetId,
      gitlabTargetId: this.config.gitlab.targetId,
      gitlabBaseUrl: this.config.gitlab.baseUrl,
      gitlabProject: this.config.gitlab.project,
      githubFileName: this.config.github.fileName,
      gitlabFileName: this.config.gitlab.fileName,
      autoSync: this.config.autoSync
    })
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
    if (provider === 'gitlab' && typeof input.baseUrl === 'string') {
      config.gitlab.baseUrl = normalizeBaseUrl(input.baseUrl)
    }
    if (provider === 'gitlab' && typeof input.project === 'string') {
      const project = normalizeProjectPath(input.project, config.gitlab.baseUrl)
      if (input.project.trim() !== '' && project === '') {
        console.warn(
          `[sync] gitlab project path was not recognized and stored as empty: ` +
            JSON.stringify(input.project)
        )
      }
      config.gitlab.project = project
    }
    if (typeof input.targetId === 'string') {
      const normalized =
        provider === 'github'
          ? normalizeGistId(input.targetId)
          : normalizeSnippetId(input.targetId)
      if (provider === 'gitlab' && !config.gitlab.project) {
        const inferredProject = extractProjectFromSnippetUrl(input.targetId, config.gitlab.baseUrl)
        if (inferredProject) {
          config.gitlab.project = inferredProject
          console.log('[sync] gitlab project inferred from snippet URL', inferredProject)
        }
      }
      if (input.targetId.trim() !== '' && normalized === '') {
        console.warn(
          `[sync] ${provider} target id/URL was not recognized and stored as empty: ` +
            JSON.stringify(input.targetId)
        )
      }
      target.targetId = normalized
    }
    if (typeof input.fileName === 'string') {
      const fileName = sanitizeFileName(input.fileName)
      if (fileName) target.fileName = fileName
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
    console.log('[sync] config saved', {
      provider: config.provider,
      targetId: activeProviderConfig(config).targetId,
      fileName: activeProviderConfig(config).fileName,
      ...(config.provider === 'gitlab'
        ? { baseUrl: config.gitlab.baseUrl, project: config.gitlab.project }
        : {}),
      hasToken: activeProviderConfig(config).token !== undefined,
      autoSync: config.autoSync
    })
    return toPublicConfig(config)
  }

  async push(payload: string): Promise<SyncPushResult> {
    const config = await this.loadConfig()
    const provider = config.provider
    const providerConfig = activeProviderConfig(config)
    const token = decodeToken(providerConfig.token)
    console.log('[sync] push started', {
      provider,
      targetId: providerConfig.targetId || '(empty — will create new storage)',
      fileName: providerConfig.fileName,
      ...(provider === 'gitlab'
        ? { baseUrl: config.gitlab.baseUrl, project: config.gitlab.project }
        : {}),
      payloadBytes: Buffer.byteLength(payload, 'utf8')
    })
    if (!token) {
      console.warn('[sync] push aborted: token is missing or could not be decrypted', provider)
      return { ok: false, provider, errorCode: 'token_required' }
    }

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
      console.log('[sync] push succeeded', {
        provider,
        targetId: outcome.targetId,
        url: outcome.url,
        updatedAt: outcome.updatedAt ?? now
      })
      return {
        ok: true,
        provider,
        targetId: outcome.targetId,
        url: outcome.url,
        updatedAt: outcome.updatedAt ?? now
      }
    } catch (error) {
      const result = failure(provider, error)
      console.warn('[sync] push failed', provider, result.errorCode, result.error)
      return result
    }
  }

  async pull(): Promise<SyncPullResult> {
    const config = await this.loadConfig()
    const provider = config.provider
    const providerConfig = activeProviderConfig(config)
    const token = decodeToken(providerConfig.token)
    console.log('[sync] pull started', {
      provider,
      targetId: providerConfig.targetId,
      fileName: providerConfig.fileName,
      ...(provider === 'gitlab'
        ? { baseUrl: config.gitlab.baseUrl, project: config.gitlab.project }
        : {})
    })
    if (!token) {
      console.warn('[sync] pull aborted: token is missing or could not be decrypted', provider)
      return { ok: false, provider, errorCode: 'token_required' }
    }
    if (!providerConfig.targetId) {
      console.warn('[sync] pull aborted: target id is empty', provider)
      return { ok: false, provider, errorCode: 'target_required' }
    }

    try {
      const outcome =
        provider === 'github'
          ? await pullGitHub(providerConfig, token)
          : await pullGitLab(providerConfig as StoredGitLabConfig, token)
      if (!outcome.data.trim()) {
        console.warn('[sync] pull failed: downloaded data is empty', provider)
        return { ok: false, provider, errorCode: 'empty' }
      }
      if (Buffer.byteLength(outcome.data, 'utf8') > MAX_FILE_BYTES) {
        console.warn('[sync] pull failed: downloaded data is too large', provider, {
          bytes: Buffer.byteLength(outcome.data, 'utf8')
        })
        return { ok: false, provider, errorCode: 'too_large' }
      }

      let exportedAt: string | undefined
      try {
        const parsed: unknown = JSON.parse(outcome.data)
        if (isRecord(parsed) && typeof parsed.exportedAt === 'string') {
          exportedAt = parsed.exportedAt
        }
      } catch {
        console.warn('[sync] pull failed: downloaded data is not valid JSON', provider)
        return { ok: false, provider, errorCode: 'invalid_data' }
      }

      const now = new Date().toISOString()
      providerConfig.lastSyncAt = now
      providerConfig.lastSyncDirection = 'pull'
      await this.saveConfig(config)
      const updatedAt = outcome.updatedAt ?? now
      console.log('[sync] pull succeeded', {
        provider,
        targetId: providerConfig.targetId,
        updatedAt,
        exportedAt,
        dataBytes: Buffer.byteLength(outcome.data, 'utf8')
      })
      return {
        ok: true,
        provider,
        data: outcome.data,
        targetId: providerConfig.targetId,
        updatedAt,
        exportedAt
      }
    } catch (error) {
      const result = failure(provider, error)
      console.warn('[sync] pull failed', provider, result.errorCode, result.error)
      return result
    }
  }
}
