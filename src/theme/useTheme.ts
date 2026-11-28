import { useCallback, useEffect, useState } from 'react'
import { THEME_CHANGE_EVENT, getTheme, setTheme as saveTheme } from '../theme.ts'

export type Theme = 'light' | 'dark'

const systemDark = () => matchMedia('(prefers-color-scheme: dark)')

// The saved choice from src/theme.ts, or the system setting if there isn't one.
const resolveTheme = (): Theme =>
  getTheme() ?? (systemDark().matches ? 'dark' : 'light')

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(resolveTheme)

  // Follow the system setting, and changes made elsewhere (the Profile page).
  useEffect(() => {
    const sync = () => setThemeState(resolveTheme())
    const query = systemDark()
    query.addEventListener('change', sync)
    window.addEventListener(THEME_CHANGE_EVENT, sync)
    return () => {
      query.removeEventListener('change', sync)
      window.removeEventListener(THEME_CHANGE_EVENT, sync)
    }
  }, [])

  const setTheme = useCallback((next: Theme) => saveTheme(next), [])

  const toggle = useCallback(
    () => setTheme(theme === 'dark' ? 'light' : 'dark'),
    [theme, setTheme],
  )

  return { theme, setTheme, toggle }
}
