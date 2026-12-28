<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import type { Kind, Workspace } from '../../shared/types'
import Icon from './Icon.vue'
import { lang } from './lang'
import { applyTheme } from './theme'
import { tr } from '../../shared/i18n'

/** Hızlı not penceresi: ilk satır başlık, kalanı içerik. Esc gizler, yazılan durur. */
const text = ref(''), kind = ref<Kind>('note'), ws = ref(''), spaces = ref<Workspace[]>([]), error = ref(''), busy = ref(false)
const box = ref<HTMLTextAreaElement>()
async function ready() {
  const i = await window.api.info()
  lang.value = i.lang; applyTheme(i.theme)
  spaces.value = await window.api.workspaces()
  let last = ''
  try { last = JSON.parse(localStorage.getItem('view') ?? '{}').ws } catch { /* ilk açılış */ }
  if (!text.value || !spaces.value.some(s => s.id === ws.value)) ws.value = spaces.value.find(s => s.id === last)?.id ?? spaces.value[0].id
  await nextTick(); box.value?.focus()
}
async function save() {
  const [title, ...rest] = text.value.trim().split('\n')
  if (!title || busy.value) return
  busy.value = true; error.value = ''
  try {
    await window.api.quickNote({ ws: ws.value, title, desc: '', due: null, body: rest.join('\n').trim(), kind: kind.value })
    text.value = ''
  } catch (e) { console.error(e); error.value = tr('Kaydedilemedi') }
  busy.value = false
}
function key(e: KeyboardEvent) {
  if (e.key === 'Escape') window.api.closeQuick()
  else if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); void save() }
}
onMounted(() => { void ready(); window.api.onQuickShown(() => { void ready() }) })
</script>

<template>
  <form class="quickbox" @submit.prevent="save" @keydown="key">
    <textarea ref="box" v-model="text" :placeholder="tr('Aklındakini yaz…')" :aria-label="tr('Hızlı not')" spellcheck="false" />
    <p v-if="error" class="late" role="alert">{{ error }}</p>
    <div class="qbar">
      <div class="seg" role="group" :aria-label="tr('Tür')"><button type="button" :aria-pressed="kind === 'note'" @click="kind = 'note'; box?.focus()"><Icon name="note" />{{ tr('Not') }}</button><button type="button" :aria-pressed="kind === 'task'" @click="kind = 'task'; box?.focus()"><Icon name="todo" />{{ tr('Yapılacak') }}</button></div>
      <select v-if="spaces.length > 1" v-model="ws" :aria-label="tr('Çalışma alanları')"><option v-for="s in spaces" :key="s.id" :value="s.id">{{ s.name }}</option></select>
      <button class="solid" :disabled="!text.trim() || busy" :title="tr('Enter kaydeder, Shift+Enter alt satır, Esc kapatır')">{{ tr('Kaydet') }}</button>
    </div>
  </form>
</template>
