<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { dateLabel, isOverdue, LEVELS, localIso, NOTE_SORTS, SORTS, sortNotes, upcoming, withDue } from '../../shared/due'
import { APP_NAME } from '../../shared/brand'
import type { SortKey } from '../../shared/due'
import type { Lang } from '../../shared/i18n'
import type { AppInfo, BulkOp, Folder, Hit, Kind, NoteInfo, NotePatch, Theme, Trashed, Workspace } from '../../shared/types'
import { inDir, leaf, parent, tree } from '../../shared/folders'
import { fold as foldText } from '../../shared/search'
import { copyText } from '../../shared/link'
import DueMenu from './DueMenu.vue'
import Confirm from './Confirm.vue'
import Export from './Export.vue'
import FolderMenu from './FolderMenu.vue'
import LinkMenu from './LinkMenu.vue'
import NameForm from './NameForm.vue'
import Icon from './Icon.vue'
import Levels from './Levels.vue'
import Logo from './Logo.vue'
import { applyTheme, systemDark } from './theme'
import NoteCard from './NoteCard.vue'
import NoteEditor from './NoteEditor.vue'
import NoteTree from './NoteTree.vue'
import type { Dragged } from './NoteTree.vue'
import Palette from './Palette.vue'
import Pop from './Pop.vue'
import Settings from './Settings.vue'
import Spaces from './Spaces.vue'
import TrashList from './TrashList.vue'
import type { TrashView } from './TrashList.vue'
import { bind, firstDue } from '../../shared/repeat'
import { MAC, lang } from './lang'
import { tr } from '../../shared/i18n'

const { api } = window
const notes = ref<NoteInfo[]>([])
const spaces = ref<Workspace[]>([])
const folders = ref<Folder[]>([])
const info = ref<AppInfo>()
const settings = ref(false)
const exporting = ref(false)
const palette = ref(false)
const trashed = ref<Trashed[]>([])
const now = ref(new Date())
const cur = ref<{ id: string; body: string } | null>(null)
const rev = ref(0) // artınca not diskten yeniden açılır
const ed = ref<InstanceType<typeof NoteEditor>>()
const error = ref('')
const scrolls = new Map<string, number>()

// Pencere düzeni: açık alan, alan başına sekmeler.
interface View { ws: string; side: boolean; right: boolean; /** all: yapılacaklar, notes: notlar. */ mode: 'all' | 'notes' | 'due' | 'search' | 'trash'; /** Son açılan notlar, yeniden eskiye. */ recent: string[]; sort: SortKey; noteSort: SortKey; /** Kapalı klasörler, alan başına. */ shut: Record<string, string[]>; /** Linkler uzun mu yazılsın. */ linkFull: boolean; trash: TrashView; tabs: Record<string, string[]>; active: Record<string, string | null> }
const view = reactive<View>({ ws: '', side: true, right: true, mode: 'all', sort: 'due-asc', noteSort: 'new', shut: {}, linkFull: false, trash: { open: true, h: 212, shut: [] }, recent: [], tabs: {}, active: {} })
try { Object.assign(view, JSON.parse(localStorage.getItem('view') ?? '{}')) } catch { /* bozuksa varsayılan */ }
watch(view, v => localStorage.setItem('view', JSON.stringify(v)))

const space = computed(() => spaces.value.find(x => x.id === view.ws))
const wsName = (id: string) => spaces.value.find(x => x.id === id)?.name ?? ''
const index = computed(() => new Map(notes.value.map(n => [n.id, n])))
const byId = (id?: string | null) => id ? index.value.get(id) : undefined
const totals = computed(() => notes.value.reduce<Record<string, number>>((a, n) => { a[n.ws] = (a[n.ws] ?? 0) + 1; return a }, {}))
const counts = computed(() => notes.value.filter(n => !n.done).reduce<Record<string, number>>((a, n) => { a[n.ws] = (a[n.ws] ?? 0) + 1; return a }, {}))
const lateSpaces = computed(() => new Set(notes.value.filter(n => isOverdue(n, now.value)).map(n => n.ws)))

// Arama
const query = ref('')
const hits = ref<Hit[]>([])
/** Her açılışta kapalı başlar. */
const searchDone = ref(false)
const queryBox = ref<HTMLInputElement>()
async function runSearch() {
  const q = query.value, d = searchDone.value, r = await api.search(q, d)
  if (q === query.value && d === searchDone.value) hits.value = r
}
watch([query, searchDone], () => { void attempt('Arama', runSearch) })
const snippets = computed(() => new Map(hits.value.map(h => [h.id, h.snippet])))

const groups = computed(() => view.mode === 'trash' ? [] : view.mode === 'search' ? [{ label: '', notes: hits.value.flatMap(h => byId(h.id) ?? []) }]
  : view.mode === 'due' ? upcoming(notes.value.filter(n => n.ws === view.ws), now.value)
  : [{ label: '', notes: sortNotes(notes.value.filter(n => n.ws === view.ws && n.kind === 'task' && !n.done), view.sort) }])
// Notlar ekranı: klasör ağacı
const shutDirs = computed(() => new Set(view.shut[view.ws] ?? []))
const rows = computed(() => view.mode !== 'notes' ? [] : tree(sortNotes(notes.value.filter(n => n.ws === view.ws && n.kind === 'note'), view.noteSort), folders.value, view.ws, shutDirs.value))
const dirPaths = (ws: string) => folders.value.filter(f => f.ws === ws).map(f => f.path)
function fold(path: string) {
  const s = view.shut[view.ws] ?? []
  view.shut[view.ws] = s.includes(path) ? s.filter(x => x !== path) : [...s, path]
}
const allShut = computed(() => dirPaths(view.ws).every(p => shutDirs.value.has(p)))
const foldAll = () => { view.shut[view.ws] = allShut.value ? [] : dirPaths(view.ws) }
const finished = computed(() => view.mode !== 'all' ? [] : notes.value.filter(n => n.ws === view.ws && n.done).sort((a, b) => Date.parse(b.done!) - Date.parse(a.done!)))
const showDone = ref(false)
/** Kartlar 50'şer çizilir, dibe yaklaşınca devamı gelir. */
const PAGE = 50
const shown = reactive({ list: PAGE, done: PAGE })
const visible = computed(() => {
  let room = shown.list
  return groups.value.map(g => { const notes = g.notes.slice(0, room); room -= notes.length; return { ...g, notes } }).filter(g => g.notes.length)
})
function more(k: 'list' | 'done', e: Event) {
  const el = e.currentTarget as HTMLElement
  const total = k === 'done' ? finished.value.length : view.mode === 'notes' ? rows.value.length : groups.value.reduce((a, g) => a + g.notes.length, 0)
  if (shown[k] < total && el.scrollTop + el.clientHeight > el.scrollHeight - 600) shown[k] += PAGE
}
watch(() => [view.mode, view.ws, view.sort, view.noteSort, query.value, searchDone.value], () => { shown.list = PAGE })
watch(() => [view.ws, showDone.value], () => { shown.done = PAGE })
const lateCount = computed(() => notes.value.filter(n => n.ws === view.ws && isOverdue(n, now.value)).length)
/** Başka alanda zamanı gelen varsa alan düğmesinde küçük bir nokta çıkar. */
const lateElsewhere = computed(() => [...lateSpaces.value].some(id => id !== view.ws))
const heading = computed(() => ({ all: tr('Yapılacaklar'), notes: tr('Notlar'), due: tr('Hatırlatmalar'), search: tr('Ara'), trash: tr('Çöp kutusu') })[view.mode])
const nothing = computed(() => ({ all: tr('Burada yapılacak bir şey yok.'), notes: tr('Burada henüz not yok.'), due: tr('Bekleyen hatırlatma yok.'), search: query.value.trim() ? tr('Eşleşen not yok.') : tr('Tüm alanlardaki notlarda arar.'), trash: tr('Çöp kutusu boş.') })[view.mode])
async function panel(mode: View['mode']) {
  if (view.side && view.mode === mode) view.side = false
  else { view.side = true; view.mode = mode }
  if (view.side && mode === 'search') { await nextTick(); queryBox.value?.select() }
}
const tabs = computed(() => view.tabs[view.ws] ?? [])
const DRAFT = ':yeni'
const draft = ref<NoteInfo | null>(null) // henüz dosyası olmayan sekme
const find = (id?: string | null) => id === DRAFT ? draft.value : byId(id)
const note = computed(() => find(cur.value?.id))

