import { expect, it } from 'vitest'
import { contrast, isTheme, SKINS } from '../src/shared/themes'

it('kimlikler tekil, bilinmeyen tema kabul edilmez', () => {
  expect(['light', 'dark'].map(m => SKINS.filter(s => s.mode === m).length)).toEqual([8, 12])
  expect(new Set(SKINS.map(s => s.id)).size).toBe(SKINS.length)
  expect(isTheme('system') && isTheme('oled')).toBe(true); expect(isTheme('yok')).toBe(false)
})
it.each(SKINS.filter(s => s.vars.bg).map(s => [s.name, s] as const))('%s okunur', (_, s) => {
  for (const on of [s.bg, s.side]) for (const v of ['ink', 'mut', 'faint', 'late', 'ok']) expect(contrast(s.vars[v], on), `${v} / ${on}`).toBeGreaterThanOrEqual(4.45)
})
