<script setup lang="ts">
import { onMounted, ref } from 'vue'
import Icon from './Icon.vue'
import { tr } from '../../shared/i18n'

/** Silme onayı. what: silinenin adı. */
defineProps<{ title: string; what?: string; text: string; ok: string }>()
const emit = defineEmits<{ close: []; ok: [] }>()
const box = ref<HTMLDialogElement>()
onMounted(() => box.value!.showModal())
</script>

<template>
  <dialog ref="box" class="settings confirm" aria-labelledby="confirm-t" @close="emit('close')" @mousedown.self="box!.close()">
    <div>
      <i class="bin"><Icon name="trash" /></i>
      <h1 id="confirm-t">{{ title }}</h1>
      <b v-if="what" class="what" :title="what">{{ what }}</b>
      <span>{{ text }}</span>
      <div class="two"><button type="button" autofocus @click="box!.close()">{{ tr('Vazgeç') }}</button><button type="button" class="danger" @click="emit('ok')">{{ ok }}</button></div>
    </div>
  </dialog>
</template>
