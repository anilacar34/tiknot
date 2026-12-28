<script setup lang="ts">
import { LEVELS } from '../../shared/due'
import { tr } from '../../shared/i18n'

defineProps<{ value?: number }>()
const emit = defineEmits<{ set: [level: number] }>()
</script>

<template>
  <div class="levels" role="group" :aria-label="tr('Önem')">
    <button v-for="(name, i) in LEVELS" :key="name" type="button" :class="'p' + (i + 1)" :aria-pressed="value === i + 1" :title="value === i + 1 ? tr('Önemi kaldır') : tr(name)" @click="emit('set', value === i + 1 ? 0 : i + 1)">{{ tr(name) }}</button>
  </div>
</template>
