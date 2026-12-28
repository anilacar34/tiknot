import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { isOverdue, localIso, withDue } from '../shared/due'
import { bind, firstDue, isRepeat, nextDue, ruleOf } from '../shared/repeat'
import { tr } from '../shared/i18n'
import { inDir as within } from '../shared/folders'
import { parseNote, plainTitle, splitTitle } from '../shared/notefile'
import { fold, snippet, terms } from '../shared/search'
import type { BulkOp, Folder, Hit, ImportResult, Kind, NewNote, NoteInfo, NoteMeta, NotePatch, Trashed, Workspace } from '../shared/types'

// updated ve deleted ileride eşitleme için de gerekli: silinenler satır olarak kalır.
const SCHEMA = `
CREATE TABLE workspaces (id TEXT PRIMARY KEY, name TEXT NOT NULL, created TEXT NOT NULL, updated TEXT NOT NULL, deleted TEXT);
CREATE TABLE notes (
  id TEXT PRIMARY KEY, ws TEXT NOT NULL REFERENCES workspaces(id), title TEXT NOT NULL, summary TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '',
  created TEXT NOT NULL, updated TEXT NOT NULL, start TEXT, due TEXT, seen TEXT, deleted TEXT);
CREATE INDEX notes_ws ON notes(ws) WHERE deleted IS NULL;
PRAGMA user_version = 1;`

/** Sürüm 1'den sonrakiler sırayla uygulanır. */
const MIGRATIONS = ['ALTER TABLE notes ADD COLUMN priority INTEGER NOT NULL DEFAULT 0', 'ALTER TABLE notes ADD COLUMN done TEXT',
  // Sürüm 4: not / yapılacak ayrımı, klasör, link. Önemi, hatırlatması olan veya biten kayıt yapılacaktır.
  `ALTER TABLE notes ADD COLUMN kind TEXT NOT NULL DEFAULT 'note';
  ALTER TABLE notes ADD COLUMN folder TEXT NOT NULL DEFAULT '';
  ALTER TABLE notes ADD COLUMN link TEXT NOT NULL DEFAULT '';
  UPDATE notes SET kind = 'task' WHERE priority > 0 OR due IS NOT NULL OR done IS NOT NULL;
  CREATE TABLE folders (ws TEXT NOT NULL REFERENCES workspaces(id), path TEXT NOT NULL, PRIMARY KEY (ws, path));`,
  // Sürüm 5: tekrar ve sabitleme
  'ALTER TABLE notes ADD COLUMN repeat TEXT; ALTER TABLE notes ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0;']
const VERSION = 1 + MIGRATIONS.length

