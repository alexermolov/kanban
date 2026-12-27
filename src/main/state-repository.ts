import { promises as fs } from 'node:fs'
import { dirname, join } from 'node:path'
import { app } from 'electron'
import { isRecord } from '@shared/utils'

const FILE_VERSION = 1

function isNotFound(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as NodeJS.ErrnoException).code === 'ENOENT'
  )
}

/**
 * Persists application state as a single JSON file.
 * Writes are serialized and atomic (temp file + rename) so that a crash or a
 * concurrent save can never leave a half-written file behind.
 */
export class StateRepository {
  private readonly filePath: string
  private writeChain: Promise<void> = Promise.resolve()

  constructor(filePath = join(app.getPath('userData'), 'kanban-data.json')) {
    this.filePath = filePath
  }

  get path(): string {
    return this.filePath
  }

  async load(): Promise<unknown> {
    let text: string
    try {
      text = await fs.readFile(this.filePath, 'utf8')
    } catch (error) {
      if (isNotFound(error)) return null
      throw error
    }

    try {
      const parsed: unknown = JSON.parse(text)
      if (isRecord(parsed) && 'state' in parsed) return parsed.state
      return parsed
    } catch {
      await this.backupCorruptedFile()
      return null
    }
  }

  save(state: unknown): Promise<void> {
    const payload = JSON.stringify({
      version: FILE_VERSION,
      savedAt: new Date().toISOString(),
      state
    })
    const task = this.writeChain.then(() => this.writeAtomic(payload))
    // Keep the queue alive even if a single write fails.
    this.writeChain = task.catch((error: unknown) => {
      console.error('[state] failed to save', error)
    })
    return task
  }

  /** Resolves once every save queued so far has finished (or failed). */
  flush(): Promise<void> {
    return this.writeChain
  }

  private async writeAtomic(contents: string): Promise<void> {
    await fs.mkdir(dirname(this.filePath), { recursive: true })
    const tempPath = `${this.filePath}.tmp`
    await fs.writeFile(tempPath, contents, 'utf8')
    await fs.rename(tempPath, this.filePath)
  }

  private async backupCorruptedFile(): Promise<void> {
    const backupPath = `${this.filePath}.corrupt-${Date.now()}.bak`
    try {
      await fs.rename(this.filePath, backupPath)
      console.warn(`[state] corrupted state file was moved to ${backupPath}`)
    } catch (error) {
      console.warn('[state] failed to back up corrupted state file', error)
    }
  }
}
