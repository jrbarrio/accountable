/** The themes to choose from. System is light or dark as the device is set. */
export const THEMES = [
  { id: 'light', name: 'Light' },
  { id: 'dark', name: 'Dark' },
  { id: 'system', name: 'System' },
] as const

export type Theme = (typeof THEMES)[number]['id']

/** The key the mode toggle used, so choices carry over. index.html reads it too. */
const SAVED_AS = 'accountable-mode'

const page = document.documentElement
const deviceInDarkMode = matchMedia('(prefers-color-scheme: dark)')

/** The theme in use. index.html puts the saved one on the page before anything is drawn. */
export const chosenTheme = (): Theme => THEMES.find(({ id }) => id === page.dataset.theme)?.id ?? 'light'

function showChosenTheme() {
  const theme = chosenTheme()
  const dark = theme === 'dark' || (theme === 'system' && deviceInDarkMode.matches)
  page.dataset.mode = dark ? 'dark' : 'light'
}

export function chooseTheme(theme: Theme) {
  page.dataset.theme = theme
  showChosenTheme()
  try {
    localStorage.setItem(SAVED_AS, theme)
  } catch {
    // Storage is blocked, so the choice lasts until a reload
  }
}

// Listening from when the app loads, so System follows the device on the sign-in screen too
deviceInDarkMode.addEventListener('change', showChosenTheme)
