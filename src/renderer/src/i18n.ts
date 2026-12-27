import { useMemo } from 'react'
import {
  backgroundLabel as backgroundLabelFor,
  countLabel,
  densityLabel as densityLabelFor,
  priorityLabel as priorityLabelFor,
  themeLabel as themeLabelFor,
  translate,
  type PluralKey,
  type TranslationKey,
  type TranslationParams
} from '@shared/i18n'
import type { BoardBackground, Density, Language, Priority, ThemeMode } from '@shared/types'
import { useAppStore } from '@renderer/store/store'

export interface I18n {
  language: Language
  t: (key: TranslationKey, params?: TranslationParams) => string
  /** Formats a count with a pluralized noun, e.g. `3 карточки` / `3 cards`. */
  tc: (count: number, key: PluralKey) => string
  priorityLabel: (priority: Priority) => string
  backgroundLabel: (background: BoardBackground) => string
  themeLabel: (theme: ThemeMode) => string
  densityLabel: (density: Density) => string
}

/** Localization helpers bound to the current interface language. */
export function useI18n(): I18n {
  const language = useAppStore((state) => state.settings.language)
  return useMemo<I18n>(
    () => ({
      language,
      t: (key, params) => translate(language, key, params),
      tc: (count, key) => countLabel(language, count, key),
      priorityLabel: (priority) => priorityLabelFor(language, priority),
      backgroundLabel: (background) => backgroundLabelFor(language, background),
      themeLabel: (theme) => themeLabelFor(language, theme),
      densityLabel: (density) => densityLabelFor(language, density)
    }),
    [language]
  )
}
