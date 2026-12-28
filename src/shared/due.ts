import { locale, tr } from './i18n'
import type { NoteInfo, NoteMeta } from './types'

export const MIN = 60_000
export const HOUR = 60 * MIN
export const DAY = 24 * HOUR

const p2 = (n: number) => String(n).padStart(2, '0')
const ms = (iso: string) => new Date(iso).getTime()

/** Yerel saatli ISO metni: dosyada okununca anlaşılır. */
export function localIso(d: Date): string {
  const o = -d.getTimezoneOffset()
  const a = Math.abs(o)
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}` +
    `${o < 0 ? '-' : '+'}${p2(Math.floor(a / 60))}:${p2(a % 60)}`
}

/** Bugünden n takvim günü sonrası, saat 09:00. */
export function inDays(n: number, now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + n, 9)
}

export const PRESETS: { label: string; at: (now: Date) => Date }[] = [
  { label: '1 saat', at: now => new Date(now.getTime() + HOUR) },
  { label: 'Yarın', at: now => inDays(1, now) },
  { label: '3 gün', at: now => inDays(3, now) },
  { label: '1 hafta', at: now => inDays(7, now) },
  { label: '1 ay', at: now => inDays(30, now) },
]

/** Gösterilecek hatırlatma: okundu yapılmış geçmiş tarih de görünür, yalnızca uyarmaz. */
export const hasDue = (m: NoteMeta) => !!m.due && !m.done
export const isActive = (m: NoteMeta) => !!m.due && !m.seen && !m.done
export const isOverdue = (m: NoteMeta, now: Date) => isActive(m) && ms(m.due!) <= now.getTime()

const dayNo = (d: Date) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY)

const span = (n: number, unit: string, end: string) => tr(`{n} ${unit}${end && ` ${end}`}`, { n })

export function remaining(due: string, now: Date, left = 'kaldı'): string {
  const d = new Date(due)
  const diff = d.getTime() - now.getTime()
  const abs = Math.abs(diff)
  const past = diff <= 0
  const end = past ? 'geçti' : left
  const days = Math.abs(dayNo(d) - dayNo(now))
  if (days >= 1 && abs >= 12 * HOUR) return !past && days === 1 ? tr('yarın') : span(days, 'gün', end)
  if (abs >= HOUR) return span(Math.round(abs / HOUR), 'saat', end)
  if (abs < MIN) return past ? tr('şimdi') : tr('birazdan')
  return span(Math.round(abs / MIN), 'dk', end)
}

/** Kart için kısa hali: 45 günden sonrası ay, bir yıldan sonrası yıl. Tam gün sayısı ipucunda ve notun içinde. */
export function remainingShort(due: string, now: Date): string {
  const d = new Date(due), days = Math.abs(dayNo(d) - dayNo(now))
  if (days <= 45) return remaining(due, now, '')
  const end = d <= now ? 'geçti' : ''
  return days < 365 ? span(Math.round(days / 30.44), 'ay', end) : span(Math.round(days / 365.25), 'yıl', end)
}

export function dateLabel(iso: string, now: Date, time = false): string {
  const d = new Date(iso)
  return d.toLocaleString(locale(), {
    day: 'numeric', month: 'short',
    ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
    ...(time ? { hour: '2-digit', minute: '2-digit' } : {}),
  })
}

/** Yeni hedef: süren bir hatırlatma varsa çizginin başlangıcı korunur. */
export function withDue(m: NoteMeta, due: string | null, now: Date): NoteMeta {
  const rest = { ...m, from: undefined, due: undefined, seen: undefined, ...(!due && { repeat: undefined }) }
  if (!due) return rest
  const keep = isActive(m) && ms(m.due!) > now.getTime() && m.from
  return { ...rest, done: undefined, from: keep ? m.from : localIso(now), due }
}

export const LEVELS = ['Düşük', 'Orta', 'Yüksek', 'Kritik']

export const SORTS = [
  ['due-asc', 'Hatırlatma: yakından uzağa'], ['due-desc', 'Hatırlatma: uzaktan yakına'],
  ['prio', 'Önem: kritikten düşüğe'],
  ['new', 'Eklenme: yeniden eskiye'], ['old', 'Eklenme: eskiden yeniye'],
  ['az', 'Ad: A’dan Z’ye'], ['za', 'Ad: Z’den A’ya'],
] as const
export type SortKey = typeof SORTS[number][0]
/** Notlarda hatırlatma ve önem yok. */
export const NOTE_SORTS = SORTS.filter(([k]) => ['new', 'old', 'az', 'za'].includes(k))

/** Hatırlatmaya göre sıralarken hatırlatması olmayanlar her iki yönde de sonda kalır. */
export function sortNotes(notes: NoteInfo[], key: SortKey = 'due-asc'): NoteInfo[] {
  const newest = (a: NoteInfo, b: NoteInfo) => ms(b.created) - ms(a.created)
  const name = (a: NoteInfo, b: NoteInfo) => a.title.localeCompare(b.title, 'tr', { numeric: true })
  return [...notes].sort((a, b) => {
    if (key === 'az') return name(a, b)
    if (key === 'za') return name(b, a)
    if (key === 'new') return newest(a, b)
    if (key === 'old') return newest(b, a)
    if (key === 'prio' && a.priority !== b.priority) return (b.priority ?? 0) - (a.priority ?? 0)
    const x = hasDue(a), y = hasDue(b)
    if (x !== y) return x ? -1 : 1
    if (!x) return newest(a, b)
    return (ms(a.due!) - ms(b.due!)) * (key === 'due-desc' ? -1 : 1)
  })
}

/** Bekleyen hatırlatmalar, yakından uzağa ve gün gruplarıyla. */
export function upcoming(notes: NoteInfo[], now: Date): { label: string; notes: NoteInfo[] }[] {
  const names = ['Geciken', 'Bugün', 'Yarın', '7 gün içinde', 'Daha sonra']
  const groups = names.map(label => ({ label, notes: [] as NoteInfo[] }))
  for (const n of sortNotes(notes.filter(isActive))) {
    const d = dayNo(new Date(n.due!)) - dayNo(now)
    groups[isOverdue(n, now) ? 0 : d <= 0 ? 1 : d === 1 ? 2 : d <= 7 ? 3 : 4].notes.push(n)
  }
  return groups.filter(g => g.notes.length)
}
