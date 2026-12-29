import { contextBridge, ipcRenderer } from 'electron'
import { IPC, type KanbanApi } from '@shared/ipc'

let flushHandler: (() => Promise<void> | void) | null = null

ipcRenderer.on(IPC.FlushRequest, (_event, requestId: number) => {
  void (async () => {
    try {
      await flushHandler?.()
    } catch (error) {
      console.error('[preload] failed to flush state', error)
    } finally {
      ipcRenderer.send(IPC.FlushDone, requestId)
    }
  })()
})

const api: KanbanApi = {
  platform: process.platform,
  loadState: () => ipcRenderer.invoke(IPC.LoadState) as Promise<unknown>,
  saveState: (state: unknown) => ipcRenderer.invoke(IPC.SaveState, state) as Promise<void>,
  onFlushRequest: (handler) => {
    flushHandler = handler
  },
  exportData: (payload: string, suggestedName: string) =>
    ipcRenderer.invoke(IPC.ExportData, payload, suggestedName),
  importData: () => ipcRenderer.invoke(IPC.ImportData),
  openTextFile: (extensions) => ipcRenderer.invoke(IPC.ImportText, extensions),
  saveFile: (input) => ipcRenderer.invoke(IPC.SaveFile, input),
  notify: (input) => ipcRenderer.invoke(IPC.Notify, input) as Promise<void>,
  setWindowChrome: (chrome) => ipcRenderer.invoke(IPC.SetWindowChrome, chrome) as Promise<void>,
  getSyncConfig: () => ipcRenderer.invoke(IPC.GetSyncConfig),
  configureSync: (input) => ipcRenderer.invoke(IPC.ConfigureSync, input),
  pushSync: (payload: string) => ipcRenderer.invoke(IPC.PushSync, payload),
  pullSync: () => ipcRenderer.invoke(IPC.PullSync)
}

contextBridge.exposeInMainWorld('api', api)
