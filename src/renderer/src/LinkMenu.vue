<script setup lang="ts">
import { ref } from 'vue'
import Icon from './Icon.vue'
import { tr } from '../../shared/i18n'

const props = defineProps<{ link?: string; full: boolean }>()
const emit = defineEmits<{ set: [link: string]; full: [on: boolean] }>()
const url = ref(props.link ?? '')
</script>

<template>
  <h2>{{ tr('Link') }}</h2>
  <form @submit.prevent="emit('set', url.trim())"><input v-model="url" class="wide" placeholder="https://…/browse/PROJ-123" :aria-label="tr('Adres')" spellcheck="false" maxlength="2000"><button class="go2">{{ tr('Tamam') }}</button></form>
  <template v-if="link">
    <div class="seg" role="group" :aria-label="tr('Görünüş')"><button type="button" :aria-pressed="!full" @click="emit('full', false)">{{ tr('Kısa') }}</button><button type="button" :aria-pressed="full" @click="emit('full', true)">{{ tr('Uzun') }}</button></div>
    <hr><button type="button" class="mi" @click="emit('set', '')"><Icon name="close" />{{ tr('Linki kaldır') }}</button>
  </template>
</template>
