<script setup lang="ts">
import { ref } from 'vue'
import { tr } from '../../shared/i18n'

const props = defineProps<{ label: string; value?: string; ok: string }>()
const emit = defineEmits<{ set: [name: string] }>()
const name = ref(props.value ?? '')
</script>

<template>
  <h2>{{ label }}</h2>
  <form @submit.prevent="name.trim() && emit('set', name)"><input v-model="name" class="wide" :aria-label="label" :placeholder="tr('Klasör adı')" maxlength="60"><button class="go2">{{ ok }}</button></form>
</template>
