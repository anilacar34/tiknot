import { contextBridge, ipcRenderer } from 'electron'
import type { Api } from '../shared/types'

const call = (ch: string) => (...a: unknown[]) => ipcRenderer.invoke(ch, ...a)
const api: Api = {
  info: call('info'), setTheme: call('theme'), setLang: call('lang'), setAutostart: call('autostart'),
  list: call('list'), body: call('body'), search: call('search'), create: call('create'), save: call('save'),
  setDue: call('setDue'), setPriority: call('setPriority'), setDone: call('setDone'), move: call('move'), trash: call('trash'), restore: call('restore'),
  workspaces: call('workspaces'), addWorkspace: call('addWorkspace'), renameWorkspace: call('renameWorkspace'), removeWorkspace: call('removeWorkspace'),
  restoreWorkspace: call('restoreWorkspace'),
  setKind: call('setKind'), setFolder: call('setFolder'), setLink: call('setLink'), markRead: call('markRead'),
  folders: call('folders'), addFolder: call('addFolder'), renameFolder: call('renameFolder'), removeFolder: call('removeFolder'),
  setRepeat: call('setRepeat'), setPinned: call('setPinned'), bulk: call('bulk'), trashed: call('trashed'), searchTrash: call('searchTrash'), purge: call('purge'),
  setQuick: call('quick'), quickNote: call('quick-note'), closeQuick: () => ipcRenderer.send('quick-close'),
  onChanged: cb => { ipcRenderer.on('changed', () => cb()) },
  onQuickShown: cb => { ipcRenderer.on('quick-shown', () => cb()) },
  exportNotes: call('export'), importFiles: call('import'),
  lastSave: (id, data) => { ipcRenderer.sendSync('last-save', id, data) },
  windowAction: a => ipcRenderer.send('window', a),
  openLink: url => ipcRenderer.send('link', url),
  onOpen: cb => { ipcRenderer.on('open', (_e, id) => cb(id)) },
}
contextBridge.exposeInMainWorld('api', api)
