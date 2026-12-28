import { describe, expect, it } from 'vitest'
import { inDays, localIso, remaining, remainingShort, sortNotes, upcoming, withDue } from '../src/shared/due'
import type { NoteInfo } from '../src/shared/types'

const now = new Date(2026, 11, 23, 14, 0)
const at = (d: Date) => localIso(d)

describe('kalan süre', () => {
  it.each([
    [inDays(1, now), 'yarın'], [inDays(3, now), '3 gün kaldı'], [inDays(-2, now), '2 gün geçti'],
    [new Date(2026, 11, 23, 19, 0), '5 saat kaldı'], [new Date(2026, 11, 23, 13, 40), '20 dk geçti'],
    [new Date(2026, 11, 23, 14, 0), 'şimdi'], [inDays(30, now), '30 gün kaldı'],
  ])('%s', (d, s) => expect(remaining(at(d), now)).toBe(s))
  it('gece yarısını geçen kısa süre saat olarak yazılır', () =>
    expect(remaining(at(new Date(2026, 11, 24, 0, 30)), new Date(2026, 11, 23, 23, 30))).toBe('1 saat kaldı'))
})

it('erteleme: süren hatırlatmada başlangıç korunur, geçmişte ve bakılmışta sıfırlanır', () => {
  const from = at(inDays(-3, now)), due = at(inDays(5, now)), created = from
  expect(withDue({ created, from, due: at(inDays(1, now)) }, due, now)).toEqual({ created, from, due })
  expect(withDue({ created, from, due: at(inDays(-1, now)) }, due, now).from).toBe(at(now))
  expect(withDue({ created, from, due: at(inDays(1, now)), seen: at(now) }, due, now)).toEqual({ created, from: at(now), due })
  expect(withDue({ created, desc: 'x', from, due }, null, now)).toEqual({ created, desc: 'x' })
})

it('sıralama', () => {
  const n = (id: string, x: Partial<NoteInfo>): NoteInfo => ({ id, ws: 'w', title: id, kind: 'task', created: at(now), ...x })
  const r = sortNotes([n('tarihsiz', {}), n('uzak', { due: at(inDays(9, now)) }), n('bakıldı', { due: at(inDays(-9, now)), seen: at(now), created: at(inDays(-9, now)) }),
    n('geçti', { due: at(inDays(-1, now)) }), n('yakın', { due: at(inDays(1, now)) })])
  expect(r.map(x => x.id)).toEqual(['bakıldı', 'geçti', 'yakın', 'uzak', 'tarihsiz'])
})

it('sıralama seçenekleri ve yaklaşanlar', () => {
  const n = (id: string, d: number | null, c: number): NoteInfo => ({ id, ws: 'w', title: id, kind: 'task', created: at(inDays(c, now)), due: d === null ? undefined : at(inDays(d, now)) })
  const all = [n('çilek', 8, -1), n('dut', null, -4), n('armut', 1, -3), n('cevizli', -1, -2)]
  const ids = (k: Parameters<typeof sortNotes>[1]) => sortNotes(all, k).map(x => x.id).join()
  expect(ids('due-desc')).toBe('çilek,armut,cevizli,dut'); expect(ids('az')).toBe('armut,cevizli,çilek,dut'); expect(ids('old')).toBe('dut,armut,cevizli,çilek')
  expect(upcoming(all, now).map(g => `${g.label}:${g.notes.map(x => x.id)}`)).toEqual(['Geciken:cevizli', 'Yarın:armut', 'Daha sonra:çilek'])
})

it('kartta uzun süre kısalır', () => {
  const now = new Date(2026, 11, 24, 12), f = (n: number) => remainingShort(new Date(2026, 11, 24 + n, 12).toISOString(), now)
  expect([1, 3, 45, 46, 180, 364, 365, 800, -3, -100, -400].map(f)).toEqual(['yarın', '3 gün', '45 gün', '2 ay', '6 ay', '12 ay', '1 yıl', '2 yıl', '3 gün geçti', '3 ay geçti', '1 yıl geçti'])
})
