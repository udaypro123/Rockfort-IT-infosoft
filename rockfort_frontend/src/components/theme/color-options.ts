import type { CustomColors } from '../../contexts/theme-types'

export interface ColorOption extends CustomColors {
  name: string
}

export const colorOptions: ColorOption[] = [
  { name: 'Rockfort Blue', primary: '#398ae8', secondary: '#58c3db', background: '#08101f' },
  { name: 'Ocean Blue', primary: '#2196f3', secondary: '#64b5f6', background: '#071a2d' },
  { name: 'Forest Green', primary: '#43a47a', secondary: '#8ac9a7', background: '#0c1c19' },
  { name: 'Royal Purple', primary: '#9b7bea', secondary: '#c4a8f3', background: '#171127' },
  { name: 'Sunset Orange', primary: '#e9924c', secondary: '#f5bc77', background: '#21170f' },
]
