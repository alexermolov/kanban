/// <reference types="vite/client" />
import type { KanbanApi } from '@shared/ipc'

declare global {
  interface Window {
    api: KanbanApi
  }
}

export {}
