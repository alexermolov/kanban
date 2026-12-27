import { useEffect, useState } from 'react'
import { useAppStore } from '@renderer/store/store'

export type ResolvedTheme = 'light' | 'dark'

/** Resolves the `system` theme mode against the OS preference. */
export function useResolvedTheme(): ResolvedTheme {
  const mode = useAppStore((state) => state.settings.theme)
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia('(prefers-color-scheme: dark)').matches
  )

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const handleChange = (event: MediaQueryListEvent) => setSystemDark(event.matches)
    media.addEventListener('change', handleChange)
    return () => media.removeEventListener('change', handleChange)
  }, [])

  if (mode === 'system') return systemDark ? 'dark' : 'light'
  return mode
}