async function attempt(what: string, fn: () => Promise<unknown>) {
  try { await fn(); error.value = '' } catch (e) { console.error(e); error.value = tr('{x} yapılamadı.', { x: tr(what) }) }
}
async function refresh() {
  const [n, w, f] = await Promise.all([api.list(), api.workspaces(), api.folders()])
  notes.value = n; spaces.value = w; folders.value = f; now.value = new Date()
  if (!w.some(x => x.id === view.ws)) view.ws = w[0].id
  if (query.value) await runSearch()
  if (view.mode === 'trash') trashed.value = await api.trashed()
  sel.value = new Set([...sel.value].filter(id => byId(id)))
  for (const ws of Object.keys(view.tabs)) {
    view.tabs[ws] = view.tabs[ws].filter(id => byId(id)?.ws === ws)
    if (byId(view.active[ws])?.ws !== ws) view.active[ws] = view.tabs[ws][0] ?? null
  }
}
/** Açık notu yazar; çakışma çözülmediyse false. */
async function leave() {
  if (!ed.value) return true
  if (cur.value) scrolls.set(cur.value.id, ed.value.scrollPos())
  if (!(await ed.value.flush())) return false
  if (cur.value?.id === DRAFT) {
    const id = ed.value.created()
    draft.value = null; cur.value = null
    if (id) { view.tabs[view.ws] = [...tabs.value, id]; await refresh() }
  }
  return true
}
async function load(id: string | null) {
  if (!id) { cur.value = null; return }
  cur.value = { id, body: await api.body(id) }
  rev.value++
}
async function show(id: string) {
  const ws = byId(id)!.ws
  view.ws = ws
  const t = view.tabs[ws] ?? []
  if (!t.includes(id)) view.tabs[ws] = [...t, id]
  view.active[ws] = id
  view.recent = [id, ...view.recent.filter(x => x !== id)].slice(0, 20)
  await load(id)
}
const open = (id: string) => attempt('Notu açma', async () => {
  if (id === cur.value?.id) return
  if (await leave()) await show(id)
})
const goSpace = (ws: string) => attempt('Alan değiştirme', async () => {
  menu.value = null
  if (ws === view.ws || !(await leave())) return
  view.ws = ws
  await load(view.active[ws] ?? null)
})
const closeTab = (id: string) => attempt('Sekmeyi kapatma', async () => {
  if (id === DRAFT) { if (await leave()) await load(view.active[view.ws] ?? null); return }
  const isCur = id === cur.value?.id
  if (isCur && !(await leave())) return
  const t = tabs.value, i = t.indexOf(id)
  view.tabs[view.ws] = t.filter(x => x !== id)
  if (!isCur) return
  const next = t[i + 1] ?? t[i - 1] ?? null
  view.active[view.ws] = next
  await load(next)
})
type CloseKind = 'one' | 'others' | 'right' | 'left' | 'all'
/** Kapatma sonrası kalacak sekmeler. */
function keepAfter(kind: CloseKind, id: string): string[] {
  const t = tabs.value, i = t.indexOf(id)
  return { one: t.filter(x => x !== id), others: t.filter(x => x === id), right: t.slice(0, i + 1), left: t.slice(i), all: [] }[kind]
}
const TAB_MENU: [CloseKind, string][] = [['one', 'Kapat'], ['others', 'Diğerlerini kapat'], ['right', 'Sağdakileri kapat'], ['left', 'Soldakileri kapat'], ['all', 'Tümünü kapat']]
const closeTabs = (kind: CloseKind, id: string) => {
  if (kind !== 'one') return keepOnly(() => keepAfter(kind, id), id)
  menu.value = null
  return closeTab(id)
}
const closeLevel = (level: number) => keepOnly(() => tabs.value.filter(x => byId(x)?.priority !== level))
const tabsAt = (level: number) => tabs.value.filter(x => byId(x)?.priority === level).length
/** Açık not kapanıyorsa id'ye, o da yoksa son sekmeye geçer. */
const keepOnly = (rest: () => string[], id = '') => attempt('Sekmeleri kapatma', async () => {
  menu.value = null
  if (!(await leave())) return
  const keep = rest()
  view.tabs[view.ws] = keep
  const now = cur.value?.id
  if (now && keep.includes(now)) return
  view.active[view.ws] = keep.includes(id) ? id : keep.at(-1) ?? null
  await load(view.active[view.ws])
})

/** Kaydedilen alanları listeye yansıtır. */
function saved(p: NotePatch) {
  const n = note.value
  if (n && p.title !== undefined) n.title = p.title.replace(/\s+/g, ' ').trim() || tr('Adsız not')
  if (n && p.desc !== undefined) n.desc = p.desc.replace(/\s+/g, ' ').trim()
}
async function imported() {
  await attempt('Yenileme', async () => {
    if (!(await leave())) return
    await refresh(); await load(view.active[view.ws] ?? null)
  })
}

/** Boş sekme açar; dosya Kaydet'te veya sekmeden çıkınca oluşur, boş bırakılırsa oluşmaz. */
const startAdd = (kind: Kind = view.mode === 'notes' ? 'note' : 'task', folder?: string) => attempt('Yeni not', async () => {
  menu.value = null
  if (cur.value?.id === DRAFT || !(await leave())) return
  draft.value = { id: DRAFT, ws: view.ws, title: '', kind, folder, created: localIso(new Date()) }
  cur.value = { id: DRAFT, body: '' }
  rev.value++
})
const keep = () => attempt('Kaydetme', async () => {
  if (!ed.value || !(await ed.value.flush())) return
  const id = ed.value.created()
  if (cur.value?.id !== DRAFT || !id) return
  draft.value = null; cur.value = null
  await refresh(); await show(id)
})

