/** Event dispatched on `window` when the sync configuration in main changed. */
export const SYNC_CONFIG_CHANGED_EVENT = 'kanban:sync-config-changed'

export function notifySyncConfigChanged(): void {
  window.dispatchEvent(new Event(SYNC_CONFIG_CHANGED_EVENT))
}
