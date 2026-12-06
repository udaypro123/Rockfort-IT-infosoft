import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ThemeContext } from './theme-context'
import { themeColors } from './theme-types'
import type { CustomColors, ThemeMode } from './theme-types'

function isThemeMode(value: string | null): value is ThemeMode {
  return value !== null && Object.hasOwn(themeColors, value)
}

function loadCustomColors(themeMode: ThemeMode): CustomColors {
  const savedColors = localStorage.getItem('themeColors')
  if (!savedColors) return themeColors[themeMode]

  try {
    const colors: unknown = JSON.parse(savedColors)
    if (
      typeof colors === 'object' &&
      colors !== null &&
      'primary' in colors &&
      'secondary' in colors &&
      'background' in colors &&
      typeof colors.primary === 'string' &&
      typeof colors.secondary === 'string' &&
      typeof colors.background === 'string'
    ) {
      return colors as CustomColors
    }
  } catch {
    return themeColors[themeMode]
  }

  return themeColors[themeMode]
}

export function CustomThemeProvider({ children }: { children: ReactNode }) {
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    const savedMode = localStorage.getItem('themeMode')
    return isThemeMode(savedMode) ? savedMode : 'light'
  })
  const [customColors, setCustomColors] = useState<CustomColors>(() => loadCustomColors(themeMode))

  useEffect(() => {
    document.documentElement.dataset.theme = themeMode
    document.documentElement.classList.toggle(
      'dark',
      themeMode !== 'light' && themeMode !== 'white',
    )
    document.documentElement.style.setProperty('--brand-primary', customColors.primary)
    document.documentElement.style.setProperty('--brand-secondary', customColors.secondary)
    document.documentElement.style.setProperty('--brand-background', customColors.background)
    document.documentElement.style.setProperty('--blue-600', customColors.primary)
    document.documentElement.style.setProperty('--blue-500', customColors.primary)
    document.documentElement.style.setProperty('--blue-400', customColors.secondary)
    document.documentElement.style.setProperty('--cyan-400', customColors.secondary)
    localStorage.setItem('themeMode', themeMode)
    localStorage.setItem('themeColors', JSON.stringify(customColors))
  }, [customColors, themeMode])

  const value = useMemo(
    () => ({
      themeMode,
      setThemeMode: (mode: ThemeMode) => {
        setThemeMode(mode)
        setCustomColors(themeColors[mode])
      },
      setCustomColors,
      customColors,
    }),
    [customColors, themeMode],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
