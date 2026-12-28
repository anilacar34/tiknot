import { readdirSync, readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { dateLabel, LEVELS, PRESETS, remaining, remainingShort, SORTS } from '../src/shared/due'
import { REPEATS } from '../src/shared/repeat'
import { EN, tr, useLang } from '../src/shared/i18n'

const files = ['src/main', 'src/shared', 'src/renderer/src'].flatMap(d => readdirSync(d).filter(f => /\.(ts|vue)$/.test(f)).map(f => `${d}/${f}`))
const used = files.flatMap(f => [...readFileSync(f, 'utf8').matchAll(/\b(?:tr|attempt)\('([^']+)'/g)].map(m => m[1]))

describe('İngilizce', () => {
  beforeAll(() => useLang(() => 'en'))
  afterAll(() => useLang(() => 'tr'))
  it('her metnin çevirisi var', () => {
    expect(used.length).toBeGreaterThan(100)
    expect([...used, ...LEVELS, ...PRESETS.map(p => p.label), ...SORTS.map(s => s[1]), ...REPEATS.flatMap(r => [r[1], r[2]])].filter(k => !EN[k])).toEqual([])
  })
  it('çeviriler aynı değişkenleri kullanır', () => {
    const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).filter(v => v !== 's').sort().join()
    expect(Object.entries(EN).filter(([k, v]) => vars(k) !== vars(v))).toEqual([])
  })
  it('süre, tarih ve çoğul', () => {
    const now = new Date(2026, 11, 24, 12), at = (n: number) => new Date(2026, 11, 24 + n, 12).toISOString()
    expect([remaining(at(3), now), remaining(at(-1), now), remaining(at(1), now)]).toEqual(['in 3 days', '1 day ago', 'tomorrow'])
    expect([remainingShort(at(90), now), remainingShort(at(-800), now)]).toEqual(['in 3 months', '2 years ago'])
    expect(dateLabel(at(0), now)).toBe('24 Dec'); expect(tr('{n} not eklendi', { n: 1 })).toBe('1 note added'); expect(tr('Bilinmeyen')).toBe('Bilinmeyen')
  })
})
