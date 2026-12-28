import { inDays, localIso } from './due'

/** Satırda 'day', 'weekday', 'week' veya 'month:31'. Aydaki gün saklanır ki 31'i şubatta 28'e düşünce martta 31'e dönsün. */
/** Kural, tam adı, menüdeki kısa adı. */
export const REPEATS = [['day', 'Her gün', 'Gün'], ['weekday', 'Hafta içi', 'Hafta içi'], ['week', 'Her hafta', 'Hafta'], ['month', 'Her ay', 'Ay']] as const
export type Rule = typeof REPEATS[number][0]
export const isRepeat = (v: unknown): v is string => typeof v === 'string' && /^(day|weekday|week|month:([1-9]|[12]\d|3[01]))$/.test(v)
export const ruleOf = (r?: string) => r?.split(':')[0] as Rule | undefined
export const repeatLabel = (r?: string) => REPEATS.find(x => x[0] === ruleOf(r))?.[1]

const lastDay = (y: number, m: number) => new Date(y, m + 1, 0).getDate()

/** Kuralı tarihe bağlar; tarih eski ayın son gününe sıkıştırılmışsa asıl gün korunur. */
export function bind(rule: string, due: string): string {
  if (ruleOf(rule) !== 'month') return rule
  const d = new Date(due), old = Number(rule.split(':')[1])
  return `month:${old && Math.min(old, lastDay(d.getFullYear(), d.getMonth())) === d.getDate() ? old : d.getDate()}`
}

/** Hatırlatması olmayana kural verilince ilk tarih: yarın 09:00, hafta içi ise ilk iş günü. */
export function firstDue(rule: string, now: Date): string {
  const d = inDays(1, now)
  while (ruleOf(rule) === 'weekday' && d.getDay() % 6 === 0) d.setDate(d.getDate() + 1)
  return localIso(d)
}

/** Sıradaki tarih: en az bir adım, her zaman şu andan sonra. Kaçırılanlar atlanır. */
export function nextDue(due: string, repeat: string, now: Date): string {
  const s = new Date(due), rule = ruleOf(repeat), day = Number(repeat.split(':')[1])
  const at = (y: number, m: number, d: number) => new Date(y, m, d, s.getHours(), s.getMinutes(), s.getSeconds())
  for (let i = 1; ; i++) {
    const y = s.getFullYear(), m = s.getMonth() + i
    const d = rule === 'month' ? at(y, m, Math.min(day, lastDay(y, m))) : at(y, s.getMonth(), s.getDate() + i * (rule === 'week' ? 7 : 1))
    if (d > now && !(rule === 'weekday' && d.getDay() % 6 === 0)) return localIso(d)
  }
}
