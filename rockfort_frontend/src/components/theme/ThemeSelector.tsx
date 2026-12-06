import { useState } from 'react'
import {
  Check,
  Circle,
  Flame,
  Leaf,
  Moon,
  Palette,
  Sun,
  Waves,
} from 'lucide-react'
import { useTheme } from '../../contexts/theme-context'
import type { ThemeMode } from '../../contexts/theme-types'
import ColorPicker from './ColorPicker'
import './theme-selector.css'

const themeOptions = [
  { mode: 'dark', name: 'Rockfort Navy', icon: Moon, color: '#398ae8' },
  { mode: 'light', name: 'Light', icon: Sun, color: '#2477d4' },
  { mode: 'blue', name: 'Ocean Blue', icon: Waves, color: '#2196f3' },
  { mode: 'green', name: 'Forest Green', icon: Leaf, color: '#43a47a' },
  { mode: 'purple', name: 'Royal Purple', icon: Palette, color: '#9b7bea' },
  { mode: 'orange', name: 'Sunset Orange', icon: Flame, color: '#e9924c' },
  { mode: 'black', name: 'Black', icon: Moon, color: '#171717' },
  { mode: 'white', name: 'White', icon: Circle, color: '#777777' },
] satisfies Array<{ mode: ThemeMode; name: string; icon: typeof Sun; color: string }>

export default function ThemeSelector() {
  const { themeMode, setThemeMode, setCustomColors } = useTheme()
  const [open, setOpen] = useState(false)

  return (
    <div className="theme-selector relative">
      <button
        type="button"
        aria-label="Change theme"
        aria-expanded={open}
        onClick={() => setOpen((isOpen) => !isOpen)}
        className="rounded-lg p-2 text-current transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-brand-primary"
      >
        <Palette size={19} />
      </button>
      {open && (
        <div className="theme-selector-menu" aria-label="Theme settings">
          <p className="theme-selector-heading">Appearance</p>
          <div className="theme-option-grid">
            {themeOptions.map(({ mode, name, icon: Icon, color }) => (
              <button
                key={mode}
                type="button"
                aria-pressed={themeMode === mode}
                onClick={() => {
                  setThemeMode(mode)
                  setOpen(false)
                }}
                className={`theme-option${themeMode === mode ? ' selected' : ''}`}
              >
                <Icon size={17} style={{ color }} />
                <span>{name}</span>
                {themeMode === mode && <Check size={15} className="theme-option-check" />}
              </button>
            ))}
          </div>
          <div className="theme-selector-divider" />
          <p className="theme-selector-heading">Accent colors</p>
          <ColorPicker
            currentTheme={themeMode}
            onThemeChange={(_mode, colors) => {
              setCustomColors(colors)
              setOpen(false)
            }}
          />
        </div>
      )}
    </div>
  )
}
