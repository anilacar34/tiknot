import { expect, it } from 'vitest'
import { nextAlert, prune } from '../src/main/reminders'
import type { NoteInfo } from '../src/shared/types'

const now = new Date('2026-12-23T12:00:00+03:00')
const n = (id: string, due?: string, seen?: string): NoteInfo => ({ id, ws: 'w', title: id, kind: 'task', created: '2026-12-01T09:00:00+03:00', due, seen })

it('bir hedef bir kez bildirilir, erteleyince yeniden', () => {
  const a = n('a', '2026-12-23T11:00:00+03:00')
  const r = nextAlert([a, n('ileri', '2026-12-24T11:00:00+03:00'), n('bakıldı', '2026-12-22T11:00:00+03:00', 'x'), n('yok'), { ...n('bitti', '2026-12-22T11:00:00+03:00'), done: 'x' }], new Set(), now)!
  expect(r).toMatchObject({ title: 'a', body: '1 saat geçti', open: 'a' })
  const done = new Set(r.keys)
  expect(nextAlert([a], done, now)).toBeNull()
  const later = { ...a, due: '2026-12-23T11:30:00+03:00' }
  expect(prune([later], done).size).toBe(0); expect(nextAlert([later], done, now)).not.toBeNull()
})
it('birikenler tek bildirimde', () => {
  const r = nextAlert([1, 2, 3, 4, 5].map(i => n(`n${i}`, `2026-12-2${i > 2 ? 2 : 1}T0${i}:00:00+03:00`)), new Set(), now)!
  expect(r.title).toBe('5 notun zamanı geldi'); expect(r.keys).toHaveLength(5); expect(r.body).toContain('+1 not daha'); expect(r.open).toBe('n5')
})
