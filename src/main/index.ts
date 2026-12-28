import { BrowserWindow, Menu, Notification, Tray, app, dialog, globalShortcut, ipcMain, nativeImage, powerMonitor, shell } from 'electron'
import type { IpcMainEvent, IpcMainInvokeEvent } from 'electron'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { APP_NAME } from '../shared/brand'
import { localIso } from '../shared/due'
import { isLang, tr, useLang } from '../shared/i18n'
import type { Lang } from '../shared/i18n'
import type { AppInfo, ImportResult, Theme } from '../shared/types'
import { isTheme } from '../shared/themes'
import { nextAlert, prune } from './reminders'
import { Store } from './store'

// Denemeler gerçek notlara dokunmasın diye iki klasör de dışarıdan verilebilir.
if (process.env.TIKNOT_DATA) app.setPath('userData', process.env.TIKNOT_DATA)
let store: Store

const icon = nativeImage.createFromPath(join(app.getAppPath(), 'build/icon.png'))
const stateFile = () => join(app.getPath('userData'), 'state.json')
const state: { theme: Theme; lang: Lang; notified: string[]; trayHint: boolean; quick: boolean } = { theme: 'system', lang: 'tr', notified: [], trayHint: false, quick: false }
useLang(() => state.lang)

let win: BrowserWindow | null = null
let quick: BrowserWindow | null = null
let tray: Tray | null = null
let quitting = false
const shown = new Set<Notification>() // çöp toplayıcı tıklama olayını silmesin

function saveState() {
  mkdirSync(app.getPath('userData'), { recursive: true })
  writeFileSync(stateFile(), JSON.stringify(state))
}

const linux = process.platform === 'linux', mac = process.platform === 'darwin'

