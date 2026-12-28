<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { inDir, leaf, parent } from '../../shared/folders'
import type { Row } from '../../shared/folders'
import Icon from './Icon.vue'
import { tr } from '../../shared/i18n'

/** Notlar ekranındaki dosya ağacı. Notlar ve klasörler sürüklenip klasöre bırakılır. */
const props = defineProps<{ rows: Row[]; current?: string; held?: string; picked: Set<string> }>()
export type Dragged = { kind: 'note' | 'dir'; id: string; from: string }
const emit = defineEmits<{ open: [id: string]; fold: [path: string]; add: [path: string]; copy: [id: string]; noteMenu: [e: MouseEvent, id: string]; dirMenu: [e: MouseEvent, path: string]; move: [what: Dragged, to: string] }>()

const drag = ref<Dragged | null>(null)
const over = ref<string | null>(null) // bırakılacak klasör; '' klasörsüz
let timer: ReturnType<typeof setTimeout> | undefined
function start(e: DragEvent, d: Dragged) {
  e.dataTransfer!.setData('application/x-tiknot', d.id) // düz metin değil: editöre bırakılınca yazı eklenmesin
  e.dataTransfer!.effectAllowed = 'move'
  setTimeout(() => { drag.value = d }) // sürükleme başlarken DOM değişirse Chromium vazgeçiyor
}
function end() { clearTimeout(timer); drag.value = null; over.value = null }
onBeforeUnmount(end)
/** Seçili not sürükleniyorsa bütün seçilenler gider; biri zaten hedefte olsa da ötekiler taşınabilmeli. */
const froms = (d: Dragged) => d.kind === 'note' && props.picked.has(d.id) ? props.rows.flatMap(r => 'note' in r && props.picked.has(r.note.id) ? [r.note.folder ?? ''] : []) : [d.from]
const allowed = (d: Dragged, to: string) => froms(d).some(f => f !== to) && !(d.kind === 'dir' && inDir(to, d.id))
function hover(e: DragEvent) {
  const d = drag.value
  if (!d) return
  const el = e.target as HTMLElement, to = el.closest<HTMLElement>('[data-dir]')?.dataset.dir ?? ''
  const ok = !el.closest('.pinned') && allowed(d, to)
  if (ok) { e.preventDefault(); e.dataTransfer!.dropEffect = 'move' }
  const next = ok ? to : null
  if (next === over.value) return
  over.value = next
  clearTimeout(timer)
  // Kapalı klasörün üstünde beklenince açılır, alt klasöre bırakılabilsin
  if (next && props.rows.some(r => 'path' in r && r.path === next && r.shut)) timer = setTimeout(() => emit('fold', next), 650)
}
function leave(e: DragEvent) { if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) { over.value = null; clearTimeout(timer) } }
function drop(e: DragEvent) {
  const d = drag.value, to = over.value
  end()
  if (!d || to === null) return
  e.preventDefault()
  emit('move', d, to)
}
type NoteRow = Extract<Row, { note: unknown }>
const pins = computed(() => props.rows.filter((r): r is NoteRow => 'note' in r && !!r.pin))
const body = computed(() => props.rows.filter(r => 'path' in r || !r.pin))
const lit = (dir: string) => !!over.value && inDir(dir, over.value)
const zone = computed(() => !!drag.value && froms(drag.value).some(Boolean))
</script>

<template>
  <div class="ntree" :class="{ dragging: drag }" data-dir="" @dragover="hover" @dragleave="leave" @drop="drop" @dragend="end">
    <div v-if="pins.length" class="pinned">
      <h2><Icon name="pin" />{{ tr('Sabitlenenler') }}</h2>
      <div
        v-for="r in pins" :key="r.note.id" class="trow tnote" :data-note="r.note.id" :class="{ on: r.note.id === current, held: held === r.note.id, picked: picked.has(r.note.id) }" @contextmenu.prevent="emit('noteMenu', $event, r.note.id)"
      >
        <button type="button" class="tname" :aria-current="r.note.id === current" :title="[r.note.title, r.note.folder].filter(Boolean).join('\n')" @click="emit('open', r.note.id)"><Icon name="note" /><span>{{ r.note.title }}</span></button>
        <button type="button" class="tact" :title="tr('Kopyala: ilk kod bloğu, yoksa bütün not')" :aria-label="tr('Kopyala')" @click="emit('copy', r.note.id)"><Icon name="copy" /></button>
      </div>
    </div>
    <template v-for="r in body" :key="'path' in r ? '/' + r.path : r.note.id">
      <div
        v-if="'path' in r" class="trow tdir" :data-dir="r.path" draggable="true"
        :class="{ held: held === r.path, lit: lit(r.path), target: over === r.path, moving: drag?.kind === 'dir' && drag.id === r.path }"
        @dragstart="start($event, { kind: 'dir', id: r.path, from: parent(r.path) })" @contextmenu.prevent="emit('dirMenu', $event, r.path)"
      >
        <i v-for="n in r.depth" :key="n" class="guide" />
        <button type="button" class="tname" :aria-expanded="!r.shut" :title="r.path" @click="emit('fold', r.path)"><Icon name="right" class="caret" /><Icon :name="r.shut ? 'folder' : 'folderopen'" class="fold-ic" /><span>{{ r.name }}</span></button>
        <button type="button" class="tact" :title="tr('Bu klasöre not ekle')" :aria-label="tr('{x} klasörüne not ekle', { x: r.name })" @click="emit('add', r.path)"><Icon name="plus" /></button>
        <small>{{ r.count }}</small>
      </div>
      <div
        v-else class="trow tnote" :data-note="r.note.id" :data-dir="r.note.folder ?? ''" draggable="true"
        :class="{ on: r.note.id === current, held: held === r.note.id, lit: lit(r.note.folder ?? ''), picked: picked.has(r.note.id), moving: drag?.id === r.note.id || (!!drag && picked.has(drag.id) && picked.has(r.note.id)) }"
        @dragstart="start($event, { kind: 'note', id: r.note.id, from: r.note.folder ?? '' })" @contextmenu.prevent="emit('noteMenu', $event, r.note.id)"
      >
        <i v-for="n in r.depth" :key="n" class="guide" />
        <button type="button" class="tname" :aria-current="r.note.id === current" :title="[r.note.title, r.note.desc].filter(Boolean).join('\n')" @click="emit('open', r.note.id)"><Icon name="note" /><span>{{ r.note.title }}</span></button>
        <button type="button" class="tact" :title="tr('Kopyala: ilk kod bloğu, yoksa bütün not')" :aria-label="tr('Kopyala')" @click="emit('copy', r.note.id)"><Icon name="copy" /></button>
      </div>
    </template>
    <div v-if="zone" class="rootzone" :class="{ target: over === '' }" data-dir="">{{ drag!.kind === 'dir' ? tr('En üste taşı: {x}', { x: leaf(drag!.id) }) : tr('Klasörden çıkarmak için buraya bırak') }}</div>
  </div>
</template>