// Sekmeler sığmayınca şerit yana kayar; seçili sekme hep görünür
const strip = ref<HTMLElement>()
const slide = (e: WheelEvent) => { if (!e.deltaX) strip.value!.scrollLeft += e.deltaY }
watch(() => [cur.value?.id, tabs.value.length], async () => { await nextTick(); strip.value?.querySelector('.tab.on')?.scrollIntoView({ inline: 'nearest', block: 'nearest' }); measure() })
const ends = reactive({ over: false, start: true, end: true })
function measure() {
  const s = strip.value
  if (s) Object.assign(ends, { over: s.scrollWidth > s.clientWidth + 1, start: s.scrollLeft < 2, end: s.scrollLeft + s.clientWidth > s.scrollWidth - 2 })
}
const jump = (left: number) => strip.value!.scrollTo({ left, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
onMounted(() => new ResizeObserver(measure).observe(strip.value!))

// Menüler
type Menu = { kind: 'space' | 'sort' | 'tab' | 'note' | 'due' | 'level' | 'folder' | 'link' | 'newdir' | 'dir' | 'subdir' | 'renamedir' | 'bulk' | 'bulkfolder' | 'purge' | 'trashed' | 'wsdel'; x: number; y: number; id: string }
const menu = ref<Menu | null>(null)
const menuNote = computed(() => find(menu.value?.id))
const at = (kind: Menu['kind'], e: MouseEvent, id = '') => { menu.value = { kind, x: e.clientX, y: e.clientY, id } }
const width = ref(0)
function above(e: MouseEvent) {
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
  width.value = r.width
  menu.value = { kind: 'space', x: r.left, y: r.top - 6, id: '' }
}
function under(kind: Menu['kind'], e: MouseEvent, id = '') {
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
  menu.value = { kind, x: r.left, y: r.bottom + 4, id }
}
const sortKey = computed(() => view.mode === 'notes' ? view.noteSort : view.sort)
function setSort(k: SortKey) { if (view.mode === 'notes') view.noteSort = k; else view.sort = k; menu.value = null }
const setDue = (id: string, due: string | null) => attempt('Tarih değiştirme', async () => { 
  menu.value = null
  if (id === DRAFT) { draft.value = { ...draft.value!, ...(due && { kind: 'task' as const }), ...withDue({ created: draft.value!.created }, due, new Date()) }; return }
  const was = byId(id)?.kind
  await api.setDue(id, due); await refresh()
  if (was === 'note' && due) turned(id, 'task')
})
const setPriority = (id: string, level: number) => attempt('Önem değiştirme', async () => {
  menu.value = null
  if (id === DRAFT) { draft.value!.priority = level || undefined; return }
  await api.setPriority(id, level); await refresh()
})
const setKind = (id: string, kind: Kind) => attempt('Tür değiştirme', async () => {
  menu.value = null
  if (find(id)?.kind === kind) return
  if (id === DRAFT) { draft.value = { ...draft.value!, kind, ...(kind === 'note' && { priority: undefined, due: undefined, from: undefined }) }; return }
  await api.setKind(id, kind); await refresh()
  turned(id, kind)
})
/** Tür değişince liste de kaydın gittiği ekrana geçer. */
function turned(id: string, kind: Kind) {
  const from = view.mode
  if (from === 'all' || from === 'notes') view.mode = kind === 'task' ? 'all' : 'notes'
  undo(kind === 'task' ? tr('Yapılacaklara taşındı') : tr('Notlara taşındı'), () => attempt('Geri alma', async () => {
    toast.value = null
    await api.setKind(id, kind === 'task' ? 'note' : 'task'); await refresh(); view.mode = from
  }))
}
const setFolder = (id: string, path: string) => attempt('Klasör değiştirme', async () => {
  menu.value = null
  if (id === DRAFT) { draft.value!.folder = path.trim() || undefined; return }
  await api.setFolder(id, path); await refresh()
})
const setLink = async (id: string, link: string) => {
  if (id === DRAFT) { draft.value!.link = link ? (/^https?:/i.test(link) ? link : `https://${link}`) : undefined; menu.value = null; return }
  await attempt('Link kaydetme', async () => { await api.setLink(id, link); await refresh() })
  menu.value = null
}
const addFolder = (path: string) => attempt('Klasör ekleme', async () => { menu.value = null; await api.addFolder(view.ws, path); await refresh() })
/** Klasörün yolu değişir; kapalı klasörler yeni yolda da kapalı kalır. */
async function relocate(from: string, to: string) {
  const p = await api.renameFolder(view.ws, from, to)
  view.shut[view.ws] = (view.shut[view.ws] ?? []).map(x => inDir(x, from) ? p + x.slice(from.length) : x)
  return p
}
const unfold = (path: string) => { view.shut[view.ws] = (view.shut[view.ws] ?? []).filter(x => !inDir(path, x)) }
/** Ağaçta sürükleyip bırakma. */
const drop = (what: Dragged, to: string) => attempt('Taşıma', async () => {
  const ws = view.ws, where = to || tr('Klasörsüz')
  if (what.kind === 'note' && sel.value.has(what.id)) return bulk('folder', to)
  clearSel()
  if (what.kind === 'note') {
    await api.setFolder(what.id, to); unfold(to); await refresh()
    return undo(tr('“{x}” taşındı: {d}', { x: byId(what.id)?.title ?? '', d: where }), () => attempt('Geri alma', async () => { toast.value = null; await api.setFolder(what.id, what.from); await refresh() }))
  }
  const name = leaf(what.id), next = [to, name].filter(Boolean).join('/')
  if (dirPaths(ws).some(p => foldText(p) === foldText(next))) return say(tr('Orada “{x}” adında bir klasör zaten var', { x: name }))
  const now = await relocate(what.id, next); unfold(to); await refresh()
  undo(tr('“{x}” taşındı: {d}', { x: name, d: where }), () => attempt('Geri alma', async () => { toast.value = null; if (view.ws === ws) await relocate(now, what.id); else await api.renameFolder(ws, now, what.id); await refresh() }))
})
const renameFolder = (from: string, name: string) => attempt('Yeniden adlandırma', async () => {
  menu.value = null
  await relocate(from, [parent(from), name].filter(Boolean).join('/')); await refresh()
})
const removeFolder = (path: string) => attempt('Klasör kaldırma', async () => {
  menu.value = null
  await api.removeFolder(view.ws, path); await refresh()
  say(tr('Klasör kaldırıldı, notlar silinmedi'))
})
const markRead = () => attempt('Okundu yapma', async () => {
  await api.markRead(view.ws); await refresh()
  say(tr('Geçmiş hatırlatmalar okundu yapıldı'))
})
const copyNote = (id: string) => attempt('Kopyalama', async () => {
  menu.value = null
  if (id === cur.value?.id) await ed.value?.flush() // son yazılan da kopyalansın
  await navigator.clipboard.writeText(copyText(await api.body(id)) || byId(id)!.desc || byId(id)!.title)
  say(tr('Kopyalandı'))
})
const openExport = () => attempt('Yenileme', async () => {
  settings.value = false
  await ed.value?.flush(); await refresh() // yazılmakta olan not da listede olsun
  exporting.value = true
})
const setRepeat = (id: string, rule: string | null) => attempt('Tekrar değiştirme', async () => {
  menu.value = null
  if (id === DRAFT) {
    const d = draft.value!, due = d.due ?? (rule ? firstDue(rule, new Date()) : undefined)
    draft.value = { ...d, ...(rule && { kind: 'task' as const }), due, repeat: rule && due ? bind(rule, due) : undefined }
    return
  }
  const was = byId(id)?.kind
  await api.setRepeat(id, rule); await refresh()
  if (was === 'note' && rule) turned(id, 'task')
})
const setPinned = (id: string, on: boolean) => attempt('Sabitleme', async () => { menu.value = null; await api.setPinned(id, on); await refresh() })

// Çoklu seçim: Ctrl veya Shift ile tık, ya da sağ tık > Seç. Seçim varken her tık ekler veya çıkarır.
const sel = ref(new Set<string>())
let anchor = ''
const picks = computed(() => [...sel.value].flatMap(id => byId(id) ?? []))
const clearSel = () => { if (sel.value.size) sel.value = new Set() }
watch(() => [view.mode, view.ws, view.side], clearSel)
function pickClick(e: MouseEvent) {
  const id = (e.target as HTMLElement).closest<HTMLElement>('[data-note]')?.dataset.note
  if (!id || !(sel.value.size || e.ctrlKey || e.metaKey || e.shiftKey)) return
  e.preventDefault(); e.stopPropagation()
  const s = new Set(sel.value), open = cur.value?.id ?? ''
  // Açık not listede zaten renkli duruyor; Ctrl ile başlayan seçime o da girer
  if (!s.size && !e.shiftKey && open !== id && (e.currentTarget as HTMLElement).querySelector(`[data-note="${CSS.escape(open)}"]`)) s.add(open)
  if (e.shiftKey) {
    const ids = [...new Set([...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[data-note]')].map(x => x.dataset.note!))]
    const a = ids.indexOf(anchor || cur.value?.id || id), b = ids.indexOf(id)
    for (const x of ids.slice(Math.min(a < 0 ? b : a, b), Math.max(a, b) + 1)) s.add(x)
  } else if (s.has(id)) s.delete(id)
  else s.add(id)
  anchor = id; sel.value = s
}
function startPick(id: string) { menu.value = null; anchor = id; sel.value = new Set([id]) }
/** Seçim varken açık not ancak seçiliyse renkli durur; yoksa seçili sanılıyor. */
const lit = computed(() => sel.value.size && !sel.value.has(cur.value?.id ?? '') ? undefined : cur.value?.id)
/** Seçili olmayan bir notla iş yapılınca eski seçim kalkar. */
const only = (id: string) => { if (!sel.value.has(id)) clearSel() }
const noteMenu = (e: MouseEvent, id: string) => { only(id); at(sel.value.has(id) ? 'bulk' : 'note', e, sel.value.has(id) ? '' : id) }
/** Seçilenlere tek işlem; geri alınca her biri eski yerine döner. */
const bulk = (op: BulkOp, arg = '') => attempt('Toplu işlem', async () => {
  menu.value = null
  const old = picks.value.map(n => ({ ...n })), ids = old.map(n => n.id), n = ids.length
  if (!n) return
  const gone = (op === 'trash' || op === 'move') && ids.includes(cur.value?.id ?? '')
  if (gone && !(await leave())) return
  await api.bulk(ids, op, arg)
  if (gone) cur.value = null
  clearSel()
  if (op === 'folder') unfold(arg)
  await refresh()
  if (!cur.value) await load(view.active[view.ws] ?? null)
  const text = { trash: tr('{n} kayıt silindi', { n }), done: tr('{n} kayıt tamamlandı', { n }), folder: tr('{n} not taşındı: {d}', { n, d: arg || tr('Klasörsüz') }), move: tr('{n} kayıt taşındı: {d}', { n, d: wsName(arg) }), restore: '', undone: '' }[op]
  undo(text, () => attempt('Geri alma', async () => {
    toast.value = null
    if (op === 'trash') await api.bulk(ids, 'restore')
    else if (op === 'move') await api.bulk(ids, 'move', old[0].ws)
    else if (op === 'folder') for (const f of new Set(old.map(x => x.folder ?? ''))) await api.bulk(old.filter(x => (x.folder ?? '') === f).map(x => x.id), 'folder', f)
    else {
      await api.bulk(old.filter(x => !x.repeat).map(x => x.id), 'undone')
      for (const x of old) if (x.repeat) await api.setDue(x.id, x.due!)
    }
    await refresh()
  }))
})

// Çöp kutusu
watch(() => view.mode, m => { if (m === 'trash') void attempt('Yenileme', async () => { trashed.value = await api.trashed() }) }, { immediate: true })
const menuTrash = computed(() => trashed.value.find(t => t.id === menu.value?.id))
/** to verilirse o alana, yoksa kendi alanına; kendi alanı silinmişse açık alana. */
const untrash = (t: Trashed, to = t.gone ? view.ws : t.ws) => attempt('Geri alma', async () => {
  menu.value = null
  await api.restore(t.id, to); await refresh()
  undo(tr('“{x}” geri yüklendi: {d}', { x: t.title, d: wsName(to) }), () => attempt('Geri alma', async () => {
    toast.value = null
    if (to !== t.ws) await api.move(t.id, t.ws)
    await api.trash(t.id); await refresh()
  }))
})
const purge = (id: string) => attempt('Silme', async () => { menu.value = null; toast.value = null; await api.purge(id ? [id] : null); await refresh() })

const jumpTo = async (id: string) => {
  const n = byId(id)
  if (!n) return
  await open(id)
  if (cur.value?.id === id && view.mode !== 'due') view.mode = n.kind === 'task' ? 'all' : 'notes'
}
const setQuick = (on: boolean) => attempt('Ayar', async () => {
  const ok = await api.setQuick(on)
  info.value!.quick.on = on; await nextTick(); info.value!.quick.on = ok
  if (on && !ok) say(tr('Bu kısayolu başka bir program kullanıyor'))
})
const setDone = (id: string, on: boolean) => attempt('Tamamlama', async () => {
  menu.value = null
  const { title = '', repeat, due } = byId(id) ?? {}
  await api.setDone(id, on); await refresh()
  const next = byId(id)
  if (on && repeat && due && next && !next.done) return undo(tr('“{x}” tamam, sıradaki {d}', { x: title, d: dateLabel(next.due!, now.value) }), () => attempt('Geri alma', async () => { toast.value = null; await api.setDue(id, due); await refresh() }))
  if (on) undo(tr('“{x}” tamamlandı', { x: title }), () => setDone(id, false))
  else toast.value = null
})
const trash = (id: string) => attempt('Silme', async () => {
  menu.value = null
  if (id === cur.value?.id && !(await leave())) return
  await api.trash(id)
  undo(tr('“{x}” silindi', { x: byId(id)?.title ?? '' }), () => restore(id))
  if (id === cur.value?.id) cur.value = null
  await refresh()
  if (!cur.value) await load(view.active[view.ws] ?? null)
})
const toast = ref<{ text: string; back?: () => unknown } | null>(null)
let toastTimer: ReturnType<typeof setTimeout> | undefined
function undo(text: string, back?: () => unknown) {
  clearTimeout(toastTimer)
  toast.value = { text, back }
  toastTimer = setTimeout(() => { toast.value = null }, back ? 8000 : 3000)
}
const say = (text: string) => undo(text)
const restore = (id: string) => attempt('Geri alma', async () => {
  toast.value = null
  if (!(await leave())) return
  await api.restore(id); await refresh(); await show(id)
})
const move = (id: string, ws: string) => attempt('Taşıma', async () => {
  menu.value = null
  const isCur = id === cur.value?.id
  if (isCur && !(await leave())) return
  await api.move(id, ws)
  if (isCur) cur.value = null
  await refresh()
  if (!cur.value) await load(view.active[view.ws] ?? null)
})
const addSpace = (name: string) => attempt('Alan ekleme', async () => {
  const id = await api.addWorkspace(name)
  await refresh(); await goSpace(id); view.mode = view.mode === 'notes' ? 'notes' : 'all'
})
const renameSpace = (id: string, name: string) => attempt('Yeniden adlandırma', async () => { await api.renameWorkspace(id, name); await refresh() })
const removeSpace = (id: string) => attempt('Alan silme', async () => {
  const name = wsName(id)
  menu.value = null
  if (id === view.ws) {
    await goSpace(spaces.value.find(x => x.id !== id)!.id)
    if (id === view.ws) return // açık not yazılamadı
  }
  await api.removeWorkspace(id); await refresh()
  undo(tr('“{x}” silindi', { x: name }), () => attempt('Geri alma', async () => { toast.value = null; await api.restoreWorkspace(id); await refresh() }))
})

const paint = () => applyTheme(info.value?.theme ?? 'system')
systemDark.addEventListener('change', paint)
function setTheme(t: Theme) { info.value!.theme = t; paint(); void api.setTheme(t) }
const setLang = (l: Lang) => attempt('Ayar', async () => {
  await api.setLang(l)
  lang.value = info.value!.lang = l
  const id = cur.value?.id
  if (id && id !== DRAFT && await leave()) await load(id) // kod bloğu düğmeleri açılışta çizilir
})
const setAutostart = (on: boolean) => attempt('Ayar', async () => { info.value!.autostart = await api.setAutostart(on) })

function keys(e: KeyboardEvent) {
  if (e.key === 'Escape' && sel.value.size && !menu.value && !document.querySelector('dialog[open]')) { clearSel(); return }
  if (!(MAC && e.key !== 'Tab' ? e.metaKey : e.ctrlKey) || e.altKey) return
  const t = draft.value ? [...tabs.value, DRAFT] : tabs.value, i = t.indexOf(cur.value?.id ?? '')
  if (e.key === 'n') void startAdd()
  else if (e.key === 'f') { view.side = false; void panel('search') }
  else if (e.key === 'p') palette.value = !settings.value && !exporting.value
  else if (e.key === ',') settings.value = true
  else if (e.key === 's') void keep()
  else if (e.key === 'w') { if (cur.value) void closeTab(cur.value.id) }
  else if (e.key === 'Tab') { if (t.length > 1) void open(t[(i + (e.shiftKey ? -1 : 1) + t.length) % t.length]) }
  else if (e.key === '\\') view.side = !view.side
  else return
  e.preventDefault()
}

onMounted(async () => {
  addEventListener('keydown', keys, true)
  info.value = await api.info()
  lang.value = info.value.lang
  paint()
  api.onOpen(id => { if (byId(id)) void open(id) })
  api.onChanged(() => { void attempt('Yenileme', refresh) })
  setInterval(() => { now.value = new Date() }, 15_000)
  await attempt('Notları okuma', async () => { await refresh(); await load(view.active[view.ws] ?? null) })
})
</script>

<template>
  <div class="left">
  <div class="brand"><Logo /><b>{{ APP_NAME }}</b><span class="slogan" lang="en">Tick it, <em>done.<svg viewBox="0 0 60 7" preserveAspectRatio="none" aria-hidden="true"><path d="M2 4C18 1 40 1 58 3" /></svg></em></span></div>
  <div class="cols">
  <div class="ribbon">
    <button type="button" class="ib" :title="tr('Yeni not (Ctrl+N)')" :aria-label="tr('Yeni not')" @click="startAdd()"><Icon name="edit" /></button>
    <button type="button" class="ib" :title="tr('Yapılacaklar')" :aria-label="tr('Yapılacaklar')" :aria-pressed="view.side && view.mode === 'all'" @click="panel('all')"><Icon name="todo" /></button>
    <button type="button" class="ib" :title="tr('Notlar')" :aria-label="tr('Notlar')" :aria-pressed="view.side && view.mode === 'notes'" @click="panel('notes')"><Icon name="note" /></button>
    <button type="button" class="ib" :title="tr('Yaklaşan hatırlatmalar')" :aria-label="tr('Yaklaşan hatırlatmalar')" :aria-pressed="view.side && view.mode === 'due'" @click="panel('due')"><Icon name="bell" /><i v-if="lateCount" class="dot" /></button>
    <button type="button" class="ib" :title="tr('Ara (Ctrl+F)')" :aria-label="tr('Ara')" :aria-pressed="view.side && view.mode === 'search'" @click="panel('search')"><Icon name="search" /></button>
    <button type="button" class="ib trashbtn" :title="tr('Çöp kutusu')" :aria-label="tr('Çöp kutusu')" :aria-pressed="view.side && view.mode === 'trash'" @click="panel('trash')"><Icon name="trash" /></button>
    <button type="button" class="ib last" :title="tr('Ayarlar (Ctrl+,)')" :aria-label="tr('Ayarlar')" @click="settings = true"><Icon name="gear" /></button>
  </div>
  <aside :class="{ shut: !view.side }" :inert="!view.side">
    <div class="inner">
      <header>
        <span>{{ heading }}</span>
        <i class="gap" />
        <button v-if="view.mode === 'due' && lateCount" type="button" class="readall" :title="tr('Yalnızca geçmiş olanlar; sonrakiler etkilenmez')" @click="markRead"><Icon name="readall" />{{ tr('Okundu yap') }}</button>
        <button v-if="view.mode === 'trash' && trashed.length" type="button" class="readall" @click="under('purge', $event)">{{ tr('Çöpü boşalt') }}</button>
        <button v-if="view.mode === 'notes' && dirPaths(view.ws).length" type="button" class="ib" :title="allShut ? tr('Klasörleri aç') : tr('Klasörleri kapat')" :aria-label="allShut ? tr('Klasörleri aç') : tr('Klasörleri kapat')" @click="foldAll"><Icon :name="allShut ? 'unfoldall' : 'foldall'" /></button>
        <button v-if="view.mode === 'notes'" type="button" class="ib" :title="tr('Yeni klasör')" :aria-label="tr('Yeni klasör')" aria-haspopup="dialog" @click="under('newdir', $event)"><Icon name="newdir" /></button>
        <button v-if="view.mode === 'all' || view.mode === 'notes'" type="button" class="ib" :title="tr('Sırala')" :aria-label="tr('Sırala')" aria-haspopup="dialog" @click="under('sort', $event)"><Icon name="sort" /></button>
      </header>
      <div v-if="view.mode === 'search'" class="find"><Icon name="search" /><input ref="queryBox" v-model="query" type="search" :placeholder="tr('Notlarda ara')" :aria-label="tr('Notlarda ara')" @keydown.esc="query = ''"></div>
      <label v-if="view.mode === 'search'" class="withdone"><span>{{ tr('Tamamlananları da ara') }}</span><input v-model="searchDone" type="checkbox" class="switch small"></label>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <nav class="cards" :class="{ still: view.mode === 'trash' && trashed.length }" :aria-label="heading" @scroll.passive="more('list', $event)" @click.capture="pickClick">
        <TrashList v-if="view.mode === 'trash' && trashed.length" :items="trashed" :look="view.trash" :spaces="spaces" @look="Object.assign(view.trash, $event)" :now="now" :held="menu?.id" @menu="(e, t) => at('trashed', e, t.id)" @restore="untrash($event)" @purge="(e, t) => at('purge', e, t.id)" />
        <p v-else-if="view.mode === 'notes' ? !rows.length : !groups.some(g => g.notes.length)" class="empty">{{ nothing }}</p>
        <template v-if="view.mode === 'notes'">
          <NoteTree
            :rows="rows.slice(0, shown.list)" :current="lit" :held="menu?.id" :picked="sel" @open="open" @fold="fold" @add="startAdd('note', $event)" @copy="copyNote"
            @note-menu="noteMenu" @dir-menu="(e, path) => at('dir', e, path)" @move="drop"
          />
        </template>
        <section v-for="g in view.mode === 'notes' ? [] : visible" :key="g.label">
          <h2 v-if="g.label" :class="{ late: g.label === 'Geciken' }">{{ tr(g.label) }}</h2>
          <NoteCard
            v-for="n in g.notes" :key="n.id" :note="n" :now="now" :on="n.id === lit" :held="menu?.id === n.id" :query="view.mode === 'search' ? query : ''"
            :snippet="view.mode === 'search' ? snippets.get(n.id) : undefined" :where="view.mode === 'search' ? [spaces.length > 1 && wsName(n.ws), n.kind === 'note' && n.folder].filter(Boolean).join(' / ') || undefined : undefined"
            :data-note="view.mode === 'all' ? n.id : undefined" :class="{ picked: sel.has(n.id) }"
            @open="open(n.id)" @menu="noteMenu($event, n.id)" @done="setDone(n.id, $event)" @copy="copyNote(n.id)"
          />
        </section>
      </nav>
      <section v-if="finished.length" class="finished" :class="{ unfolded: showDone }" :aria-label="tr('Tamamlananlar')">
        <button type="button" class="donetoggle" :aria-expanded="showDone" @click="showDone = !showDone"><Icon name="right" />{{ tr('Tamamlananlar') }}<small>{{ finished.length }}</small></button>
        <div v-if="showDone" class="donelist" @scroll.passive="more('done', $event)">
          <NoteCard v-for="n in finished.slice(0, shown.done)" :key="n.id" :note="n" :now="now" :on="n.id === cur?.id" :held="menu?.id === n.id" query="" @open="open(n.id)" @menu="at('note', $event, n.id)" @done="setDone(n.id, $event)" />
        </div>
      </section>
      <div v-if="sel.size" class="selbar" role="status"><b>{{ tr('{n} seçili', { n: sel.size }) }}</b><button type="button" class="solid" aria-haspopup="dialog" @click="under('bulk', $event)">{{ tr('İşlemler') }}</button><button type="button" class="ib" :title="tr('Seçimi bırak (Esc)')" :aria-label="tr('Seçimi bırak (Esc)')" @click="clearSel"><Icon name="close" /></button></div>
      <button v-if="space" type="button" class="space" aria-haspopup="dialog" :title="tr('Çalışma alanı değiştir')" :aria-expanded="menu?.kind === 'space'" @click="above">
        <span>{{ space.name }}</span><i v-if="lateElsewhere" class="dot" :title="tr('Başka bir alanda zamanı gelen var')" /><Icon name="updown" />
      </button>
    </div>
  </aside>
  </div>
  </div>
  <main :class="'p' + (note?.priority ?? 0)">
    <div class="tabs">
      <button type="button" class="ib sidebtn" :title="view.side ? tr('Not listesini gizle') : tr('Not listesini göster')" :aria-label="view.side ? tr('Not listesini gizle') : tr('Not listesini göster')" :aria-expanded="view.side" @click="view.side = !view.side"><Icon name="side" /></button>
      <div ref="strip" class="strip" @wheel.passive="slide" @scroll.passive="measure">
        <div v-for="id in tabs" :key="id" class="tab" :class="{ on: id === cur?.id }" @mousedown.middle.prevent @auxclick.middle="closeTab(id)" @contextmenu.prevent="at('tab', $event, id)">
          <button type="button" class="name" @click="open(id)"><i v-if="byId(id)?.priority" class="lvl" :class="'p' + byId(id)!.priority" :title="tr('Önem: {x}', { x: tr(LEVELS[byId(id)!.priority! - 1]) })" />{{ byId(id)?.title }}</button>
          <button type="button" class="x" :aria-label="tr('Sekmeyi kapat')" :title="tr('Kapat (Ctrl+W)')" @click="closeTab(id)"><Icon name="close" /></button>
        </div>
        <div v-if="draft" class="tab on">
          <button type="button" class="name"><i v-if="draft.priority" class="lvl" :class="'p' + draft.priority" />{{ draft.kind === 'note' ? tr('Yeni not') : tr('Yeni yapılacak') }}</button>
          <button type="button" class="x" :aria-label="tr('Sekmeyi kapat')" :title="tr('Kapat (Ctrl+W)')" @click="closeTab(DRAFT)"><Icon name="close" /></button>
        </div>
        <button type="button" class="ib" :title="tr('Yeni not (Ctrl+N)')" :aria-label="tr('Yeni not')" @click="startAdd()"><Icon name="plus" /></button>
      </div>
      <div v-if="ends.over" class="jump">
        <button type="button" class="ib" :title="tr('İlk sekmeye kaydır')" :aria-label="tr('İlk sekmeye kaydır')" :disabled="ends.start" @click="jump(0)"><Icon name="first" /></button>
        <button type="button" class="ib" :title="tr('Son sekmeye kaydır')" :aria-label="tr('Son sekmeye kaydır')" :disabled="ends.end" @click="jump(strip!.scrollWidth)"><Icon name="last" /></button>
      </div>
      <div class="win">
        <button type="button" class="ib" :aria-label="tr('Küçült')" @click="api.windowAction('min')"><Icon name="min" /></button>
        <button type="button" class="ib" :aria-label="tr('Büyüt')" @click="api.windowAction('max')"><Icon name="max" /></button>
        <button type="button" class="ib" :aria-label="tr('Pencereyi kapat')" @click="api.windowAction('close')"><Icon name="close" /></button>
      </div>
    </div>
    <NoteEditor
      v-if="cur && note" :id="cur.id" :key="rev" ref="ed" :body="cur.body" :note="note" :now="now"
      :draft="cur.id === DRAFT" :ws="view.ws" :right="view.right" :link-full="view.linkFull" :scroll-top="scrolls.get(cur.id)"
      @saved="saved" @keep="keep" @done="v => setDone(cur!.id, v)" @kind="k => setKind(cur!.id, k)" @folder="e => under('folder', e, cur!.id)" @link="e => under('link', e, cur!.id)" @level="e => under('level', e, cur!.id)" @toggle-right="view.right = !view.right" @more="e => under(cur!.id === DRAFT ? 'due' : 'note', e, cur!.id)" @due="e => under('due', e, cur!.id)"
    />
    <p v-else class="blank">{{ tr('Soldan bir not aç ya da') }} <kbd>{{ MAC ? '⌘' : 'Ctrl' }}</kbd> <kbd>N</kbd> {{ tr('ile yeni not ekle.') }}</p>
  </main>

  <Pop v-if="menu?.kind === 'space'" :x="menu.x" :y="menu.y" up :width="width" :label="tr('Çalışma alanları')" @close="menu = null">
    <Spaces :spaces="spaces" :current="view.ws" :counts="counts" :late="lateSpaces" @go="id => { if (view.mode === 'search') view.mode = 'all'; goSpace(id) }" @add="addSpace" @rename="renameSpace" @remove="menu = { ...menu!, kind: 'wsdel', id: $event }" />
  </Pop>
  <Pop v-else-if="menu?.kind === 'sort'" :x="menu.x" :y="menu.y" :label="tr('Sıralama')" @close="menu = null">
    <button v-for="[k, label] in view.mode === 'notes' ? NOTE_SORTS : SORTS" :key="k" type="button" :class="{ on: k === sortKey }" @click="setSort(k)">{{ tr(label) }}<Icon v-if="k === sortKey" name="check" /></button>
  </Pop>
  <Pop v-else-if="menu?.kind === 'trashed' && menuTrash" key="trashed" :x="menu.x" :y="menu.y" :label="tr('Çöp kutusu')" @close="menu = null">
    <button class="mi" type="button" @click="untrash(menuTrash)"><Icon name="back" />{{ tr('Geri yükle') }}</button>
    <button v-for="s in spaces.filter(x => x.id !== menuTrash!.ws)" :key="s.id" type="button" class="mi" @click="untrash(menuTrash, s.id)"><Icon name="move" />{{ tr('Taşı: {x}', { x: s.name }) }}</button>
    <button type="button" class="mi late" @click="menu = { ...menu!, kind: 'purge' }"><Icon name="trash" />{{ tr('Kalıcı sil') }}</button>
  </Pop>
  <Confirm
    v-else-if="menu?.kind === 'purge'" key="purge" :title="menuTrash ? tr('Kalıcı silinsin mi?') : tr('Çöp boşaltılsın mı?')" :what="menuTrash?.title" :ok="menuTrash ? tr('Kalıcı sil') : tr('Çöpü boşalt')"
    :text="menuTrash ? tr('Bu geri alınamaz.') : tr('{n} kayıt kalıcı silinir, geri alınamaz.', { n: trashed.length })" @close="menu = null" @ok="purge(menu!.id)"
  />
  <Confirm
    v-else-if="menu?.kind === 'wsdel'" key="wsdel" :title="tr('Alan silinsin mi?')" :what="wsName(menu.id)" :ok="tr('Sil')"
    :text="totals[menu.id] ? tr('İçindeki {n} kayıt da silinir.', { n: totals[menu.id] }) : tr('İçinde kayıt yok.')" @close="menu = null" @ok="removeSpace(menu!.id)"
  />
  <Pop v-else-if="menu?.kind === 'bulk'" key="bulk" :x="menu.x" :y="menu.y" :label="tr('İşlemler')" @close="menu = null">
    <h2>{{ tr('{n} seçili', { n: sel.size }) }}</h2>
    <button v-if="view.mode === 'all'" type="button" class="donebtn" @click="bulk('done')"><Icon name="check" />{{ tr('Tamamlandı') }}</button>
    <button class="mi" v-if="view.mode === 'notes'" type="button" @click="menu = { ...menu!, kind: 'bulkfolder' }"><Icon name="folder" />{{ tr('Klasöre taşı') }}</button>
    <button v-for="s in spaces.filter(x => x.id !== view.ws)" :key="s.id" type="button" class="mi" @click="bulk('move', s.id)"><Icon name="move" />{{ tr('Taşı: {x}', { x: s.name }) }}</button>
    <button type="button" class="mi late" @click="bulk('trash')"><Icon name="trash" />{{ tr('Sil') }}</button>
  </Pop>
  <Pop v-else-if="menu?.kind === 'bulkfolder'" key="bulkfolder" :x="menu.x" :y="menu.y" :label="tr('Klasör')" @close="menu = null">
    <FolderMenu :folders="dirPaths(view.ws)" :current="picks.find(n => n.folder)?.folder" @set="bulk('folder', $event)" />
  </Pop>
  <Pop v-else-if="menu?.kind === 'newdir' || menu?.kind === 'subdir'" :key="menu.kind" :x="menu.x" :y="menu.y" :label="tr('Yeni klasör')" @close="menu = null">
    <NameForm :label="menu.id ? tr('{x} içinde yeni klasör', { x: leaf(menu.id) }) : tr('Yeni klasör')" :ok="tr('Ekle')" @set="addFolder([menu!.id, $event].filter(Boolean).join('/'))" />
  </Pop>
  <Pop v-else-if="menu?.kind === 'renamedir'" key="renamedir" :x="menu.x" :y="menu.y" :label="tr('Yeniden adlandır')" @close="menu = null">
    <NameForm :label="tr('Yeniden adlandır')" :value="leaf(menu.id)" :ok="tr('Tamam')" @set="renameFolder(menu!.id, $event)" />
  </Pop>
  <Pop v-else-if="menu?.kind === 'dir'" key="dir" :x="menu.x" :y="menu.y" :label="tr('Klasör menüsü')" @close="menu = null">
    <button type="button" class="mi" @click="startAdd('note', menu!.id)"><Icon name="note" />{{ tr('Bu klasöre not ekle') }}</button>
    <button type="button" class="mi" @click="menu = { ...menu!, kind: 'subdir' }"><Icon name="newdir" />{{ tr('Alt klasör ekle') }}</button>
    <button type="button" class="mi" @click="menu = { ...menu!, kind: 'renamedir' }"><Icon name="pen" />{{ tr('Yeniden adlandır') }}</button>
    <hr><button type="button" class="mi late" :title="tr('İçindeki notlar silinmez, bir üst klasöre geçer')" @click="removeFolder(menu!.id)"><Icon name="trash" />{{ tr('Klasörü kaldır') }}</button>
  </Pop>
  <Pop v-else-if="menu?.kind === 'folder' && menuNote" :key="'folder' + menu.id" :x="menu.x" :y="menu.y" :label="tr('Klasör')" @close="menu = null">
    <FolderMenu :folders="dirPaths(menuNote.ws)" :current="menuNote.folder" @set="setFolder(menuNote.id, $event)" />
  </Pop>
  <Pop v-else-if="menu?.kind === 'link' && menuNote" :key="'link' + menu.id" class="wide" :x="menu.x" :y="menu.y" :label="tr('Link')" @close="menu = null">
    <LinkMenu :link="menuNote.link" :full="view.linkFull" @set="setLink(menuNote.id, $event)" @full="view.linkFull = $event" />
  </Pop>
  <Pop v-else-if="menu?.kind === 'tab'" :key="'tab' + menu.id" :x="menu.x" :y="menu.y" :label="tr('Sekme menüsü')" @close="menu = null">
    <button v-for="[k, label] in TAB_MENU" :key="k" type="button" :disabled="keepAfter(k, menu.id).length === tabs.length" @click="closeTabs(k, menu!.id)">{{ tr(label) }}</button>
    <hr>
    <h2>{{ tr('Öneme göre kapat') }}</h2>
    <button v-for="(name, i) in LEVELS" :key="name" type="button" class="bylevel" :disabled="!tabsAt(i + 1)" @click="closeLevel(i + 1)"><i class="lvl" :class="'p' + (i + 1)" />{{ tr(name) }}<small>{{ tabsAt(i + 1) }}</small></button>
  </Pop>
  <Pop v-else-if="menu?.kind === 'level' && menuNote" :key="'level' + menu.id" :x="menu.x" :y="menu.y" :label="tr('Önem')" @close="menu = null">
    <button v-for="(name, i) in LEVELS" :key="name" type="button" class="bylevel" :aria-pressed="menuNote.priority === i + 1" @click="setPriority(menuNote.id, i + 1)"><i class="lvl" :class="'p' + (i + 1)" />{{ tr(name) }}<Icon v-if="menuNote.priority === i + 1" name="check" /></button>
    <template v-if="menuNote.priority"><hr><button type="button" class="mi" @click="setPriority(menuNote.id, 0)"><Icon name="close" />{{ tr('Önemi kaldır') }}</button></template>
  </Pop>
  <Pop v-else-if="menu && menuNote" :key="menu.id" :x="menu.x" :y="menu.y" :label="tr('Not menüsü')" @close="menu = null">
    <button v-if="menu.kind === 'note' && menuNote.id !== DRAFT && menuNote.kind === 'task'" type="button" class="donebtn" @click="setDone(menuNote.id, !menuNote.done)"><Icon :name="menuNote.done ? 'back' : 'check'" />{{ menuNote.done ? tr('Geri al') : tr('Tamamlandı') }}</button>
    <Levels v-if="menu.kind === 'note' && menuNote.kind === 'task'" :value="menuNote.priority" @set="setPriority(menuNote.id, $event)" />
    <DueMenu v-if="menu.kind === 'due' || menuNote.kind === 'task'" :note="menuNote" @set="setDue(menuNote.id, $event)" @repeat="setRepeat(menuNote.id, $event)" />
    <template v-if="menu.kind === 'note'">
      <button class="mi" v-if="menuNote.kind === 'note' && menuNote.id !== DRAFT" type="button" @click="copyNote(menuNote.id)"><Icon name="copy" />{{ tr('Kopyala') }}</button>
      <button class="mi" v-if="menuNote.kind === 'note' && menuNote.id !== DRAFT" type="button" @click="setPinned(menuNote.id, !menuNote.pinned)"><Icon name="pin" />{{ menuNote.pinned ? tr('Sabitlemeyi kaldır') : tr('Sabitle') }}</button>
      <button class="mi" v-if="menuNote.kind === 'note'" type="button" @click="menu = { ...menu!, kind: 'folder' }"><Icon name="folder" />{{ tr('Klasöre taşı') }}</button>
      <hr v-if="menuNote.kind === 'task'">
      <button class="mi" type="button" @click="setKind(menuNote.id, menuNote.kind === 'task' ? 'note' : 'task')"><Icon :name="menuNote.kind === 'task' ? 'note' : 'todo'" />{{ menuNote.kind === 'task' ? tr('Nota çevir') : tr('Yapılacağa çevir') }}</button>
      <button class="mi" v-if="!menuNote.done && menuNote.ws === view.ws && view.mode === (menuNote.kind === 'task' ? 'all' : 'notes')" type="button" @click="startPick(menuNote.id)"><Icon name="readall" />{{ tr('Seç') }}</button>
      <hr v-if="menuNote.kind === 'note'">
      <button v-for="s in spaces.filter(x => x.id !== menuNote!.ws)" :key="s.id" type="button" class="mi" @click="move(menuNote.id, s.id)"><Icon name="move" />{{ tr('Taşı: {x}', { x: s.name }) }}</button>
      <button type="button" class="mi late" @click="trash(menuNote.id)"><Icon name="trash" />{{ tr('Sil') }}</button>
    </template>
  </Pop>
  <Settings v-if="settings && info" :info="info" :ws="view.ws" @close="settings = false" @theme="setTheme" @lang="setLang" @autostart="setAutostart" @quick="setQuick" @imported="imported" @export="openExport" @before-export="async done => { await ed?.flush(); done() }" />
  <Palette v-if="palette" :notes="notes" :spaces="spaces" :recent="view.recent" :current="cur?.id" @close="palette = false" @open="jumpTo" />
  <Export v-if="exporting" :notes="notes" :spaces="spaces" :ws="view.ws" @close="exporting = false" />
  <div v-if="toast" class="toast" role="status"><span>{{ toast.text }}</span><button v-if="toast.back" type="button" @click="toast.back()">{{ tr('Geri al') }}</button></div>
</template>
