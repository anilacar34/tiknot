<script setup lang="ts">
import { ref } from 'vue'
import type { Workspace } from '../../shared/types'
import Icon from './Icon.vue'
import { tr } from '../../shared/i18n'

const props = defineProps<{ spaces: Workspace[]; current: string; counts: Record<string, number>; late: Set<string> }>()
const emit = defineEmits<{ go: [id: string]; add: [name: string]; rename: [id: string, name: string]; remove: [id: string] }>()
const editing = ref('') // düzenlenen alanın kimliği veya "+"
const name = ref('')
function edit(id: string, n = '') { editing.value = id; name.value = n }
function submit() {
  const n = name.value.trim()
  if (n) { if (editing.value === '+') emit('add', n); else emit('rename', editing.value, n) }
  editing.value = ''
}
const vFocus = { mounted: (el: HTMLInputElement) => { el.focus(); el.select() } }
</script>

<template>
  <h2>{{ tr('Çalışma alanları') }}</h2>
  <template v-for="s in spaces" :key="s.id">
    <form v-if="editing === s.id" class="ws edit" @submit.prevent="submit" @keydown.esc.stop="editing = ''">
      <input v-model="name" v-focus :aria-label="tr('Alan adı')" maxlength="60">
      <button>{{ tr('Tamam') }}</button>
    </form>
    <div v-else class="ws" :class="{ on: s.id === current }">
      <button type="button" class="go" :aria-current="s.id === current" @click="emit('go', s.id)">
        <span>{{ s.name }}</span><i v-if="late.has(s.id)" class="dot" :title="tr('Zamanı gelen not var')" /><small>{{ counts[s.id] ?? 0 }}</small>
      </button>
      <div class="wsacts">
        <button type="button" class="ib" :aria-label="tr('{x} alanını düzenle', { x: s.name })" :title="tr('Yeniden adlandır')" @click="edit(s.id, s.name)"><Icon name="pen" /></button>
        <button v-if="props.spaces.length > 1" type="button" class="ib" :aria-label="tr('{x} alanını sil', { x: s.name })" :title="tr('Sil')" @click="emit('remove', s.id)"><Icon name="trash" /></button>
      </div>
    </div>
  </template>
  <form v-if="editing === '+'" class="ws edit" @submit.prevent="submit" @keydown.esc.stop="editing = ''">
    <input v-model="name" v-focus :placeholder="tr('İş, Kişisel…')" :aria-label="tr('Yeni alan adı')" maxlength="60"><button>{{ tr('Ekle') }}</button>
  </form>
  <button v-else type="button" class="new" @click="edit('+')"><Icon name="plus" />{{ tr('Yeni alan') }}</button>
</template>
