import type { Lang } from './i18n'

export interface NoteMeta {
  created: string
  /** Kartta görünen kısa açıklama. */
  desc?: string
  /** Hatırlatmanın kurulduğu an; süre çizgisi buradan başlar. */
  from?: string
  due?: string
  /** Geçmiş hatırlatmanın okundu yapıldığı an; tarih değişince silinir. */
  seen?: string
  /** Tekrar kuralı (shared/repeat.ts); tiklenince bitmez, sıradaki tarihe geçer. */
  repeat?: string
  /** Tamamlandığı an. */
  done?: string
}

/** task: tiklenip biten iş. note: tiklenmeyen, elde tutulan not. */
export type Kind = 'task' | 'note'
export interface NoteInfo extends NoteMeta { id: string; ws: string; title: string; kind: Kind; /** Klasör yolu, 'iş/api' gibi; boşsa klasörsüz. */ folder?: string; /** Jira görevi gibi bir adres. */ link?: string; /** Notlar ağacının üstünde de durur. */ pinned?: boolean; /** 1 düşük … 4 kritik; yoksa önem verilmemiş. */ priority?: number }
export interface Workspace { id: string; name: string }
export interface Folder { ws: string; path: string }
export interface NotePatch { title?: string; desc?: string; body?: string }
export interface NewNote { ws: string; title: string; desc: string; due: string | null; body: string; priority?: number; kind?: Kind; folder?: string; link?: string; repeat?: string }
/** Çöp kutusundaki kayıt. gone: alanı da silinmiş. */
export interface Trashed { id: string; title: string; desc: string; kind: Kind; ws: string; wsName: string; gone: boolean; deleted: string }
export type BulkOp = 'trash' | 'restore' | 'done' | 'undone' | 'folder' | 'move'
export interface Hit { id: string; snippet: string }
export interface ImportResult { added: number; updated: number; same: number }
/** 'system' ya da shared/themes.ts içindeki bir kimlik. */
export type Theme = string

export interface AppInfo { theme: Theme; lang: Lang; version: string; autostart: boolean; canAutostart: boolean; /** Hızlı not: 'command' ise kısayolu masaüstü ayarından kullanıcı bağlar. */ quick: { mode: 'command' | 'key'; on: boolean; text: string } }

export interface Api {
  info(): Promise<AppInfo>
  setTheme(theme: Theme): Promise<void>
  setLang(lang: Lang): Promise<void>
  setAutostart(on: boolean): Promise<boolean>
  list(): Promise<NoteInfo[]>
  body(id: string): Promise<string>
  /** withDone: tamamlananlar da aransın mı. */
  search(q: string, withDone?: boolean): Promise<Hit[]>
  create(n: NewNote): Promise<string>
  save(id: string, patch: NotePatch): Promise<void>
  /** Uygulama kapanırken son değişiklikler; id null ise yeni not. */
  lastSave(id: string | null, data: NotePatch | NewNote): void
  setDue(id: string, due: string | null): Promise<void>
  setPriority(id: string, level: number): Promise<void>
  setDone(id: string, on: boolean): Promise<void>
  setRepeat(id: string, rule: string | null): Promise<void>
  setPinned(id: string, on: boolean): Promise<void>
  bulk(ids: string[], op: BulkOp, arg?: string): Promise<void>
  trashed(): Promise<Trashed[]>
  /** Çöpte başlık, açıklama, içerik ve linkte arar; bulunanların id'leri. */
  searchTrash(q: string): Promise<string[]>
  /** Kalıcı siler; ids null ise bütün çöp. */
  purge(ids: string[] | null): Promise<void>
  setQuick(on: boolean): Promise<boolean>
  quickNote(n: NewNote): Promise<void>
  closeQuick(): void
  onChanged(cb: () => void): void
  onQuickShown(cb: () => void): void
  move(id: string, ws: string): Promise<void>
  trash(id: string): Promise<void>
  /** ws verilirse oraya, yoksa kendi alanına döner; o da silinmişse ilk alana. */
  restore(id: string, ws?: string): Promise<void>
  workspaces(): Promise<Workspace[]>
  addWorkspace(name: string): Promise<string>
  renameWorkspace(id: string, name: string): Promise<void>
  /** İçindeki kayıtlarla birlikte siler. */
  removeWorkspace(id: string): Promise<void>
  restoreWorkspace(id: string): Promise<void>
  setKind(id: string, kind: Kind): Promise<void>
  setFolder(id: string, path: string): Promise<void>
  setLink(id: string, link: string): Promise<void>
  /** Alanda şu ana kadar geçmiş hatırlatmaları okundu yapar. */
  markRead(ws: string): Promise<number>
  folders(): Promise<Folder[]>
  addFolder(ws: string, path: string): Promise<string>
  renameFolder(ws: string, from: string, to: string): Promise<string>
  /** Klasörü kaldırır, içindekiler bir üst klasöre geçer. */
  removeFolder(ws: string, path: string): Promise<void>
  /** ids null ise her şey. Vazgeçilirse null. */
  exportNotes(ids: string[] | null): Promise<string | null>
  importFiles(ws: string): Promise<ImportResult | null>
  windowAction(a: 'min' | 'max' | 'close'): void
  openLink(url: string): void
  onOpen(cb: (id: string) => void): void
}
