const KEY = 'theme'

export type ThemeChoice = 'light' | 'dark' | null

export const getTheme = (): ThemeChoice => {
  try {
    const val = localStorage.getItem(KEY)
    return val === 'light' || val === 'dark' ? val : null
  } catch {
    return null
  }
}

export function applyTheme(t: ThemeChoice = getTheme()): void {
  const root = document.documentElement
  if (t) root.setAttribute('data-theme', t)
  else root.removeAttribute('data-theme')
}

export function setTheme(t: ThemeChoice): void {
  try {
    if (t) localStorage.setItem(KEY, t)
    else localStorage.removeItem(KEY)
  } catch {
    // ignore storage failures
  }
  applyTheme(t)
}
