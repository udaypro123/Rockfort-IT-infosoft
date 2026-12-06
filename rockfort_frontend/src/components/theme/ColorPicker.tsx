import type { ThemeMode } from '../../contexts/theme-types'
import { colorOptions } from './color-options'
import type { ColorOption } from './color-options'

interface ColorPickerProps {
  currentTheme: ThemeMode;
  onThemeChange: (theme: ThemeMode, colors: ColorOption) => void;
}

function ColorPicker({ currentTheme, onThemeChange }: ColorPickerProps) {
  return (
    <div className="theme-color-grid">
      {colorOptions.map((color) => (
        <button
          key={color.name}
          type="button"
          title={color.name}
          aria-label={`Use ${color.name} theme`}
          onClick={() => onThemeChange(currentTheme, color)}
          className="theme-color-swatch"
          style={{
            background: `linear-gradient(135deg, ${color.primary} 50%, ${color.secondary} 50%)`,
          }}
        />
      ))}
    </div>
  )
}

export default ColorPicker
