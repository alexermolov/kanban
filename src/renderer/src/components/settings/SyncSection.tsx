import { GitBranch, Trash2, Upload, Download } from 'lucide-react'
import type { PersistedState } from '@shared/types'
import { useI18n } from '@renderer/i18n'
import { cx } from '@renderer/lib/cx'
import { useSyncSettings } from '@renderer/hooks/useSyncSettings'
import { Button } from '@renderer/components/ui/Button'
import { ConfirmDialog } from '@renderer/components/ui/ConfirmDialog'
import { Toggle } from '@renderer/components/ui/Toggle'
import { StatusMessage } from './StatusMessage'
import styles from './SettingsModal.module.css'

interface SyncSectionProps {
  open: boolean
  onRequestImport: (parsed: PersistedState) => void
}

export function SyncSection({ open, onRequestImport }: SyncSectionProps) {
  const { t } = useI18n()
  const {
    syncConfig,
    syncToken,
    setSyncToken,
    syncTargetId,
    setSyncTargetId,
    syncBaseUrl,
    setSyncBaseUrl,
    syncProject,
    setSyncProject,
    syncInterval,
    setSyncInterval,
    syncMessage,
    syncBusy,
    confirmPush,
    setConfirmPush,
    syncProvider,
    activeSyncConfig,
    lastSyncText,
    syncProviderLabel,
    handleSyncPush,
    performSyncPush,
    handleSyncPull,
    handleProviderChange,
    handleClearToken,
    handleClearTarget,
    handleAutoSyncToggle,
    commitAutoSyncInterval
  } = useSyncSettings({ open, onRequestImport })

  const tokenHint =
    syncProvider === 'github' ? 'sync.githubTokenHint' : 'sync.gitlabTokenHint'
  const tokenLabel = syncProvider === 'github' ? 'sync.githubToken' : 'sync.gitlabToken'

  return (
    <>
      <section className={styles.section}>
        <h3 className={styles.sectionTitle}>
          <GitBranch size={16} />
          <span>{t('sync.section')}</span>
        </h3>

        <div className={styles.field}>
          <span className={styles.fieldLabel}>{t('sync.provider')}</span>
          <div className={styles.segmented} role="group" aria-label={t('sync.provider')}>
            {(['github', 'gitlab'] as const).map((provider) => {
              const selected = syncProvider === provider
              return (
                <button
                  key={provider}
                  type="button"
                  className={cx(styles.segment, selected && styles.segmentActive)}
                  aria-pressed={selected}
                  disabled={syncBusy !== null || syncConfig === null}
                  onClick={() => void handleProviderChange(provider)}
                >
                  {syncProviderLabel(provider)}
                </button>
              )
            })}
          </div>
        </div>

        {syncProvider === 'gitlab' && (
          <div className={styles.field}>
            <label className={styles.fieldLabel} htmlFor="sync-base-url">
              {t('sync.gitlabUrl')}
            </label>
            <input
              id="sync-base-url"
              className={styles.input}
              type="url"
              spellCheck={false}
              value={syncBaseUrl}
              onChange={(event) => setSyncBaseUrl(event.target.value)}
              placeholder={t('sync.gitlabUrlPlaceholder')}
            />
            <p className={styles.hintCompact}>{t('sync.gitlabUrlHint')}</p>
          </div>
        )}

        {syncProvider === 'gitlab' && (
          <div className={styles.field}>
            <label className={styles.fieldLabel} htmlFor="sync-project">
              {t('sync.gitlabProject')}
            </label>
            <input
              id="sync-project"
              className={styles.input}
              type="text"
              spellCheck={false}
              value={syncProject}
              onChange={(event) => setSyncProject(event.target.value)}
              placeholder={t('sync.gitlabProjectPlaceholder')}
            />
            <p className={styles.hintCompact}>{t('sync.gitlabProjectHint')}</p>
          </div>
        )}

        <div className={styles.field}>
          <label className={styles.fieldLabel} htmlFor="sync-token">
            {t(tokenLabel)}
          </label>
          <input
            id="sync-token"
            className={styles.input}
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={syncToken}
            onChange={(event) => setSyncToken(event.target.value)}
            placeholder={
              activeSyncConfig?.hasToken
                ? t(
                    syncProvider === 'github'
                      ? 'sync.githubTokenSavedPlaceholder'
                      : 'sync.gitlabTokenSavedPlaceholder'
                  )
                : t(
                    syncProvider === 'github'
                      ? 'sync.githubTokenPlaceholder'
                      : 'sync.gitlabTokenPlaceholder'
                  )
            }
          />
          <p className={styles.hintCompact}>{t(tokenHint)}</p>
        </div>

        <div className={styles.field}>
          <label className={styles.fieldLabel} htmlFor="sync-target">
            {t(syncProvider === 'github' ? 'sync.githubTarget' : 'sync.gitlabTarget')}
          </label>
          <input
            id="sync-target"
            className={styles.input}
            type="text"
            spellCheck={false}
            value={syncTargetId}
            onChange={(event) => setSyncTargetId(event.target.value)}
            placeholder={t(
              syncProvider === 'github'
                ? 'sync.githubTargetPlaceholder'
                : 'sync.gitlabTargetPlaceholder'
            )}
          />
          <p className={styles.hintCompact}>
            {t(syncProvider === 'github' ? 'sync.githubTargetHint' : 'sync.gitlabTargetHint')}
          </p>
        </div>

        {(activeSyncConfig?.hasToken || activeSyncConfig?.targetId) && (
          <div className={styles.dataActions}>
            {activeSyncConfig?.hasToken && (
              <Button
                variant="ghost"
                size="sm"
                icon={<Trash2 size={14} />}
                disabled={syncBusy !== null}
                onClick={() => void handleClearToken()}
              >
                {t('sync.clearToken')}
              </Button>
            )}
            {activeSyncConfig?.targetId && (
              <Button
                variant="ghost"
                size="sm"
                icon={<Trash2 size={14} />}
                disabled={syncBusy !== null}
                onClick={() => void handleClearTarget()}
              >
                {t('sync.clearTarget')}
              </Button>
            )}
          </div>
        )}

        <div className={styles.dataActions}>
          <Button
            variant="secondary"
            icon={<Upload size={15} />}
            disabled={syncBusy !== null}
            onClick={handleSyncPush}
          >
            {t('sync.push')}
          </Button>
          <Button
            variant="secondary"
            icon={<Download size={15} />}
            disabled={syncBusy !== null}
            onClick={() => void handleSyncPull()}
          >
            {t('sync.pull')}
          </Button>
        </div>
        <p className={styles.syncStatus}>{lastSyncText}</p>
        {syncMessage && <StatusMessage kind={syncMessage.kind} text={syncMessage.text} />}

        <div className={cx(styles.toggleRow, styles.autoSyncRow)}>
          <div className={styles.toggleText}>
            <span className={styles.rowTitle}>{t('sync.autoSync')}</span>
            <span className={styles.rowHint}>{t('sync.autoSyncHint')}</span>
          </div>
          <Toggle
            checked={syncConfig?.autoSync.enabled ?? false}
            onChange={(checked) => void handleAutoSyncToggle(checked)}
            label={t('sync.autoSync')}
            disabled={syncBusy !== null || syncConfig === null}
          />
        </div>

        <div className={styles.field}>
          <label className={styles.fieldLabel} htmlFor="sync-interval">
            {t('sync.autoSyncInterval')}
          </label>
          <input
            id="sync-interval"
            className={styles.input}
            type="number"
            min={1}
            max={1440}
            step={1}
            value={syncInterval}
            disabled={!syncConfig?.autoSync.enabled || syncBusy !== null}
            onChange={(event) => setSyncInterval(event.target.value)}
            onBlur={() => void commitAutoSyncInterval()}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur()
            }}
          />
          <p className={styles.hintCompact}>{t('sync.autoSyncIntervalHint')}</p>
        </div>
      </section>

      <ConfirmDialog
        open={confirmPush}
        title={t('confirm.syncPush.title')}
        message={t('confirm.syncPush.message', {
          targetId: syncTargetId.trim() || activeSyncConfig?.targetId || '',
          provider: syncProviderLabel(syncProvider)
        })}
        confirmLabel={t('sync.push')}
        danger={false}
        onConfirm={() => void performSyncPush()}
        onCancel={() => setConfirmPush(false)}
      />
    </>
  )
}