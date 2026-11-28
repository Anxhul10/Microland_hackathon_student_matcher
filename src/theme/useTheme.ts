import { useCallback, useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'

// Keep in step with the inline script in index.html.
const STORAGE_KEY = 'theme'
const systemDark = () => matchMedia('(prefers-color-scheme: dark)')

function savedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

function initialTheme(): Theme {
  // index.html has already set this before React started.
  const current = document.documentElement.dataset.theme
  if (current === 'light' || current === 'dark') return current
  return savedTheme() ?? (systemDark().matches ? 'dark' : 'light')
}

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(initialTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  // Until the user picks a theme, follow the system setting as it changes.
  useEffect(() => {
    const query = systemDark()
    const onChange = (e: MediaQueryListEvent) => {
      if (savedTheme() === null) setThemeState(e.matches ? 'dark' : 'light')
    }
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  const setTheme = useCallback((next: Theme) => {
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Storage unavailable: the choice still applies until the app closes.
    }
    setThemeState(next)
  }, [])

  const toggle = useCallback(
    () => setTheme(theme === 'dark' ? 'light' : 'dark'),
    [theme, setTheme],
  )

  return { theme, setTheme, toggle }
}
