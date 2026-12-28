<script setup lang="ts">
import { computed, ref } from 'vue'
import { dateLabel, hasDue, isOverdue, LEVELS, remaining, remainingShort } from '../../shared/due'
import { mark } from '../../shared/search'
import { repeatLabel } from '../../shared/repeat'
import type { NoteInfo } from '../../shared/types'
import Icon from './Icon.vue'
import { tr } from '../../shared/i18n'

const props = defineProps<{ note: NoteInfo; now: Date; on: boolean; held: boolean; query: string; snippet?: string; where?: string }>()
const emit = defineEmits<{ open: []; menu: [e: MouseEvent]; done: [on: boolean]; copy: [] }>()
const leaving = ref(false)
const lit = (t: string) => props.query ? mark(t, props.query) : [{ t, hit: false }]
const left = computed(() => hasDue(props.note) ? remainingShort(props.note.due!, props.now) : '')
function toggle() {
  if (leaving.value) return
  leaving.value = true // önce solar, sonra kaydedilir
  setTimeout(() => { emit('done', !props.note.done); leaving.value = false }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 150)
}
</script>

<template>
  <div class="slot" :class="{ bye: leaving }"><div>
    <div class="card" :class="['p' + (note.priority ?? 0), { on, held, isnote: note.kind === 'note', done: note.done, over: isOverdue(note, now) }]" @click="emit('open')" @contextmenu.prevent="emit('menu', $event)">
      <Icon v-if="note.kind === 'note'" name="note" class="sheeticon" />
      <button v-if="note.kind === 'note'" type="button" class="cp" :title="tr('Kopyala: ilk kod bloğu, yoksa bütün not')" :aria-label="tr('Kopyala')" @click.stop="emit('copy')"><Icon name="copy" /></button>
      <div v-else class="acts">
        <button type="button" class="ok" :title="note.done ? tr('Geri al') : tr('Tamamlandı')" :aria-label="note.done ? tr('Geri al') : tr('Tamamlandı')" @click.stop="toggle"><Icon name="check" /></button>
      </div>
      <div class="body">
        <button type="button" class="open" :title="note.title" :aria-current="on" @click.stop="emit('open')"><component :is="p.hit ? 'mark' : 'span'" v-for="(p, i) in lit(note.title)" :key="i">{{ p.t }}</component></button>
        <div v-if="note.desc" class="d" :title="note.desc"><component :is="p.hit ? 'mark' : 'span'" v-for="(p, i) in lit(note.desc)" :key="i">{{ p.t }}</component></div>
        <div v-if="snippet" class="d"><component :is="p.hit ? 'mark' : 'span'" v-for="(p, i) in lit(snippet)" :key="i">{{ p.t }}</component></div>
        <div v-if="note.kind === 'task'" class="r">
          <span v-if="note.priority" class="tag">{{ tr(LEVELS[note.priority - 1]) }}</span>
          <span v-if="left" class="b" :title="tr('Hatırlatma: {d}, {r}', { d: dateLabel(note.due!, now, true), r: remaining(note.due!, now) }) + (note.repeat ? ` · ${tr(repeatLabel(note.repeat)!)}` : '')"><Icon name="bell" />{{ left }}<Icon v-if="note.repeat" name="repeat" /></span>
          <time :title="note.done ? tr('Tamamlandı: {d}', { d: dateLabel(note.done, now, true) }) : tr('Eklendi: {d}', { d: dateLabel(note.created, now, true) })">{{ dateLabel(note.created, now).replace(/ 20(\d\d)$/, ' $1') }}</time>
        </div>
        <div v-if="where" class="where">{{ where }}</div>
      </div>
    </div>
  </div></div>
</template>