// Oturum açılışında başlatma: Linux'ta standart ~/.config/autostart kaydı, Windows ve macOS'ta sistemin kendi listesi.
const autoFile = () => join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'autostart', 'tiknot.desktop')
const login = { args: ['--hidden'] } // macOS yok sayar, orada wasOpenedAtLogin'e bakılır
const canAutostart = () => linux ? !!process.env.APPIMAGE : app.isPackaged
const autostart = () => linux ? existsSync(autoFile()) : canAutostart() && app.getLoginItemSettings(login).openAtLogin
function setAutostart(on: boolean) {
  if (!linux) {
    if (canAutostart()) app.setLoginItemSettings({ openAtLogin: on, ...login })
    return autostart()
  }
  const exe = process.env.APPIMAGE
  if (on && exe) {
    mkdirSync(join(autoFile(), '..'), { recursive: true })
    const quoted = exe.replace(/(["`$\\])/g, '\\$1').replace(/%/g, '%%')
    writeFileSync(autoFile(), `[Desktop Entry]\nType=Application\nName=${APP_NAME}\nExec="${quoted}" --hidden\nTerminal=false\n`)
  } else if (!on) rmSync(autoFile(), { force: true })
  return autostart()
}

function show() {
  if (!win) return
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
}

function notify(title: string, body: string, open?: string) {
  if (!Notification.isSupported()) return false
  const n = new Notification({ title, body, icon, urgency: 'normal' })
  shown.add(n)
  n.on('click', () => { show(); if (open) win?.webContents.send('open', open) })
  n.on('close', () => shown.delete(n))
  n.show()
  return true
}

function tick() {
  const notes = store.list()
  const done = prune(notes, new Set(state.notified))
  const a = nextAlert(notes, done, new Date())
  if (a && notify(a.title, a.body, a.open)) a.keys.forEach(k => done.add(k))
  if (done.size !== state.notified.length || a) { state.notified = [...done]; saveState() }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1180, height: 800, minWidth: 560, minHeight: 480, show: false, icon, title: APP_NAME, frame: false, autoHideMenuBar: true,
    webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: true, contextIsolation: true, spellcheck: false },
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', e => e.preventDefault())
  win.webContents.session.setPermissionRequestHandler((_w, p, cb) => cb(p === 'clipboard-sanitized-write'))
  win.once('ready-to-show', () => { if (!process.argv.includes('--hidden') && !process.argv.includes('--quick') && !(mac && app.getLoginItemSettings().wasOpenedAtLogin)) show() })
  win.on('close', e => {
    if (quitting) return
    e.preventDefault()
    win?.hide()
    if (!state.trayHint) {
      state.trayHint = true; saveState()
      notify(tr('{x} çalışmaya devam ediyor', { x: APP_NAME }), tr('Hatırlatmalar için sistem tepsisinde duruyor. Kapatmak için tepsi simgesine sağ tıkla.'))
    }
  })
  if (process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else win.loadFile(join(__dirname, '../renderer/index.html'))
}

// Hızlı not: küçük pencere. Linux'ta (Wayland) uygulama genel kısayol alamaz, masaüstü `--quick` komutunu bir kısayola bağlar.
const QUICK_KEY = mac ? 'Command+Alt+N' : 'Control+Alt+N'
function setQuick(on: boolean) {
  if (linux) return false
  globalShortcut.unregister(QUICK_KEY)
  return on && globalShortcut.register(QUICK_KEY, showQuick)
}
const quickCommand = () => `"${process.env.APPIMAGE ?? process.execPath}" --quick`
function showQuick() {
  if (quick) { quick.show(); quick.focus(); quick.webContents.send('quick-shown'); return }
  const q = quick = new BrowserWindow({
    width: 480, height: 236, show: false, resizable: false, maximizable: false, minimizable: false, fullscreenable: false, alwaysOnTop: true, center: true, icon, title: tr('Hızlı not'), frame: false,
    webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: true, contextIsolation: true, spellcheck: false },
  })
  q.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  q.webContents.on('will-navigate', e => e.preventDefault())
  q.once('ready-to-show', () => { q.show(); q.focus() })
  q.on('close', e => { if (!quitting) { e.preventDefault(); q.hide() } }) // yarım yazı kaybolmasın
  q.on('closed', () => { quick = null })
  if (process.env.ELECTRON_RENDERER_URL) q.loadURL(`${process.env.ELECTRON_RENDERER_URL}#quick`)
  else q.loadFile(join(__dirname, '../renderer/index.html'), { hash: 'quick' })
}

const trayMenu = () => tray?.setContextMenu(Menu.buildFromTemplate([
  { label: tr('Notları aç'), click: show },
  { label: tr('Hızlı not'), click: showQuick },
  { type: 'separator' },
  { label: tr('Çık'), click: () => app.quit() },
]))
function createTray() {
  tray = new Tray(icon.resize(mac ? { width: 18, height: 18 } : { width: 32, height: 32 }))
  tray.setToolTip(APP_NAME)
  trayMenu()
  tray.on('click', show)
}

function wireIpc() {
  const own = (e: IpcMainEvent | IpcMainInvokeEvent) => e.senderFrame === win?.webContents.mainFrame
  const ownQuick = (e: IpcMainEvent | IpcMainInvokeEvent) => !!quick && e.senderFrame === quick.webContents.mainFrame
  const forQuick = ['info', 'workspaces', 'quick-note'] // küçük pencerenin erişebildiği her şey
  const on = (ch: string, fn: (...a: any[]) => unknown) => ipcMain.handle(ch, (e, ...a) => {
    if (!own(e) && !(ownQuick(e) && forQuick.includes(ch))) throw new Error('Yetkisiz')
    return fn(...a)
  })
  on('info', (): AppInfo => ({ theme: isTheme(state.theme) ? state.theme : 'system', lang: state.lang, version: app.getVersion(), autostart: autostart(), canAutostart: canAutostart(), quick: { mode: linux ? 'command' : 'key', on: state.quick, text: linux ? quickCommand() : QUICK_KEY.replace('Command', '⌘').replace('Control', 'Ctrl') } }))
  on('quick', v => { state.quick = setQuick(!!v); saveState(); return state.quick })
  on('quick-note', n => { store.create(n); quick?.hide(); win?.webContents.send('changed') })
  ipcMain.on('quick-close', e => { if (ownQuick(e)) quick?.hide() })
  on('theme', t => { state.theme = isTheme(t) ? t : 'system'; saveState() })
  on('lang', l => { if (isLang(l)) { state.lang = l; saveState(); trayMenu() } })
  on('autostart', v => setAutostart(!!v))
  for (const m of ['list', 'body', 'search', 'create', 'save', 'setDue', 'setPriority', 'setDone', 'move', 'trash', 'restore', 'workspaces', 'addWorkspace', 'renameWorkspace', 'removeWorkspace', 'restoreWorkspace', 'setKind', 'setFolder', 'setLink', 'markRead', 'folders', 'addFolder', 'renameFolder', 'removeFolder', 'setRepeat', 'setPinned', 'bulk', 'trashed', 'searchTrash', 'purge'] as const) {
    on(m, (...a) => (store[m] as (...x: unknown[]) => unknown).apply(store, a.slice(0, m === 'create' || m === 'markRead' ? 1 : m === 'renameFolder' || m === 'bulk' ? 3 : 2)))
  }
  on('export', async ids => {
    if (ids !== null && !(Array.isArray(ids) && ids.length && ids.every(x => typeof x === 'string'))) throw new Error('Geçersiz seçim')
    const r = await dialog.showSaveDialog(win!, { title: tr('Dışarı aktar'), defaultPath: join(app.getPath('documents'), `tiknot-${ids ? `${tr('secili')}-` : ''}${localIso(new Date()).slice(0, 10)}.db`), filters: [{ name: tr('{x} yedeği', { x: APP_NAME }), extensions: ['db'] }] })
    if (r.canceled || !r.filePath) return null
    store.exportTo(r.filePath, ids ?? undefined)
    return r.filePath
  })
  on('import', async ws => {
    const r = await dialog.showOpenDialog(win!, { title: tr('Notları içe aktar'), properties: ['openFile', 'multiSelections'], filters: [{ name: tr('{x} yedeği veya Markdown', { x: APP_NAME }), extensions: ['db', 'md'] }] })
    if (r.canceled || !r.filePaths.length) return null
    const sum: ImportResult = { added: 0, updated: 0, same: 0 }
    for (const f of r.filePaths) {
      if (/\.md$/i.test(f)) { store.importMarkdown(f, String(ws)); sum.added++; continue }
      const x = store.importFrom(f)
      sum.added += x.added; sum.updated += x.updated; sum.same += x.same
    }
    return sum
  })
  ipcMain.on('last-save', (e, id, data) => {
    try { if (own(e)) { if (id === null) store.create(data); else store.save(id, data) } } catch (err) { console.error(err) }
    e.returnValue = true
  })
  ipcMain.on('window', (e, a) => {
    if (!own(e) || !win) return
    if (a === 'min') win.minimize()
    else if (a === 'max') { if (win.isMaximized()) win.unmaximize(); else win.maximize() }
    else win.close()
  })
  ipcMain.on('link', (e, url) => { if (own(e) && /^(https?|mailto):/i.test(url)) void shell.openExternal(url) })
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.setAppUserModelId('org.onlinecs.tiknot') // Windows bildirimleri bunsuz göstermez
  app.on('second-instance', (_e, argv) => { if (!argv.includes('--quick')) show(); else if (app.isReady()) showQuick() })
  app.on('activate', show) // macOS: Dock simgesi
  app.on('before-quit', () => { quitting = true })
  app.on('window-all-closed', () => app.quit())
  app.whenReady().then(() => {
    let saved: Partial<typeof state> = {}
    try { saved = JSON.parse(readFileSync(stateFile(), 'utf8')); Object.assign(state, saved) } catch { /* ilk açılış */ }
    if (!isLang(saved.lang)) state.lang = app.getLocale().startsWith('tr') ? 'tr' : 'en'
    Menu.setApplicationMenu(Menu.buildFromTemplate([...(mac ? [{ role: 'appMenu' as const }] : []), { role: 'editMenu' }, { role: 'viewMenu' }]))
    try {
      if (linux && existsSync(autoFile())) setAutostart(true) // kayıt eski sürümün dosyasını göstermesin
      store = new Store(join(app.getPath('userData'), 'notes.db'), process.env.TIKNOT_DIR)
    } catch (e) {
      dialog.showErrorBox(tr('Notlar açılamadı'), String((e as Error).message))
      app.exit(1)
      return
    }
    app.on('will-quit', () => { globalShortcut.unregisterAll(); store.close() })
    wireIpc(); createWindow(); createTray()
    if (state.quick) setQuick(true)
    if (process.argv.includes('--quick')) showQuick()
    tick()
    setInterval(tick, 15_000)
    powerMonitor.on('resume', tick)
  })
}
