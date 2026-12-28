<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { fold, mark, terms } from '../../shared/search'
import type { NoteInfo, Workspace } from '../../shared/types'
import Icon from './Icon.vue'
import { tr } from '../../shared/i18n'

/** Ctrl+P: ada göre hızlı geçiş. Boşken son açılanlar. */
const props = defineProps<{ notes: NoteInfo[]; spaces: Workspace[]; recent: string[]; current?: string }>()
const emit = defineEmits<{ close: []; open: [id: string] }>()
const box = ref<HTMLDialogElement>(), list = ref<HTMLElement>()
const q = ref(''), at = ref(0)
onMounted(() => box.value!.showModal())
const where = (n: NoteInfo) => [props.spaces.length > 1 && props.spaces.find(s => s.id === n.ws)?.name, n.folder].filter(Boolean).join(' / ')
const hits = computed(() => {
  const t = terms(q.value)
  if (!t.length) {
    const by = new Map(props.notes.map(n => [n.id, n]))
    return props.recent.filter(id => id !== props.current).flatMap(id => by.get(id) ?? []).slice(0, 10)
  }
  const score = (n: NoteInfo) => {
    const title = fold(n.title), all = `${title} ${fold(where(n))}`
    if (!t.every(x => all.includes(x))) return -1
    return (title.startsWith(t[0]) ? 4 : t.every(x => title.includes(x)) ? 2 : 0) + (n.done ? 0 : 1)
  }
  return props.notes.map(n => ({ n, s: score(n) })).filter(x => x.s >= 0).sort((a, b) => b.s - a.s || a.n.title.localeCompare(b.n.title, 'tr')).slice(0, 30).map(x => x.n)
})
watch(q, () => { at.value = 0 })
async function step(d: number) {
  if (!hits.value.length) return
  at.value = (at.value + d + hits.value.length) % hits.value.length
  await nextTick(); list.value?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })
}
function go(n?: NoteInfo) { if (n) { emit('open', n.id); box.value!.close() } }
</script>

<template>
  <dialog ref="box" class="settings palette" :aria-label="tr('Nota git')" @close="emit('close')" @mousedown.self="box!.close()">
    <div>
      <div class="find"><Icon name="search" /><input v-model="q" type="text" role="combobox" aria-expanded="true" aria-controls="pal" :aria-activedescendant="hits[at] && 'pal' + at" :placeholder="tr('Nota git: adından birkaç harf yaz')" :aria-label="tr('Nota git')" @keydown.down.prevent="step(1)" @keydown.up.prevent="step(-1)" @keydown.enter.prevent="go(hits[at])"></div>
      <h2 v-if="!q.trim() && hits.length">{{ tr('Son açılanlar') }}</h2>
      <p v-if="!hits.length">{{ q.trim() ? tr('Eşleşen not yok.') : tr('Bütün alanlarda ada göre arar.') }}</p>
      <div id="pal" ref="list" class="pallist" role="listbox">
        <button v-for="(n, i) in hits" :id="'pal' + i" :key="n.id" type="button" role="option" tabindex="-1" :aria-selected="i === at" :class="{ done: n.done }" @mousemove="at = i" @click="go(n)">
          <Icon :name="n.kind === 'task' ? 'todo' : 'note'" /><span><component :is="p.hit ? 'mark' : 'span'" v-for="(p, k) in q.trim() ? mark(n.title, q) : [{ t: n.title, hit: false }]" :key="k">{{ p.t }}</component></span><small>{{ where(n) }}</small>
        </button>
      </div>
    </div>
  </dialog>
</template>
