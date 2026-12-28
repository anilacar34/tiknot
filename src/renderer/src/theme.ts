import { skin, VARS } from '../../shared/themes'
import type { Theme } from '../../shared/types'

export const systemDark = matchMedia('(prefers-color-scheme: dark)')
export function applyTheme(t: Theme) {
  const k = skin(t === 'system' ? (systemDark.matches ? 'dark' : 'light') : t), el = document.documentElement
  el.dataset.theme = k.mode; el.dataset.skin = k.id
  for (const v of VARS) k.vars[v] ? el.style.setProperty(`--${v}`, k.vars[v]) : el.style.removeProperty(`--${v}`)
}