type Row = Record<'id' | 'ws' | 'title' | 'summary' | 'body' | 'created' | 'updated' | 'folder' | 'link', string> & Record<'start' | 'due' | 'seen' | 'done' | 'deleted' | 'repeat', string | null> & { priority: number; pinned: number; kind: Kind }
const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim()
const isDate = (v: unknown): v is string => typeof v === 'string' && !Number.isNaN(Date.parse(v))
const level = (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 4 ? v as number : 0
/** Yalnızca web adresi; başında http yoksa eklenir, geçersizse boş döner. */
const webLink = (v: unknown) => {
  const s = typeof v === 'string' ? v.trim() : ''
  if (!s) return ''
  try { const u = new URL(/^[a-z][a-z\d+.-]*:/i.test(s) && !/^[^/]*:\d/.test(s) ? s : `https://${s}`); return /^https?:$/.test(u.protocol) ? u.href : '' } catch { return '' }
}
const stamp = () => new Date().toISOString()

export class Store {
  private db: DatabaseSync

  /** legacyDir: ilk açılışta içeri alınacak eski .md klasörü; dosyalara dokunulmaz. */
  constructor(file: string, legacyDir?: string) {
    mkdirSync(dirname(file), { recursive: true })
    this.db = new DatabaseSync(file)
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000')
    const v = (this.db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version
    if (v > VERSION) throw new Error(tr('Bu not dosyası uygulamanın daha yeni bir sürümüyle oluşturulmuş.'))
    if (v < VERSION) this.tx(() => {
      if (v === 0) this.db.exec(SCHEMA)
      for (const m of MIGRATIONS.slice(Math.max(0, v - 1))) this.db.exec(m)
      this.db.exec(`PRAGMA user_version = ${VERSION}`)
      if (v > 0) return
      const main = this.addWorkspace(tr('Genel'))
      if (legacyDir && existsSync(legacyDir)) this.importLegacy(legacyDir, main)
    })
  }

  close() { this.db.close() }

  private tx<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE')
    try { const r = fn(); this.db.exec('COMMIT'); return r } catch (e) { this.db.exec('ROLLBACK'); throw e }
  }

  private row(id: string): Row {
    const r = this.db.prepare('SELECT * FROM notes WHERE id = ?').get(String(id)) as Row | undefined
    if (!r) throw new Error(tr('Not yok: {x}', { x: id }))
    return r
  }

  private put(r: Row) {
    this.db.prepare(`INSERT INTO notes (id, ws, title, summary, body, created, updated, start, due, seen, deleted, priority, done, kind, folder, link, repeat, pinned) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET ws=excluded.ws, title=excluded.title, summary=excluded.summary, body=excluded.body, created=excluded.created,
      updated=excluded.updated, start=excluded.start, due=excluded.due, seen=excluded.seen, deleted=excluded.deleted, priority=excluded.priority, done=excluded.done, kind=excluded.kind, folder=excluded.folder, link=excluded.link, repeat=excluded.repeat, pinned=excluded.pinned`)
      .run(r.id, r.ws, r.title, r.summary, r.body, r.created, r.updated, r.start, r.due, r.seen, r.deleted, r.priority, r.done, r.kind, r.folder, r.link, r.repeat, r.pinned)
    this.keepFolder(r.ws, r.folder)
  }

  private change(id: string, c: Partial<Row>) { this.put({ ...this.row(id), ...c, updated: stamp() }) }

  // Notlar
  list(): NoteInfo[] {
    return (this.db.prepare('SELECT id, ws, title, summary, created, start, due, seen, priority, done, kind, folder, link, repeat, pinned FROM notes WHERE deleted IS NULL').all() as Row[]).map(r => ({
      id: r.id, ws: r.ws, title: r.title, created: r.created, desc: r.summary || undefined, kind: r.kind, folder: r.folder || undefined, link: r.link || undefined, pinned: !!r.pinned || undefined,
      // Notta önem, hatırlatma ve tik yoktur; yeniden yapılacak olursa geri gelsin diye satırda durur.
      ...(r.kind === 'task' && { from: r.start ?? undefined, due: r.due ?? undefined, seen: r.seen ?? undefined, priority: r.priority || undefined, done: r.done ?? undefined, repeat: r.repeat ?? undefined }),
    }))
  }

  body(id: string): string { return this.row(id).body }

  create(n: NewNote, meta?: Partial<NoteMeta>, now = new Date()): string {
    if (!this.workspaces().some(w => w.id === n.ws)) throw new Error(tr('Çalışma alanı yok'))
    if (n.due !== null && !isDate(n.due)) throw new Error(tr('Geçersiz tarih'))
    const m: NoteMeta = meta ? { created: localIso(now), ...meta } : withDue({ created: localIso(now) }, n.due, now)
    if (n.repeat && !meta) { m.due ??= firstDue(n.repeat, now); m.from ??= localIso(now) }
    const repeat = m.due && n.repeat ? bind(n.repeat, m.due) : null
    const id = randomUUID(), priority = level(n.priority)
    const kind: Kind = priority || m.due || n.kind === 'task' ? 'task' : 'note'
    this.put({ id, ws: n.ws, title: oneLine(n.title) || tr('Adsız not'), summary: oneLine(n.desc), body: n.body, created: m.created, updated: stamp(), start: m.from ?? null, due: m.due ?? null, seen: m.seen ?? null, deleted: null, priority, done: null, kind, folder: this.folderPath(n.ws, n.folder), link: webLink(n.link), repeat: isRepeat(repeat) ? repeat : null, pinned: 0 })
    return id
  }

  save(id: string, p: NotePatch) {
    this.change(id, {
      ...(p.title !== undefined && { title: oneLine(p.title) || tr('Adsız not') }),
      ...(p.desc !== undefined && { summary: oneLine(p.desc) }),
      ...(p.body !== undefined && { body: p.body }),
    })
  }

  setDue(id: string, due: string | null, now = new Date()) {
    if (due !== null && !isDate(due)) throw new Error(tr('Geçersiz tarih'))
    const r = this.row(id)
    const m = withDue({ created: r.created, from: r.start ?? undefined, due: r.due ?? undefined, seen: r.seen ?? undefined }, due, now)
    this.change(id, { start: m.from ?? null, due: m.due ?? null, seen: null, repeat: due && r.repeat ? bind(r.repeat, due) : null, ...(due && { done: null, kind: 'task' }) })
  }

  setPriority(id: string, l: number) { this.change(id, { priority: level(l), ...(level(l) && this.row(id).kind === 'note' && { kind: 'task' as const, done: null }) }) }
  /** Tekrarlayan kayıt bitmez, sıradaki tarihe geçer. */
  setDone(id: string, on: boolean, now = new Date()) {
    const r = this.row(id)
    if (on && r.kind === 'task' && r.repeat && r.due && !r.done) return this.change(id, { due: nextDue(r.due, r.repeat, now), start: localIso(now), seen: null })
    this.change(id, { done: on ? localIso(new Date()) : null, ...(on && { kind: 'task' as const }) })
  }

  setRepeat(id: string, rule: string | null, now = new Date()) {
    if (!rule) return this.change(id, { repeat: null })
    const r = this.row(id), due = (r.kind === 'task' && r.due) || firstDue(rule, now), repeat = bind(ruleOf(rule)!, due)
    if (!isRepeat(repeat)) throw new Error('Geçersiz tekrar')
    if (due !== r.due || r.kind !== 'task' || r.done) this.setDue(id, due, now)
    this.change(id, { repeat })
  }

  setPinned(id: string, on: boolean) { this.change(id, { pinned: on ? 1 : 0 }) }
  setKind(id: string, kind: Kind) { this.change(id, { kind: kind === 'task' ? 'task' : 'note' }) }
  setFolder(id: string, path: string) { this.change(id, { folder: this.folderPath(this.row(id).ws, path) }) }
  setLink(id: string, link: string) {
    const l = webLink(link)
    if (link && !l) throw new Error(tr('Geçersiz adres'))
    this.change(id, { link: l })
  }

  /** Yalnızca şu ana kadar geçmiş olanlar; sonra zamanı gelecekler etkilenmez. */
  markRead(ws: string, now = new Date()): number {
    const late = this.list().filter(n => n.ws === ws && isOverdue(n, now))
    this.tx(() => { for (const n of late) this.change(n.id, { seen: localIso(now) }) })
    return late.length
  }

  move(id: string, ws: string) { this.change(id, { ws: String(ws), folder: this.folderPath(String(ws), this.row(id).folder) }) }
  trash(id: string) { this.change(id, { deleted: stamp() }) }
  restore(id: string, ws?: string) {
    const r = this.row(id), live = this.workspaces()
    const to = (live.find(w => w.id === ws) ?? live.find(w => w.id === r.ws) ?? live[0]).id
    this.change(id, { deleted: null, ws: to, folder: this.folderPath(to, r.folder) })
  }

  /** Hepsi ya da hiçbiri. */
  bulk(ids: string[], op: BulkOp, arg = '') {
    const run = { trash: (id: string) => this.trash(id), restore: (id: string) => this.restore(id), done: (id: string) => this.setDone(id, true), undone: (id: string) => this.setDone(id, false), folder: (id: string) => this.setFolder(id, arg), move: (id: string) => this.move(id, arg) }[op]
    this.tx(() => ids.forEach(run))
  }

  // Çöp kutusu
  trashed(): Trashed[] {
    const all = this.db.prepare('SELECT n.id, n.title, n.summary AS desc, n.kind, n.ws, w.name AS wsName, w.deleted IS NOT NULL AS gone, n.deleted FROM notes n JOIN workspaces w ON w.id = n.ws WHERE n.deleted IS NOT NULL ORDER BY n.deleted DESC, n.rowid').all() as unknown as Trashed[]
    return all.map(t => ({ ...t, gone: !!t.gone }))
  }

  searchTrash(q: string): string[] {
    const ts = terms(String(q))
    return (this.db.prepare('SELECT id, title, summary, body, link FROM notes WHERE deleted IS NOT NULL').all() as Row[])
      .filter(r => { const all = fold([r.title, r.summary, r.body, r.link].join('\n')); return ts.every(t => all.includes(t)) }).map(r => r.id)
  }

  /** Yalnızca zaten çöpte olanları siler. */
  purge(ids: string[] | null) {
    const q = this.db.prepare('DELETE FROM notes WHERE id = ? AND deleted IS NOT NULL')
    this.tx(() => { for (const id of ids ?? this.trashed().map(t => t.id)) q.run(id) })
  }

  search(q: string, withDone = false): Hit[] {
    const ts = terms(String(q))
    if (!ts.length) return []
    return (this.db.prepare("SELECT id, title, summary, body, link FROM notes WHERE deleted IS NULL AND (kind = 'note' OR done IS NULL OR ?) ORDER BY updated DESC").all(withDone === true ? 1 : 0) as Row[]).flatMap(r => {
      const title = fold(r.title), all = `${title}\n${fold(r.summary)}\n${fold(r.body)}\n${fold(r.link)}`
      return ts.every(t => all.includes(t)) ? [{ id: r.id, snippet: snippet(r.body, q), top: ts.every(t => title.includes(t)) }] : []
    }).sort((a, b) => Number(b.top) - Number(a.top)).slice(0, 200).map(({ id, snippet }) => ({ id, snippet }))
  }

  // Klasörler: yol 'iş/api' gibi yazılır, boş klasör de kalır
  folders(): Folder[] {
    return this.db.prepare('SELECT f.ws, f.path FROM folders f JOIN workspaces w ON w.id = f.ws WHERE w.deleted IS NULL ORDER BY f.path').all() as unknown as Folder[]
  }

  /** Yolu temizler; büyük küçük harfi farklı aynı klasör varsa onu kullanır. */
  private folderPath(ws: string, raw: unknown, except?: string): string {
    const here = this.folders().filter(f => f.ws === ws && !(except !== undefined && within(f.path, except))).map(f => f.path)
    let out = ''
    for (const part of (typeof raw === 'string' ? raw : '').split('/').map(x => oneLine(x).slice(0, 60)).filter(Boolean)) {
      const p = out ? `${out}/${part}` : part
      out = here.find(x => fold(x) === fold(p)) ?? p
    }
    return out
  }

  private keepFolder(ws: string, path: string) {
    const parts = path ? path.split('/') : [], q = this.db.prepare('INSERT OR IGNORE INTO folders (ws, path) VALUES (?, ?)')
    parts.forEach((_, i) => q.run(ws, parts.slice(0, i + 1).join('/')))
  }

  addFolder(ws: string, path: string): string {
    const p = this.folderPath(ws, path)
    if (!p) throw new Error(tr('Ad boş'))
    this.keepFolder(ws, p)
    return p
  }

  /** İçindeki klasörler ve notlar (silinmiş olanlar dahil) birlikte taşınır. Hedef varsa birleşir. */
  renameFolder(ws: string, from: string, to: string): string {
    const p = this.folderPath(ws, to, from)
    if (!p) throw new Error(tr('Ad boş'))
    this.shift(ws, from, p)
    return p
  }

  removeFolder(ws: string, path: string) { this.shift(ws, path, path.split('/').slice(0, -1).join('/')) }

  private shift(ws: string, from: string, to: string) {
    if (!from || from === to) return
    const next = (p: string) => (to + p.slice(from.length)).replace(/^\//, '')
    this.tx(() => {
      const dirs = this.folders().filter(f => f.ws === ws && within(f.path, from))
      const rows = (this.db.prepare('SELECT id, folder FROM notes WHERE ws = ?').all(ws) as Pick<Row, 'id' | 'folder'>[]).filter(r => within(r.folder, from))
      for (const d of dirs) this.db.prepare('DELETE FROM folders WHERE ws = ? AND path = ?').run(ws, d.path)
      for (const d of dirs) this.keepFolder(ws, next(d.path))
      for (const r of rows) this.change(r.id, { folder: next(r.folder) })
    })
  }

  // Çalışma alanları
  workspaces(): Workspace[] {
    return this.db.prepare('SELECT id, name FROM workspaces WHERE deleted IS NULL ORDER BY created, rowid').all() as unknown as Workspace[]
  }

  private wsName(name: string, self?: string) {
    const n = oneLine(String(name)).slice(0, 60)
    if (!n) throw new Error(tr('Ad boş'))
    if (this.workspaces().some(w => w.id !== self && fold(w.name) === fold(n))) throw new Error(tr('Bu adda bir alan var'))
    return n
  }

  addWorkspace(name: string): string {
    const n = this.wsName(name), id = randomUUID(), t = stamp()
    this.db.prepare('INSERT INTO workspaces (id, name, created, updated) VALUES (?,?,?,?)').run(id, n, t, t)
    return id
  }

  renameWorkspace(id: string, name: string) {
    this.db.prepare('UPDATE workspaces SET name = ?, updated = ? WHERE id = ?').run(this.wsName(name, id), stamp(), String(id))
  }

  removeWorkspace(id: string) {
    if (this.workspaces().length < 2) throw new Error(tr('Son alan silinemez'))
    const t = stamp() // ortak damga: geri alınca yalnızca alanla birlikte silinenler döner
    this.tx(() => {
      this.db.prepare('UPDATE notes SET deleted = ?, updated = ? WHERE ws = ? AND deleted IS NULL').run(t, t, String(id))
      this.db.prepare('UPDATE workspaces SET deleted = ?, updated = ? WHERE id = ?').run(t, t, String(id))
    })
  }

  restoreWorkspace(id: string) {
    const w = this.db.prepare('SELECT name, deleted FROM workspaces WHERE id = ?').get(String(id)) as { name: string; deleted: string | null } | undefined
    if (!w?.deleted) return
    this.wsName(w.name) // bu arada aynı adla alan açıldıysa hata verir
    this.tx(() => {
      this.db.prepare('UPDATE notes SET deleted = NULL, updated = ? WHERE ws = ? AND deleted = ?').run(stamp(), String(id), w.deleted)
      this.db.prepare('UPDATE workspaces SET deleted = NULL, updated = ? WHERE id = ?').run(stamp(), String(id))
    })
  }

  // Dışarı / içeri aktarma
  /** ids verilirse yalnızca o kayıtlar, onların alanları ve klasörleri. */
  exportTo(file: string, ids?: string[]) {
    const tmp = `${file}.tmp`
    rmSync(tmp, { force: true })
    try {
      this.db.prepare('VACUUM INTO ?').run(tmp)
      const d = new DatabaseSync(tmp)
      try {
        d.exec('DELETE FROM notes WHERE deleted IS NOT NULL')
        if (ids) {
          d.exec('CREATE TEMP TABLE pick (id TEXT PRIMARY KEY); BEGIN')
          const q = d.prepare('INSERT OR IGNORE INTO pick VALUES (?)')
          for (const id of ids) q.run(id)
          d.exec(`COMMIT; DELETE FROM notes WHERE id NOT IN (SELECT id FROM pick);
            DELETE FROM folders WHERE NOT EXISTS (SELECT 1 FROM notes n WHERE n.ws = folders.ws AND (n.folder = folders.path OR substr(n.folder, 1, length(folders.path) + 1) = folders.path || '/'))`)
        }
        d.exec(`DELETE FROM folders WHERE ws IN (SELECT id FROM workspaces WHERE deleted IS NOT NULL);
          DELETE FROM workspaces WHERE ${ids ? '' : 'deleted IS NOT NULL AND '}id NOT IN (SELECT ws FROM notes); VACUUM`)
      } finally { d.close() }
      renameSync(tmp, file)
    } finally { rmSync(tmp, { force: true }) }
  }

  /** Hiçbir şey silmez: yeni notlar eklenir, aynı notun daha yeni olanı kalır, burada silinmiş not geri gelir. */
  importFrom(file: string): ImportResult {
    const d = new DatabaseSync(file, { readOnly: true })
    let ws: Workspace[], notes: Row[], dirs: Folder[]
    try {
      const tables = d.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('notes', 'workspaces')").all()
      const v = (d.prepare('PRAGMA user_version').get() as { user_version: number }).user_version
      if (tables.length !== 2 || v < 1 || v > VERSION) throw new Error(tr('Bu dosya bir not yedeği değil'))
      ws = d.prepare('SELECT id, name FROM workspaces WHERE deleted IS NULL').all() as unknown as Workspace[]
      notes = d.prepare('SELECT * FROM notes WHERE deleted IS NULL').all() as Row[]
      dirs = v < 4 ? [] : d.prepare('SELECT ws, path FROM folders').all() as unknown as Folder[]
    } finally { d.close() }
    return this.tx(() => {
      const out: ImportResult = { added: 0, updated: 0, same: 0 }
      const map = new Map<string, string>() // yedekteki alan -> buradaki alan
      for (const w of ws) {
        const here = this.workspaces()
        map.set(w.id, (here.find(x => x.id === w.id) ?? here.find(x => fold(x.name) === fold(String(w.name))))?.id ?? this.addWorkspace(w.name))
      }
      for (const f of dirs) { const to = map.get(f.ws); if (to) this.keepFolder(to, this.folderPath(to, f.path)) }
      for (const n of notes) {
        const to = map.get(n.ws)
        if (!to || !isDate(n.created) || !isDate(n.updated) || [n.id, n.title, n.summary, n.body].some(x => typeof x !== 'string')) throw new Error(tr('Yedek dosyası bozuk'))
        const opt = (v: unknown) => isDate(v) ? v : null
        const cur = this.db.prepare('SELECT updated, deleted FROM notes WHERE id = ?').get(n.id) as Pick<Row, 'updated' | 'deleted'> | undefined
        if (cur && !cur.deleted && cur.updated >= n.updated) { out.same++; continue }
        const priority = level(n.priority), due = opt(n.due), done = opt(n.done)
        const kind: Kind = n.kind === 'note' || n.kind === 'task' ? n.kind : priority || due || done ? 'task' : 'note' // eski yedekte tür yok
        this.put({ ...n, ws: to, start: opt(n.start), due, seen: opt(n.seen), deleted: null, priority, done, kind, folder: this.folderPath(to, n.folder), link: webLink(n.link), repeat: due && isRepeat(n.repeat) ? n.repeat : null, pinned: n.pinned ? 1 : 0 })
        if (cur && !cur.deleted) out.updated++; else out.added++
      }
      return out
    })
  }

  importMarkdown(file: string, ws: string): string {
    const { meta, body } = parseNote(readFileSync(file, 'utf8'))
    const t = splitTitle(body)
    return this.create({ ws, title: plainTitle(t.title ?? '') || basename(file).replace(/\.md$/i, ''), desc: meta.desc ?? '', due: null, body: t.rest },
      { ...meta, created: meta.created ?? localIso(statSync(file).birthtime) })
  }

  private importLegacy(dir: string, main: string) {
    const md = (d: string) => readdirSync(d, { withFileTypes: true }).filter(e => e.isFile() && e.name.endsWith('.md') && !e.name.startsWith('.')).map(e => join(d, e.name))
    for (const f of md(dir)) this.importMarkdown(f, main)
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (!e.isDirectory() || e.name.startsWith('.')) continue
      const ws = this.workspaces().find(w => fold(w.name) === fold(e.name))?.id ?? this.addWorkspace(e.name)
      for (const f of md(join(dir, e.name))) this.importMarkdown(f, ws)
    }
  }
}
