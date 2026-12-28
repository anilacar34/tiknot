import { isOverdue, remaining } from '../shared/due'
import { tr } from '../shared/i18n'
import type { NoteInfo } from '../shared/types'

export interface Alert { title: string; body: string; open: string; keys: string[] }

const key = (n: NoteInfo) => `${n.id}|${n.due}`

/** Bildirilecekleri tek bildirimde toplar. Bir hedef tarih yalnızca bir kez bildirilir. */
export function nextAlert(notes: NoteInfo[], done: Set<string>, now: Date): Alert | null {
  const due = notes.filter(n => isOverdue(n, now) && !done.has(key(n))).sort((a, b) => Date.parse(b.due!) - Date.parse(a.due!))
  if (!due.length) return null
  const keys = due.map(key)
  if (due.length === 1) return { title: due[0].title, body: due[0].desc || remaining(due[0].due!, now), open: due[0].id, keys }
  const names = due.slice(0, 4).map(n => n.title).join('\n')
  return { title: tr('{n} notun zamanı geldi', { n: due.length }), body: due.length > 4 ? `${names}\n${tr('+{n} not daha', { n: due.length - 4 })}` : names, open: due[0].id, keys }
}

/** Artık geçerli olmayan kayıtları atar ki liste büyümesin. */
export const prune = (notes: NoteInfo[], done: Set<string>) => {
  const live = new Set(notes.map(key))
  return new Set([...done].filter(k => live.has(k)))
}
