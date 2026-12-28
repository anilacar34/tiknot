<script setup lang="ts">
import { mark } from '../../shared/search'
import type { Trashed } from '../../shared/types'
import Icon from './Icon.vue'
import { tr } from '../../shared/i18n'

defineProps<{ item: Trashed; sub: string; query: string; held: boolean }>()
const emit = defineEmits<{ menu: [e: MouseEvent]; restore: []; purge: [e: MouseEvent] }>()
</script>

<template>
  <div class="trashrow" :class="{ held }" @contextmenu.prevent="emit('menu', $event)">
    <Icon :name="item.kind === 'task' ? 'todo' : 'note'" />
    <div :title="[item.title, item.desc].filter(Boolean).join('\n')"><b><component :is="p.hit ? 'mark' : 'span'" v-for="(p, i) in query ? mark(item.title, query) : [{ t: item.title, hit: false }]" :key="i">{{ p.t }}</component></b><small>{{ sub }}</small></div>
    <button type="button" class="ib" :title="tr('Geri yükle')" :aria-label="tr('Geri yükle: {x}', { x: item.title })" @click="emit('restore')"><Icon name="back" /></button>
    <button type="button" class="ib" :title="tr('Kalıcı sil')" :aria-label="tr('Kalıcı sil: {x}', { x: item.title })" @click="emit('purge', $event)"><Icon name="trash" /></button>
  </div>
</template>
