/** Temalar: 8 açık, 12 koyu. Açık ve Koyu'nun renkleri style.css'te; diğerleri buradaki az sayıda renkten türetilir. */
type Row = [id: string, name: string, mode: 'light' | 'dark', bg: string, side: string, ink: string, mut: string, acc: string, late: string, ok: string, kw: string, str: string, num: string, fn: string]
const ROWS: Row[] = [
  ['ck-cork', 'Kraft', 'light', '#fffcf7', '#f5efe6', '#2b211a', '#6b5847', '#8a5a33', '#c62828', '#1f8a4c', '#b8327c', '#2c7a3a', '#a35a08', '#2f64c4'],
  ['mint', 'Nane', 'light', '#fbfefc', '#eef6f1', '#1b3328', '#5f7b6c', '#11865b', '#c8463d', '#11865b', '#7a4fbf', '#9a5b12', '#11865b', '#0e6c79'],
  ['latte', 'Sis', 'light', '#eff1f5', '#e6e9ef', '#4c4f69', '#6c6f85', '#8839ef', '#d20f39', '#40a02b', '#8839ef', '#40a02b', '#fe640b', '#1e66f5'],
  ['white', 'Beyaz', 'light', '#ffffff', '#f5f6f8', '#1c2026', '#646c78', '#2f6fde', '#d1343f', '#1f8a4c', '#7c3aed', '#a1461f', '#0f7b6c', '#2a5bb8'],
  ['apricot', 'Kayısı', 'light', '#fffcf7', '#f7efe4', '#3a2f25', '#8a7664', '#e0682a', '#c8382f', '#4f8a2b', '#8b4f9e', '#4f7a2b', '#b4561a', '#9a4a14'],
  ['solarized-light', 'Solarized', 'light', '#fdf6e3', '#f2ebd6', '#3d4f55', '#7d8d8f', '#268bd2', '#dc322f', '#859900', '#cb4b16', '#2aa198', '#d33682', '#268bd2'],
  ['dawn', 'Şafak', 'light', '#faf4ed', '#f2e9e1', '#575279', '#797593', '#d7827e', '#b4637a', '#286983', '#907aa9', '#ea9d34', '#d7827e', '#286983'],
  ['ck-murdum', 'Mürdüm', 'dark', '#231821', '#191118', '#f1e6ee', '#a8919f', '#e78bb9', '#ff6b5e', '#4cc27d', '#f0a0cc', '#8fd19e', '#e6b673', '#8ab8f8'],
  ['ck-gece', 'Gece', 'dark', '#151c2c', '#0e1320', '#e4e9f5', '#8c97b0', '#7aa2ff', '#ff6b5e', '#4cc27d', '#f0a0cc', '#8fd19e', '#e6b673', '#8ab8f8'],
  ['oled', 'Siyah', 'dark', '#000000', '#0b0b0c', '#e8e8e8', '#8a8a8f', '#4cc2ff', '#ff5c5c', '#3ddc84', '#d59cff', '#ffb86b', '#8be59b', '#79c8ff'],
  ['graphite', 'Grafit', 'dark', '#17191e', '#1e2127', '#e3e6eb', '#8d95a1', '#5b9cff', '#f26a6a', '#3fb950', '#c39cff', '#e6a676', '#a5d6a7', '#8cc4ff'],
  ['walnut', 'Ceviz', 'dark', '#1f1a16', '#27211b', '#efe6da', '#a8978a', '#f0913f', '#e86a5a', '#9cc069', '#d6a0d8', '#a9c97a', '#e9876b', '#f2b36d'],
  ['midnight', 'Midnight', 'dark', '#1a1b26', '#16161e', '#c0caf5', '#7f87ad', '#7aa2f7', '#f7768e', '#9ece6a', '#bb9af7', '#9ece6a', '#ff9e64', '#7dcfff'],
  ['nord', 'Nord', 'dark', '#2e3440', '#292e39', '#e5e9f0', '#9aa3b5', '#88c0d0', '#bf616a', '#a3be8c', '#81a1c1', '#a3be8c', '#b48ead', '#8fbcbb'],
  ['dracula', 'Dracula', 'dark', '#282a36', '#21222c', '#f8f8f2', '#9aa0c0', '#bd93f9', '#ff5555', '#50fa7b', '#ff79c6', '#f1fa8c', '#bd93f9', '#8be9fd'],
  ['solarized-dark', 'Solarized koyu', 'dark', '#002b36', '#00232c', '#c5d1d1', '#7b9199', '#268bd2', '#dc322f', '#859900', '#cb4b16', '#2aa198', '#d33682', '#268bd2'],
  ['gruvbox', 'Gruvbox', 'dark', '#282828', '#1d2021', '#ebdbb2', '#a89984', '#fabd2f', '#fb4934', '#b8bb26', '#fe8019', '#b8bb26', '#d3869b', '#83a598'],
  ['mocha', 'Mocha', 'dark', '#1e1e2e', '#181825', '#cdd6f4', '#9399b2', '#cba6f7', '#f38ba8', '#a6e3a1', '#f5c2e7', '#a6e3a1', '#fab387', '#89b4fa'],
]

export interface Skin { id: string; name: string; mode: 'light' | 'dark'; bg: string; side: string; ink: string; acc: string; vars: Record<string, string> }

const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
const lum = (h: string) => { const [r, g, b] = rgb(h).map(v => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
export const contrast = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
const mix = (a: string, b: string, t: number) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('') }
/** Rengi, zeminde okunana kadar yazı rengine yaklaştırır. */
function readable(c: string, on: string, ink: string, min: number) {
  for (let t = 0; t < 1; t += 0.05) { const m = mix(c, ink, t); if (contrast(m, on) >= min) return m }
  return ink
}

export const SKINS: Skin[] = [
  { id: 'light', name: 'Açık', mode: 'light', bg: '#ffffff', side: '#f7f7f8', ink: '#2b2b2e', acc: '#7852ee', vars: {} },
  { id: 'dark', name: 'Koyu', mode: 'dark', bg: '#1f1f22', side: '#27272a', ink: '#dcdcdf', acc: '#a78bfa', vars: {} },
  ...ROWS.map(([id, name, mode, bg, side, ink, mut, acc, late, ok, kw, str, num, fn]): Skin => {
    const worst = contrast(ink, side) < contrast(ink, bg) ? side : bg // yazının en zor okunduğu zemin
    const r = (c: string, min: number) => readable(c, worst, ink, min)
    const tint = (n: number) => `color-mix(in srgb,${ink} ${n}%,transparent)`
    return { id, name, mode, bg, side, ink, acc: r(acc, 3.2), vars: {
      bg, side, ink, mut: r(mut, 5.4), faint: r(mut, 4.5), line: mix(bg, ink, 0.12), hov: tint(5), sel: tint(9), card: mix(bg, side, 0.55),
      acc: r(acc, 3.2), late: r(late, 4.5), ok: r(ok, 4.5), code: side, kw: r(kw, 4.5), str: r(str, 4.5), num: r(num, 4.5), fn: r(fn, 4.5),
      ...(mode === 'dark' ? { pop: mix(bg, ink, 0.07), raise: mix(bg, ink, 0.18) } : { pop: bg, raise: bg }),
    } }
  }),
]
export const VARS = Object.keys(SKINS[2].vars)
export const skin = (id: string) => SKINS.find(s => s.id === id) ?? SKINS[0]
export const isTheme = (id: unknown): id is string => id === 'system' || SKINS.some(s => s.id === id)
