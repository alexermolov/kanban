import { Check, Monitor, Moon, Palette, Sun } from 'lucide-react'
import {
  ACCENT_COLORS,
  BOARD_BACKGROUNDS,
  DENSITY_OPTIONS,
  LANGUAGES,
  THEME_OPTIONS
} from '@shared/constants'
import type { ThemeMode } from '@shared/types'
import { useI18n } from '@renderer/i18n'
import { cx } from '@renderer/lib/cx'
import { useResolvedTheme } from '@renderer/hooks/useResolvedTheme'
import { useAppStore } from '@renderer/store/store'
import styles from './SettingsModal.module.css'

function ThemeIcon({ mode }: { mode: ThemeMode }) {
  if (mode === 'light') return <Sun size={15} />
  if (mode === 'dark') return <Moon size={15} />
  return <Monitor size={15} />
}

export function AppearanceSection() {
  const { t, themeLabel, densityLabel, backgroundLabel } = useI18n()
  const settings = useAppStore((state) => state.settings)
  const updateSettings = useAppStore((state) => state.updateSettings)
  const resolvedTheme = useResolvedTheme()

  return (
    <section className={styles.section}>
      <h3 className={styles.sectionTitle}>
        <Palette size={16} />
        <span>{t('settings.appearance')}</span>
      </h3>

      <div className={styles.field}>
        <span className={styles.fieldLabel}>{t('settings.theme')}</span>
        <div className={styles.segmented} role="group" aria-label={t('settings.themeGroup')}>
          {THEME_OPTIONS.map((option) => {
            const selected = settings.theme === option
            return (
              <button
                key={option}
                type="button"
                className={cx(styles.segment, selected && styles.segmentActive)}
                aria-pressed={selected}
                onClick={() => updateSettings({ theme: option })}
              >
                <ThemeIcon mode={option} />
                {themeLabel(option)}
              </button>
            )
          })}
        </div>
      </div>

      <div className={styles.field}>
        <span className={styles.fieldLabel}>{t('settings.language')}</span>
        <div className={styles.segmented} role="group" aria-label={t('settings.languageGroup')}>
          {LANGUAGES.map((lang) => {
            const selected = settings.language === lang
            return (
              <button
                key={lang}
                type="button"
                className={cx(styles.segment, selected && styles.segmentActive)}
                aria-pressed={selected}
                onClick={() => updateSettings({ language: lang })}
              >
                {t(lang === 'ru' ? 'language.ru' : 'language.en')}
              </button>
            )
          })}
        </div>
      </div>

      <div className={styles.field}>
        <span className={styles.fieldLabel}>{t('settings.accent')}</span>
        <div className={styles.swatches} role="group" aria-label={t('settings.accentGroup')}>
          {ACCENT_COLORS.map((color) => {
            const selected = settings.accent.toLowerCase() === color.toLowerCase()
            return (
              <button
                key={color}
                type="button"
                className={styles.swatch}
                style={{ background: color }}
                aria-label={t('settings.accentAria', { color })}
                aria-pressed={selected}
                title={color}
                onClick={() => updateSettings({ accent: color })}
              >
                {selected && <Check size={14} strokeWidth={3} />}
              </button>
            )
          })}
        </div>
      </div>

      <div className={styles.field}>
        <span className={styles.fieldLabel}>{t('settings.background')}</span>
        <div className={styles.backgrounds} role="group" aria-label={t('settings.backgroundGroup')}>
          {BOARD_BACKGROUNDS.map((def) => {
            const selected = settings.background === def.id
            const image = resolvedTheme === 'dark' ? def.dark : def.light
            return (
              <button
                key={def.id}
                type="button"
                className={cx(styles.backgroundTile, selected && styles.backgroundTileActive)}
                aria-pressed={selected}
                onClick={() => updateSettings({ background: def.id })}
              >
                <span
                  className={styles.backgroundPreview}
                  style={{
                    backgroundImage: image === 'transparent' ? undefined : image,
                    backgroundColor: resolvedTheme === 'dark' ? '#1b1e24' : '#f2f3f7'
                  }}
                  aria-hidden
                />
                <span className={styles.backgroundLabel}>
                  {backgroundLabel(def.id)}
                  {selected && <Check size={13} />}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div className={cx(styles.field, styles.lastField)}>
        <span className={styles.fieldLabel}>{t('settings.density')}</span>
        <div className={styles.segmented} role="group" aria-label={t('settings.densityGroup')}>
          {DENSITY_OPTIONS.map((option) => {
            const selected = settings.density === option
            return (
              <button
                key={option}
                type="button"
                className={cx(styles.segment, selected && styles.segmentActive)}
                aria-pressed={selected}
                onClick={() => updateSettings({ density: option })}
              >
                {densityLabel(option)}
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}