import { createContext, useContext } from 'react'
import type { CustomColors, ThemeMode } from './theme-types'

interface ThemeContextValue {
  themeMode: ThemeMode
  setThemeMode: (mode: ThemeMode) => void
  setCustomColors: (colors: CustomColors) => void
  customColors: CustomColors
}

export const ThemeContext = createContext<ThemeContextValue | undefined>(undefined)

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used within a CustomThemeProvider')
  }
  return context
}
