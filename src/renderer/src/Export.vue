<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { inDir, leaf, parent } from '../../shared/folders'
import { fold } from '../../shared/search'
import type { NoteInfo, Workspace } from '../../shared/types'
import Icon from './Icon.vue'
import type { IconName } from './icons'
import { tr } from '../../shared/i18n'

const props = defineProps<{ notes: NoteInfo[]; spaces: Workspace[]; ws: string }>()
const emit = defineEmits<{ close: [] }>()
const box = ref<HTMLDialogElement>()
const picked = ref(new Set(props.notes.filter(n => n.ws === props.ws).map(n => n.id))) // açık alan seçili başlar; tam yedek ayarlarda tek tık
const q = ref('')
const open = reactive(new Set<string>([props.ws]))
const busy = ref(false), message = ref(''), failed = ref(false)
onMounted(() => box.value!.showModal())

const PAGE = 200
const more = reactive<Record<string, number>>({})
interface Group { key: string; up: string; icon?: IconName; name: string; depth: number; own: NoteInfo[]; all: NoteInfo[]; kids: boolean }
const wanted = computed(() => {
  const t = fold(q.value.trim())
  return t ? props.notes.filter(n => fold(`${n.title}\n${n.folder ?? ''}`).includes(t)) : props.notes
})
/** Alan > tür > klasör. Üsttekini seçmek altındakilerin hepsini seçer. */
const groups = computed(() => {
  const out: Group[] = []
  for (const w of props.spaces) {
    const here = wanted.value.filter(n => n.ws === w.id)
    if (!here.length) continue
    const add = (key: string, up: string, depth: number, icon: IconName | undefined, name: string, all: NoteInfo[], own: NoteInfo[], kids: boolean) => { if (all.length) out.push({ key, up, depth, icon, name, all, own, kids }) }
    const tasks = here.filter(n => n.kind === 'task'), done = tasks.filter(n => n.done), notes = here.filter(n => n.kind === 'note')
    const paths = [...new Set(notes.flatMap(n => { const p = (n.folder ?? '').split('/').filter(Boolean); return p.map((_, i) => p.slice(0, i + 1).join('/')) }))]
    // Bölüm işareti en küçük karakter: 'iş/api', 'iş 2'den önce gelsin
    paths.sort((x, y) => x.replaceAll('/', '\u0001').localeCompare(y.replaceAll('/', '\u0001'), 'tr', { numeric: true }))
    add(w.id, '', 0, undefined, w.name, here, [], true)
    add(`${w.id}|task`, w.id, 1, 'todo', tr('Yapılacaklar'), tasks, tasks.filter(n => !n.done), done.length > 0)
    add(`${w.id}|done`, `${w.id}|task`, 2, 'check', tr('Tamamlananlar'), done, done, false)
    add(`${w.id}|note`, w.id, 1, 'note', tr('Notlar'), notes, notes.filter(n => !n.folder), paths.length > 0)
    for (const p of paths) add(`${w.id}|note/${p}`, `${w.id}|note${parent(p) && `/${parent(p)}`}`, 1 + p.split('/').length, 'folder', leaf(p), notes.filter(n => inDir(n.folder ?? '', p)), notes.filter(n => n.folder === p), paths.some(x => parent(x) === p))
  }
  return out
})
const byKey = computed(() => new Map(groups.value.map(g => [g.key, g])))
const visible = computed(() => groups.value.filter(g => { for (let k = g.up; k; k = byKey.value.get(k)?.up ?? '') if (!isOpen(k)) return false; return true }))
const quick = computed(() => [{ key: 'all', name: tr('Tümünü seç'), list: wanted.value }, { key: 'task', name: tr('Yapılacaklar'), list: wanted.value.filter(n => n.kind === 'task') }, { key: 'note', name: tr('Notlar'), list: wanted.value.filter(n => n.kind === 'note') }])

