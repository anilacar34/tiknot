// @vitest-environment node
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { beforeEach, expect, it } from 'vitest'
import { Store } from '../src/main/store'
import { splitTitle } from '../src/shared/notefile'
import { tree } from '../src/shared/folders'
import { copyText, shortLink } from '../src/shared/link'
import { localIso } from '../src/shared/due'
import { nextDue } from '../src/shared/repeat'
import { mark } from '../src/shared/search'

let dir: string, s: Store, ws: string
const add = (title: string, x: { desc?: string; due?: string | null; body?: string; ws?: string } = {}) => s.create({ ws, title, desc: '', due: null, body: '', ...x })
const get = (id: string, st = s) => st.list().find(n => n.id === id)
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'pn-')); s = new Store(join(dir, 'a.db')); ws = s.workspaces()[0].id })

it('oluşturma, kısmi kaydetme, yeniden açma', () => {
  const id = add('  Fatura\n öde ', { desc: 'x', due: '2099-01-01T09:00:00+03:00', body: '*  garip   biçim\n' })
  s.save(id, { desc: 'yeni' })
  s.close(); s = new Store(join(dir, 'a.db'), dir)
  expect(get(id)).toMatchObject({ title: 'Fatura öde', desc: 'yeni', due: '2099-01-01T09:00:00+03:00', ws }); expect(s.body(id)).toBe('*  garip   biçim\n')
  s.setDone(id, true); expect(get(id)!.done).toBeTruthy(); s.setDone(id, false); expect(get(id)).toMatchObject({ done: undefined, due: '2099-01-01T09:00:00+03:00' })
  s.setDone(id, true); s.setDue(id, null); expect(get(id)!.done).toBeTruthy(); s.setDue(id, '2099-01-01T09:00:00+03:00'); expect(get(id)!.done).toBeUndefined(); s.setDue(id, null); expect(get(id)).toMatchObject({ due: undefined, from: undefined, desc: 'yeni' })
  expect(() => s.setDue(id, 'yarın')).toThrow(); expect(() => add('x', { ws: 'yok' })).toThrow(); expect(() => s.move(id, 'yok')).toThrow(); expect(get(id)!.ws).toBe(ws)
})
it('önem: sürüm 1 veritabanı ve yedeği yükseltilir', () => {
  const old = join(dir, 'v1.db'), d = new DatabaseSync(old)
  d.exec(`CREATE TABLE workspaces (id TEXT PRIMARY KEY, name TEXT NOT NULL, created TEXT NOT NULL, updated TEXT NOT NULL, deleted TEXT);
    CREATE TABLE notes (id TEXT PRIMARY KEY, ws TEXT NOT NULL REFERENCES workspaces(id), title TEXT NOT NULL, summary TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '',
    created TEXT NOT NULL, updated TEXT NOT NULL, start TEXT, due TEXT, seen TEXT, deleted TEXT); PRAGMA user_version = 1;
    INSERT INTO workspaces VALUES ('w', 'Genel', '2026-01-01', '2026-01-01', NULL);
    INSERT INTO notes VALUES ('n', 'w', 'Eski', '', 'gövde', '2026-01-01T09:00:00+03:00', '2026-01-01T06:00:00.000Z', NULL, NULL, NULL, NULL);`); d.close()
  expect(s.importFrom(old)).toMatchObject({ added: 1 }); expect(get('n')!.priority).toBeUndefined()
  let o = new Store(old, dir); expect(o.list()).toHaveLength(1); expect(o.workspaces()).toHaveLength(1); o.setPriority('n', 4); o.close(); o = new Store(old)
  expect(get('n', o)!.priority).toBe(4); expect(o.body('n')).toBe('gövde'); o.setPriority('n', 9); expect(get('n', o)!.priority).toBeUndefined()
  const f = join(dir, 'y.db'); o.setPriority('n', 3); o.exportTo(f); expect(s.importFrom(f)).toMatchObject({ updated: 1 }); expect(get('n')!.priority).toBe(3)
})
it('silme ve geri alma', () => {
  const b = add('biten iş'); s.setDone(b, true); expect(s.search('biten')).toEqual([]); expect(s.search('biten', true).map(h => h.id)).toEqual([b]); s.trash(b)
  const id = add('a'); s.trash(id); expect(s.list()).toEqual([]); expect(s.search('a')).toEqual([]); s.restore(id); expect(get(id)).toBeTruthy()
})
it('alanlar', () => {
  const b = s.addWorkspace(' İş '); expect(() => s.addWorkspace('iş')).toThrow(); expect(() => s.addWorkspace(' ')).toThrow()
  const id = add('n'); s.move(id, b)
  s.renameWorkspace(b, 'Ofis'); s.removeWorkspace(ws); expect(s.workspaces()).toEqual([{ id: b, name: 'Ofis' }]); expect(() => s.removeWorkspace(b)).toThrow()
  // dolu alan içindekilerle silinir; geri alınca yalnız birlikte silinenler döner
  const c = s.addWorkspace('Deneme'), x = add('x', { ws: c }), y = add('y', { ws: c }); s.trash(y)
  return new Promise(r => setTimeout(r, 5)).then(() => {
    s.removeWorkspace(c); expect(s.list().map(n => n.id)).toEqual([id]); s.restoreWorkspace(c); expect(s.list().map(n => n.id).sort()).toEqual([id, x].sort())
    s.removeWorkspace(c); s.addWorkspace('deneme'); expect(() => s.restoreWorkspace(c)).toThrow(/Bu adda/)
  })
})
it('eski .md klasörü bir kez alınır, dosyalar değişmez', () => {
  const old = join(dir, 'Notlar'); mkdirSync(join(old, 'Kişisel'), { recursive: true }); mkdirSync(join(old, '.git'))
  const a = '---\ncreated: 2026-01-01T10:00:00+03:00\ndesc: "açık: lama"\ndue: 2026-02-01T09:00:00+03:00\nseen: 2026-02-02T09:00:00+03:00\n---\n\n# Baş **lık**\n\niçerik\n'
  writeFileSync(join(old, 'a.md'), a); writeFileSync(join(old, 'Kişisel/düz.md'), 'başlıksız'); writeFileSync(join(old, '.git/x.md'), 'x')
  const n = new Store(join(dir, 'b.db'), old), [x, y] = n.list().sort((p, q) => p.title.localeCompare(q.title, 'tr'))
  expect(n.workspaces().map(w => w.name)).toEqual(['Genel', 'Kişisel']); expect(n.list()).toHaveLength(2)
  expect(x).toMatchObject({ title: 'Baş lık', desc: 'açık: lama', created: '2026-01-01T10:00:00+03:00', seen: '2026-02-02T09:00:00+03:00' }); expect(n.body(x.id)).toBe('içerik\n')
  expect(y.title).toBe('düz'); expect(n.body(y.id)).toBe('başlıksız'); n.close()
  expect(new Store(join(dir, 'b.db'), old).list()).toHaveLength(2); expect(readFileSync(join(old, 'a.md'), 'utf8')).toBe(a)
})
it('dışarı aktar, içe aktar: birleştirir, silmez, yeniyi korur', async () => {
  const w2 = s.addWorkspace('İş'), a = add('a', { body: 'eski' }), b = add('b', { ws: w2, due: '2099-01-01T09:00:00+03:00' }), c = add('silinmiş'); s.trash(c)
  const f = join(dir, 'yedek.db'); writeFileSync(f, 'üzerine yazılacak'); s.exportTo(f)
  expect(readdirSync(dir).filter(x => x.startsWith('yedek'))).toEqual(['yedek.db'])
  const n = new Store(join(dir, 'yeni.db')); expect(n.importFrom(f)).toEqual({ added: 2, updated: 0, same: 0 })
  expect(n.workspaces().map(w => w.name)).toEqual(['Genel', 'İş']); expect(get(b, n)!.due).toBe('2099-01-01T09:00:00+03:00'); expect(n.importFrom(f)).toEqual({ added: 0, updated: 0, same: 2 })
  await new Promise(r => setTimeout(r, 5))
  s.save(a, { body: 'yeni' }); s.trash(b); expect(s.importFrom(f)).toEqual({ added: 1, updated: 0, same: 1 }); expect(s.body(a)).toBe('yeni'); expect(get(b)).toBeTruthy()
  s.exportTo(f); expect(n.importFrom(f)).toMatchObject({ updated: 1 }); expect(n.body(a)).toBe('yeni')
  writeFileSync(f, 'not a db'); expect(() => s.importFrom(f)).toThrow(); expect(s.list()).toHaveLength(2); expect(existsSync(`${f}.tmp`)).toBe(false)
})
it('arama Türkçe harfe takılmaz, başlık önce gelir', () => {
  const x = add('Toplantı', { body: '## Işık\n\nİstanbul **şubesi** için' }), y = add('Isik listesi')
  expect(s.search('ışık').map(h => h.id)).toEqual([y, x]); expect(s.search('istanbul SUBESI')[0].snippet).toContain('İstanbul şubesi'.slice(0, 8)); expect(s.search('toplanti yok')).toEqual([]); expect(s.search(' ')).toEqual([])
  expect(mark('Işık İŞ', 'isik is')).toEqual([{ t: 'Işık', hit: true }, { t: ' ', hit: false }, { t: 'İŞ', hit: true }])
})
it('başlık ayırma', () => {
  expect(splitTitle('# Baş #1\n\n\n- x\n')).toEqual({ title: 'Baş #1', rest: '- x\n' }); expect(splitTitle('## a')).toEqual({ title: null, rest: '## a' })
})
it('not / yapılacak: sürüm 3 yükseltmesi ve tür kuralları', () => {
  const a = add('düz'), b = add('önemli'), c = add('tarihli', { due: '2099-01-01T09:00:00+03:00' }), e = add('biten'); s.setPriority(b, 2); s.setDone(e, true); s.close()
  const f = join(dir, 'a.db'), d = new DatabaseSync(f); d.exec('DROP TABLE folders; ALTER TABLE notes DROP COLUMN kind; ALTER TABLE notes DROP COLUMN folder; ALTER TABLE notes DROP COLUMN link; ALTER TABLE notes DROP COLUMN repeat; ALTER TABLE notes DROP COLUMN pinned; PRAGMA user_version = 3'); d.close()
  s = new Store(f); expect([a, b, c, e].map(i => get(i)!.kind)).toEqual(['note', 'task', 'task', 'task'])
  s.setKind(b, 'note'); expect(get(b)!.kind).toBe('note'); expect(get(b)!.priority).toBeUndefined(); s.setKind(b, 'task'); expect(get(b)!.priority).toBe(2)
  s.setDue(a, '2099-01-01T09:00:00+03:00'); expect(get(a)!.kind).toBe('task'); s.setKind(e, 'note'); expect(s.search('biten')).toHaveLength(1); s.setPriority(e, 1); expect(get(e)).toMatchObject({ kind: 'task', done: undefined })
})
it('okundu: yalnız o alandaki geçmişler, sonrakiler etkilenmez', () => {
  const w = s.addWorkspace('B'), due = '2026-01-01T09:00:00+03:00', a = add('a', { due }), b = add('b', { due: '2099-01-01T09:00:00+03:00' }), c = add('c', { ws: w, due })
  expect(s.markRead(ws)).toBe(1); expect([a, b, c].map(i => !!get(i)!.seen)).toEqual([true, false, false]); expect(get(a)!.due).toBe(due); expect(s.markRead(ws)).toBe(0)
  s.setDue(a, '2099-01-01T09:00:00+03:00'); expect(get(a)!.seen).toBeUndefined()
})
it('klasörler', () => {
  const a = add('a'), b = add('b'), paths = () => s.folders().filter(f => f.ws === ws).map(f => f.path)
  s.setFolder(a, ' İş / api '); s.setFolder(b, 'iş'); expect([get(a)!.folder, get(b)!.folder]).toEqual(['İş/api', 'İş']); expect(paths()).toEqual(['İş', 'İş/api'])
  const rows = (shut: string[] = []) => tree(s.list(), s.folders(), ws, new Set(shut)).map(r => 'path' in r ? `${r.path}:${r.count}` : r.note.title); add('kök'); expect(rows()).toEqual(['İş:2', 'İş/api:1', 'a', 'b', 'kök']); expect(rows(['İş'])).toEqual(['İş:2', 'kök'])
  s.renameFolder(ws, 'İş', 'iş'); expect(paths()).toEqual(['iş', 'iş/api']); s.renameFolder(ws, 'iş', 'iş/x'); expect(get(a)!.folder).toBe('iş/x/api'); s.renameFolder(ws, 'iş/x', 'Ofis'); s.trash(b); s.removeFolder(ws, 'Ofis'); s.restore(b)
  expect([get(a)!.folder, get(b)!.folder]).toEqual(['api', undefined]); expect(paths()).toEqual(['api', 'iş']); expect(() => s.addFolder(ws, ' / ')).toThrow(); s.addFolder(ws, 'boş'); expect(paths()).toContain('boş')
  const w = s.addWorkspace('W'); s.move(a, w); expect(s.folders()).toContainEqual({ ws: w, path: 'api' })
})
it('seçerek dışarı aktarma: tür, klasör ve link korunur', () => {
  const w = s.addWorkspace('Boş'), a = add('a', { body: 'x' }), b = add('b', { due: '2099-01-01T09:00:00+03:00' }), f = join(dir, 'sec.db'); s.setFolder(a, 'iş/api'); s.addFolder(ws, 'başka'); s.setLink(a, 'jira.ornek.com/browse/PRJ-7')
  s.exportTo(f, [a]); let n = new Store(join(dir, 'n1.db')); expect(n.importFrom(f)).toMatchObject({ added: 1 }); expect(get(a, n)).toMatchObject({ kind: 'note', folder: 'iş/api', link: 'https://jira.ornek.com/browse/PRJ-7' }); expect(n.folders().map(x => x.path)).toEqual(['iş', 'iş/api']); expect(n.workspaces().map(x => x.name)).toEqual(['Genel'])
  s.exportTo(f); n = new Store(join(dir, 'n2.db')); n.importFrom(f); expect(n.folders()).toHaveLength(3); expect(n.workspaces()).toHaveLength(2); expect(get(b, n)!.kind).toBe('task'); expect(s.search('PRJ-7').map(h => h.id)).toEqual([a]); expect(w).toBeTruthy()
  expect(() => s.setLink(a, 'javascript:alert(1)')).toThrow(); s.setLink(a, ''); expect(get(a)!.link).toBeUndefined()
})
it('kısa link ve kopyalanacak metin', () => {
  expect(['https://a.atlassian.net/browse/PROJ-123', 'https://a.atlassian.net/jira/boards/1?selectedIssue=AB-9', 'https://www.ornek.com/', 'https://ornek.com/a/b?x=1'].map(shortLink)).toEqual(['PROJ-123', 'AB-9', 'ornek.com', 'ornek.com/…/b'])
  expect(copyText('giriş\n\n```bash\nls -la\n\npwd\n```\nson')).toBe('ls -la\n\npwd'); expect(copyText(' düz\n')).toBe('düz')
})
it('tekrar: tiklenince sıradaki tarihe geçer', () => {
  const id = add('fatura', { due: '2099-01-31T10:30:00+03:00' }), t = (x: string) => new Date(x).getTime(); s.setRepeat(id, 'month'); expect(get(id)!.repeat).toBe('month:31')
  s.setDone(id, true); expect(get(id)!.done).toBeUndefined(); expect(t(get(id)!.due!)).toBe(new Date(2099, 1, 28, new Date('2099-01-31T10:30:00+03:00').getHours(), 30).getTime())
  s.setDone(id, true); expect(new Date(get(id)!.due!).getDate()).toBe(31); s.setRepeat(id, null); s.setDone(id, true); expect(get(id)!.done).toBeTruthy()
  const n = add('not'); s.setRepeat(n, 'weekday', new Date(2026, 11, 25, 12)); expect(get(n)).toMatchObject({ kind: 'task', repeat: 'weekday' }); expect(new Date(get(n)!.due!).getDay()).toBe(1); s.setDue(n, null); expect(get(n)!.repeat).toBeUndefined()
  expect(() => s.setRepeat(n, 'saat')).toThrow()
  const f = join(dir, 'r.db'); s.setRepeat(n, 'week'); s.setPinned(n, true); s.exportTo(f); const o = new Store(join(dir, 'r2.db')); o.importFrom(f); expect(get(n, o)).toMatchObject({ repeat: 'week', pinned: true })
})
it('sıradaki tarih kaçırılanları atlar', () => {
  const now = new Date(2026, 11, 24, 12), due = localIso(new Date(2026, 10, 2, 9)), f = (r: string) => { const d = new Date(nextDue(due, r, now)); return [d.getMonth() + 1, d.getDate(), d.getHours()] }
  expect([f('day'), f('weekday'), f('week'), f('month:2')]).toEqual([[12, 25, 9], [12, 25, 9], [12, 28, 9], [1, 2, 9]])
})
it('çöp kutusu ve toplu işlemler', () => {
  const w = s.addWorkspace('Eski'), a = add('a', { ws: w }), b = add('b'), c = add('c'); s.removeWorkspace(w); s.bulk([b, c], 'trash')
  expect(s.trashed().map(t => [t.title, t.wsName, t.gone])).toEqual(expect.arrayContaining([['a', 'Eski', true], ['b', 'Genel', false], ['c', 'Genel', false]])); s.restore(a, ws); expect(get(a)!.ws).toBe(ws)
  s.purge([a, b]); expect(get(a)).toBeTruthy(); expect(s.trashed().map(t => t.id)).toEqual([c]); s.purge(null); expect(s.trashed()).toEqual([]); expect(s.list()).toHaveLength(1)
  const w2 = s.addWorkspace('Yeni'), x = add('x'); s.trash(x); s.restore(x, w2); expect(get(x)!.ws).toBe(w2); s.trash(x); s.restore(x); expect(get(x)!.ws).toBe(w2); s.trash(x); s.purge(null)
  const y = add('Işık', { body: 'gizli kelime' }); add('Işık canlı'); s.trash(y); expect([s.searchTrash('isik'), s.searchTrash('GİZLİ ışık'), s.searchTrash('yok')]).toEqual([[y], [y], []]); s.purge(null)
  const d = add('d'); expect(() => s.bulk([d, 'yok'], 'trash')).toThrow(); expect(get(d)).toBeTruthy(); s.bulk([a, d], 'folder', 'x/y'); expect(get(d)!.folder).toBe('x/y')
})
