<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { dateLabel } from '../../shared/due'
import type { Trashed, Workspace } from '../../shared/types'
import Icon from './Icon.vue'
import TrashRow from './TrashRow.vue'
import { tr } from '../../shared/i18n'

/** open: son silinenler açık mı; h: onun en çok yüksekliği; shut: kapalı alanlar. */
export interface TrashView { open: boolean; h: number; shut: string[] }
/** Üstte son silinenler, altta alanlar: menüdeki sırayla, silinmiş alanlar en sonda. */
const props = defineProps<{ items: Trashed[]; spaces: Workspace[]; now: Date; held?: string; look: TrashView }>()
const emit = defineEmits<{ menu: [e: MouseEvent, t: Trashed]; restore: [t: Trashed]; purge: [e: MouseEvent, t: Trashed]; look: [v: Partial<TrashView>] }>()

const query = ref(''), hits = ref<Set<string> | null>(null) // null: arama yok
watch([query, () => props.items], async () => {
  const q = query.value.trim()
  if (!q) { hits.value = null; return }
  try {
    const ids = await window.api.searchTrash(q)
    if (q === query.value.trim()) hits.value = new Set(ids)
  } catch (e) { console.error(e) }
})

const shown = ref(100)
const recent = computed(() => props.items.slice(0, 20)) // zaten son silinenden eskiye sıralı
const found = computed(() => hits.value ? props.items.filter(t => hits.value!.has(t.id)) : props.items)
const groups = computed(() => {
  const by = new Map<string, Trashed[]>(props.spaces.map(s => [s.id, []]))
  for (const t of found.value) { const a = by.get(t.ws); if (a) a.push(t); else by.set(t.ws, [t]) }
  let left = shown.value
  return [...by.values()].filter(a => a.length).map(all => {
    const { ws: id, wsName: name, gone } = all[0], shut = !hits.value && props.look.shut.includes(id), items = shut ? [] : all.slice(0, left)
    left -= items.length
    return { id, name, gone, shut, count: all.length, items }
  })
})
const more = computed(() => groups.value.reduce((n, g) => n + (g.shut ? 0 : g.count - g.items.length), 0))
const fold = (id: string) => { if (!hits.value) emit('look', { shut: props.look.shut.includes(id) ? props.look.shut.filter(x => x !== id) : [...props.look.shut, id] }) }

// Tutamak: son silinenlerin boyu
const root = ref<HTMLElement>(), top = ref<HTMLElement>()
let grab: { y: number; h: number } | null = null
function size(h: number) {
  const max = Math.min(top.value!.scrollHeight, top.value!.clientHeight + root.value!.querySelector('.trashws')!.clientHeight - 110)
  emit('look', { h: Math.round(Math.max(54, Math.min(h, max))) })
}
function down(e: PointerEvent) {
  if (e.button) return
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  grab = { y: e.clientY, h: top.value!.clientHeight }
}
function drag(e: PointerEvent) { if (grab) size(grab.h + e.clientY - grab.y) }
</script>

<template>
  <div ref="root" class="trashlist">
    <div class="find"><Icon name="search" /><input v-model="query" type="search" :placeholder="tr('Çöpte ara')" :aria-label="tr('Çöpte ara')" @keydown.esc.stop="query = ''"></div>
    <template v-if="!hits">
      <button type="button" class="donetoggle" :aria-expanded="look.open" @click="emit('look', { open: !look.open })"><Icon name="right" />{{ tr('Son silinenler') }}</button>
      <template v-if="look.open">
        <div ref="top" class="trashtop" :style="{ maxHeight: look.h + 'px' }">
          <TrashRow v-for="t in recent" :key="t.id" :item="t" :sub="`${t.wsName} · ${dateLabel(t.deleted, now)}`" query="" :held="held === t.id" @menu="emit('menu', $event, t)" @restore="emit('restore', t)" @purge="emit('purge', $event, t)" />
        </div>
        <div
          class="grip" role="separator" aria-orientation="horizontal" tabindex="0" :aria-label="tr('Son silinenlerin boyu')" :aria-valuenow="look.h" :title="tr('Boyunu ayarlamak için yukarı veya aşağı çek')"
          @pointerdown.prevent="down" @pointermove="drag" @pointerup="grab = null" @pointercancel="grab = null" @keydown.up.prevent="size(top!.clientHeight - 24)" @keydown.down.prevent="size(top!.clientHeight + 24)"
        />
      </template>
    </template>
    <div class="trashws">
      <p v-if="!groups.length" class="empty">{{ tr('Eşleşen not yok.') }}</p>
      <section v-for="g in groups" :key="g.id" :aria-label="g.name">
        <button type="button" class="donetoggle" :aria-expanded="!g.shut" @click="fold(g.id)"><Icon name="right" /><span>{{ g.name }}<template v-if="g.gone"> · {{ tr('silinmiş alan') }}</template></span><small>{{ g.count }}</small></button>
        <TrashRow v-for="t in g.items" :key="t.id" :item="t" :sub="dateLabel(t.deleted, now)" :query="hits ? query : ''" :held="held === t.id" @menu="emit('menu', $event, t)" @restore="emit('restore', t)" @purge="emit('purge', $event, t)" />
      </section>
      <button v-if="more" type="button" class="moreof" @click="shown += 100">{{ tr('{n} kayıt daha', { n: more }) }}</button>
    </div>
  </div>
</template>
