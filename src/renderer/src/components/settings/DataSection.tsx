import { useState } from 'react'
import { Database, Download, Upload } from 'lucide-react'
import { createExportEnvelope, type ExportSelection } from '@shared/export-format'
import { useI18n } from '@renderer/i18n'
import { formatDateKey } from '@shared/utils'
import { parseImportedState } from '@shared/validation'
import { useAppStore } from '@renderer/store/store'
import { Button } from '@renderer/components/ui/Button'
import { ConfirmDialog } from '@renderer/components/ui/ConfirmDialog'
import { ExportDialog } from './ExportDialog'
import { StatusMessage } from './StatusMessage'
import styles from './SettingsModal.module.css'

interface StatusMessageState {
  kind: 'success' | 'error'
  text: string
}

interface PendingImport {
  parsed: NonNullable<ReturnType<typeof parseImportedState>>
  boards: number
  mindmaps: number
}

export function DataSection() {
  const { t, tc } = useI18n()
  const boards = useAppStore((state) => state.boards)
  const mindmaps = useAppStore((state) => state.mindmaps)

  const [message, setMessage] = useState<StatusMessageState | null>(null)
  const [busy, setBusy] = useState<'export' | 'import' | null>(null)
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null)
  const [exportOpen, setExportOpen] = useState(false)

  const handleExport = async (selection: ExportSelection) => {
    setExportOpen(false)
    setMessage(null)
    setBusy('export')
    try {
      const state = useAppStore.getState()
      const envelope = createExportEnvelope(
        {
          boards: state.boards,
          activeBoardId: state.activeBoardId,
          mindmaps: state.mindmaps,
          activeMindmapId: state.activeMindmapId,
          mode: state.mode,
          settings: state.settings
        },
        selection
      )
      const result = await window.api.exportData(
        JSON.stringify(envelope, null, 2),
        `kanban-${formatDateKey(new Date())}.json`
      )
      if (result.canceled) return
      if (result.ok && result.path) {
        setMessage({ kind: 'success', text: t('settings.exportSuccess', { path: result.path }) })
      } else {
        setMessage({ kind: 'error', text: result.error ?? t('settings.exportError') })
      }
    } catch (error) {
      setMessage({
        kind: 'error',
        text: error instanceof Error ? error.message : t('settings.exportError')
      })
    } finally {
      setBusy(null)
    }
  }

  const handleImport = async () => {
    setMessage(null)
    setBusy('import')
    try {
      const result = await window.api.importData()
      if (result.canceled) return
      if (!result.ok || typeof result.data !== 'string') {
        setMessage({ kind: 'error', text: result.error ?? t('settings.readError') })
        return
      }
      const parsed = parseImportedState(result.data)
      if (!parsed) {
        setMessage({ kind: 'error', text: t('settings.invalidImport') })
        return
      }
      setPendingImport({
        parsed,
        boards: parsed.boards.length,
        mindmaps: parsed.mindmaps.length
      })
    } catch (error) {
      setMessage({
        kind: 'error',
        text: error instanceof Error ? error.message : t('settings.importError')
      })
    } finally {
      setBusy(null)
    }
  }

  const confirmImport = () => {
    if (!pendingImport) return
    useAppStore.getState().importState(pendingImport.parsed)
    setPendingImport(null)
    setMessage({
      kind: 'success',
      text: t('settings.importSuccess', {
        boards: tc(pendingImport.boards, 'board'),
        mindmaps: tc(pendingImport.mindmaps, 'mindmap')
      })
    })
  }

  return (
    <>
      <section className={styles.section}>
        <h3 className={styles.sectionTitle}>
          <Database size={16} />
          <span>{t('settings.data')}</span>
        </h3>
        <div className={styles.dataActions}>
          <Button
            variant="secondary"
            icon={<Download size={15} />}
            disabled={busy !== null}
            onClick={() => setExportOpen(true)}
          >
            {t('settings.export')}
          </Button>
          <Button
            variant="secondary"
            icon={<Upload size={15} />}
            disabled={busy !== null}
            onClick={() => void handleImport()}
          >
            {t('settings.import')}
          </Button>
        </div>
        {message && <StatusMessage kind={message.kind} text={message.text} />}
        <p className={styles.hint}>{t('settings.dataHint')}</p>
      </section>

      <ConfirmDialog
        open={pendingImport !== null}
        title={t('confirm.import.title')}
        message={t('confirm.import.message', {
          boards: pendingImport?.boards ?? 0,
          mindmaps: pendingImport?.mindmaps ?? 0
        })}
        confirmLabel={t('settings.import')}
        danger={false}
        onConfirm={confirmImport}
        onCancel={() => setPendingImport(null)}
      />

      <ExportDialog
        open={exportOpen}
        boards={boards}
        mindmaps={mindmaps}
        onCancel={() => setExportOpen(false)}
        onConfirm={(selection) => void handleExport(selection)}
      />
    </>
  )
}