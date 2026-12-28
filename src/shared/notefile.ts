import { isMap, parseDocument } from 'yaml'
import type { NoteMeta } from './types'

const FM = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/
const KEYS = ['created', 'from', 'due', 'seen'] as const

function split(raw: string) {
  const text = raw.replace(/^\uFEFF/, '')
  const m = FM.exec(text)
  if (m) {
    const doc = parseDocument(m[1])
    if (!doc.errors.length && isMap(doc.contents)) return { doc, body: text.slice(m[0].length).replace(/^(?:\r?\n)+/, '') }
  }
  return { doc: null, body: text }
}

export function parseNote(raw: string): { meta: Partial<NoteMeta>; body: string } {
  const { doc, body } = split(raw)
  const meta: Partial<NoteMeta> = {}
  for (const k of KEYS) {
    const v = doc?.get(k)
    if (typeof v === 'string' && !Number.isNaN(Date.parse(v))) meta[k] = v
  }
  const desc = doc?.get('desc')
  if (typeof desc === 'string' && desc) meta.desc = desc
  return { meta, body }
}

/** Dosyanın başındaki "# Başlık" satırını gövdeden ayırır. */
export function splitTitle(body: string): { title: string | null; rest: string } {
  const m = /^#[ \t]+(.+?)(?:[ \t]+#+)?[ \t]*(?:\r?\n|$)/.exec(body)
  return m ? { title: m[1], rest: body.slice(m[0].length).replace(/^(?:[ \t]*\r?\n)+/, '') } : { title: null, rest: body }
}
export const plainTitle = (t: string) => t.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\*\*|__|~~|`/g, '').trim()

const words = (s: string) => s.replace(/&nbsp;/g, ' ').match(/[\p{L}\p{N}]+/gu) ?? []

/** Editörden geçince metinden kaybolan kelimeler; boşsa dosya güvenle düzenlenebilir. */
export function lostWords(before: string, after: string): string[] {
  const n = new Map<string, number>()
  for (const w of words(after)) n.set(w, (n.get(w) ?? 0) + 1)
  return words(before).filter(w => { const c = n.get(w) ?? 0; n.set(w, c - 1); return c <= 0 })
}

/** Düzenleyip kaydetmek dosyadan bir şey götürür mü? HTML yorumları da görünür metne dönüştüğü için sayılır. */
export const isLossy = (before: string, after: string) => after.includes('&lt;!--') || lostWords(before, after).length > 0
