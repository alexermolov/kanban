import { useEffect } from 'react'
import { useAppStore } from '@renderer/store/store'
import { useResolvedTheme, type ResolvedTheme } from './useResolvedTheme'

/**
 * Applies the resolved theme, accent color and density to the document root
 * and keeps native window chrome (title bar overlay) in sync.
 */
export function useTheme(): ResolvedTheme {
  const resolved = useResolvedTheme()
  const accent = useAppStore((state) => state.settings.accent)
  const density = useAppStore((state) => state.settings.density)

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = resolved
    root.dataset.density = density
    root.dataset.platform = window.api.platform
    root.style.setProperty('--accent', accent)

    const computed = getComputedStyle(root)
    const color = computed.getPropertyValue('--bg').trim()
    const symbolColor = computed.getPropertyValue('--text').trim()
    if (color && symbolColor) {
      void window.api
        .setWindowChrome({ theme: resolved, color, symbolColor })
        .catch((error: unknown) => console.warn('[theme] failed to update window chrome', error))
    }
  }, [resolved, accent, density])

  return resolved
}
