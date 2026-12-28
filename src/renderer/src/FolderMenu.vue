<script setup lang="ts">
import { computed, ref } from 'vue'
import { fold } from '../../shared/search'
import Icon from './Icon.vue'
import { tr } from '../../shared/i18n'

/** Notun klasörünü seçer; yazılan ad listede yoksa yeni klasör açar. */
const props = defineProps<{ folders: string[]; current?: string }>()
const emit = defineEmits<{ set: [path: string] }>()
const q = ref('')
const list = computed(() => props.folders.filter(f => fold(f).includes(fold(q.value.trim()))))
const isNew = computed(() => !!q.value.trim() && !props.folders.some(f => fold(f) === fold(q.value.trim())))
</script>

<template>
  <h2>{{ tr('Klasör') }}</h2>
  <form @submit.prevent="q.trim() && emit('set', q)"><input v-model="q" class="wide" :placeholder="tr('Ara veya yeni: iş/api')" :aria-label="tr('Klasör ara veya yeni klasör yaz')" maxlength="200"></form>
  <div class="dirs">
    <button v-if="isNew" type="button" @click="emit('set', q)"><Icon name="plus" /><span>{{ tr('Oluştur: {x}', { x: q.trim() }) }}</span></button>
    <button v-for="f in list" :key="f" type="button" :class="{ on: f === current }" :aria-pressed="f === current" @click="emit('set', f)"><Icon name="folder" /><span>{{ f }}</span></button>
  </div>
  <template v-if="current"><hr><button type="button" @click="emit('set', '')">{{ tr('Klasörden çıkar') }}</button></template>
</template>
