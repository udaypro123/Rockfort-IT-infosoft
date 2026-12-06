export type ThemeMode = 'light' | 'dark' | 'blue' | 'green' | 'purple' | 'orange' | 'black' | 'white'

export interface CustomColors {
  primary: string
  secondary: string
  background: string
}

export const themeColors: Record<ThemeMode, CustomColors> = {
  light: { primary: '#2477d4', secondary: '#58c3db', background: '#e7f4fc' },
  dark: { primary: '#398ae8', secondary: '#58c3db', background: '#08101f' },
  blue: { primary: '#2196f3', secondary: '#64b5f6', background: '#071a2d' },
  green: { primary: '#43a47a', secondary: '#8ac9a7', background: '#0c1c19' },
  purple: { primary: '#9b7bea', secondary: '#c4a8f3', background: '#171127' },
  orange: { primary: '#e9924c', secondary: '#f5bc77', background: '#21170f' },
  black: { primary: '#ffffff', secondary: '#c9c9c9', background: '#000000' },
  white: { primary: '#171717', secondary: '#555555', background: '#ffffff' },
}