const count = (l: NoteInfo[]) => l.reduce((a, n) => a + Number(picked.value.has(n.id)), 0)
const state = (l: NoteInfo[]) => { const c = count(l); return { checked: !!c && c === l.length, indeterminate: !!c && c < l.length } }
function set(l: NoteInfo[], on: boolean) {
  const s = new Set(picked.value)
  for (const n of l) { if (on) s.add(n.id); else s.delete(n.id) }
  picked.value = s; message.value = ''
}
const on = (e: Event) => (e.target as HTMLInputElement).checked
/** Seçimin hangi alanlardan geldiği altta yazar. */
const summary = computed(() => {
  const names = props.spaces.filter(w => props.notes.some(n => n.ws === w.id && picked.value.has(n.id))).map(w => w.name)
  return names.length ? tr('Alanlar: {x}', { x: names.length > 3 ? `${names.slice(0, 3).join(', ')} +${names.length - 3}` : names.join(', ') }) : tr('Hiçbir şey seçilmedi')
})
const hidden = computed(() => picked.value.size - count(wanted.value))
const isOpen = (k: string) => open.has(k) || !!q.value.trim()
const toggle = (k: string) => { if (open.has(k)) open.delete(k); else open.add(k) }

async function save() {
  busy.value = true; message.value = ''; failed.value = false
  try {
    const f = await window.api.exportNotes(picked.value.size === props.notes.length ? null : [...picked.value])
    if (f) message.value = tr('Kaydedildi: {x}', { x: f })
  } catch (e) {
    failed.value = true
    message.value = String((e as Error).message).replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '')
  }
  busy.value = false
}
</script>

<template>
  <dialog ref="box" class="settings export" aria-labelledby="et" @close="emit('close')" @mousedown.self="box!.close()">
    <div>
      <header><h1 id="et">{{ tr('Seçerek dışarı aktar') }}</h1><button type="button" class="ib" :aria-label="tr('Kapat')" @click="box!.close()"><Icon name="close" /></button></header>
      <div class="find"><Icon name="search" /><input v-model="q" type="search" :placeholder="tr('Başlık veya klasör ara')" :aria-label="tr('Başlık veya klasör ara')"></div>
      <div class="quick"><label v-for="k in quick" :key="k.key" :data-quick="k.key"><input type="checkbox" v-bind="state(k.list)" :disabled="!k.list.length" @change="set(k.list, on($event))">{{ k.name }}<small>{{ count(k.list) }} / {{ k.list.length }}</small></label></div>
      <div class="tree">
        <p v-if="!groups.length">{{ tr('Eşleşen not yok.') }}</p>
        <template v-for="g in visible" :key="g.key">
          <div class="grouprow" :class="{ wsrow: !g.depth }" :data-key="g.key" :style="{ paddingLeft: g.depth * 18 + 'px' }">
            <button type="button" class="fold" :aria-expanded="isOpen(g.key)" :aria-label="g.name" :disabled="!g.own.length && !g.kids" @click="toggle(g.key)"><Icon name="right" /></button>
            <label><input type="checkbox" v-bind="state(g.all)" @change="set(g.all, on($event))"><Icon v-if="g.icon" :name="g.icon" :class="{ 'fold-ic': g.icon === 'folder' }" /><span>{{ g.name }}</span><small>{{ count(g.all) }} / {{ g.all.length }}</small></label>
          </div>
          <template v-if="isOpen(g.key)">
            <label v-for="n in g.own.slice(0, more[g.key] ?? PAGE)" :key="n.id" class="noterow" :style="{ paddingLeft: 50 + g.depth * 18 + 'px' }"><input type="checkbox" :checked="picked.has(n.id)" @change="set([n], on($event))"><span>{{ n.title }}</span></label>
            <button v-if="g.own.length > (more[g.key] ?? PAGE)" type="button" class="moreof" :style="{ marginLeft: 44 + g.depth * 18 + 'px' }" @click="more[g.key] = (more[g.key] ?? PAGE) + PAGE">{{ tr('{n} kayıt daha', { n: g.own.length - (more[g.key] ?? PAGE) }) }}</button>
          </template>
        </template>
      </div>
      <p v-if="message" role="status" :class="{ late: failed }">{{ message }}</p>
      <footer><span>{{ hidden ? tr('{n} seçili kayıt aramanın dışında', { n: hidden }) : summary }}</span><button type="button" class="solid" :disabled="busy || !picked.size" @click="save">{{ tr('{n} kaydı aktar', { n: picked.size }) }}</button></footer>
    </div>
  </dialog>
</template>
