import type { Folder, NoteInfo } from './types'

export type Row = { path: string; name: string; depth: number; count: number; shut: boolean } | { note: NoteInfo; depth: number; /** Üstteki sabitlenenler bölümünde. */ pin?: boolean }
export const parent = (path: string) => path.split('/').slice(0, -1).join('/')
/** path, dir'in kendisi ya da içi mi? */
export const inDir = (path: string, dir: string) => path === dir || path.startsWith(`${dir}/`)
export const leaf = (path: string) => path.split('/').at(-1) ?? ''

/** Klasörler ada göre, her birinin altında önce alt klasörleri sonra notları; klasörsüz notlar en sonda. Notların sırası korunur. */
export function tree(notes: NoteInfo[], folders: Folder[], ws: string, shut: Set<string>): Row[] {
  const dirs = new Map<string, string[]>(), files = new Map<string, NoteInfo[]>()
  const push = <T>(m: Map<string, T[]>, k: string, v: T) => { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]) }
  for (const f of folders) if (f.ws === ws) push(dirs, parent(f.path), f.path)
  for (const n of notes) push(files, n.folder ?? '', n)
  const count = (p: string): number => (files.get(p)?.length ?? 0) + (dirs.get(p) ?? []).reduce((a, d) => a + count(d), 0)
  const walk = (p: string, depth: number): Row[] => [
    ...(dirs.get(p) ?? []).sort((a, b) => leaf(a).localeCompare(leaf(b), 'tr', { numeric: true })).flatMap(d => {
      const closed = shut.has(d)
      return [{ path: d, name: leaf(d), depth, count: count(d), shut: closed }, ...(closed ? [] : walk(d, depth + 1))]
    }),
    ...(files.get(p) ?? []).map(note => ({ note, depth })),
  ]
  return [...notes.filter(n => n.pinned).map(note => ({ note, depth: 0, pin: true })), ...walk('', 0)]
}
