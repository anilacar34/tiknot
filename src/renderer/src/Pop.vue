<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'

/** Tıklanan yerde açılan küçük menü. */
const props = defineProps<{ x: number; y: number; label: string; up?: boolean; width?: number }>()
const emit = defineEmits<{ close: [] }>()
const box = ref<HTMLElement>()
const pos = ref<Record<string, string>>({ left: props.x + 'px', top: props.y + 'px' })
/** İçerik büyüyünce (takvim gibi) menü ekranda kalsın diye yeniden yerleşir. */
const watcher = new ResizeObserver(() => place())
/** Odaktaki düğme içerik değişince kaybolduysa Esc yine kapatsın. */
const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !box.value?.contains(document.activeElement)) emit('close') }
addEventListener('keydown', esc)
onBeforeUnmount(() => { watcher.disconnect(); removeEventListener('keydown', esc) })
function place() {
  if (!box.value) return
  const r = { width: box.value.offsetWidth, height: box.value.offsetHeight }
  pos.value = { ...(props.width && { width: `${props.width}px` }), left: Math.max(6, Math.min(props.x, innerWidth - r.width - 6)) + 'px', top: Math.max(6, Math.min(props.up ? props.y - r.height : props.y, innerHeight - r.height - 6)) + 'px' }
}
onMounted(async () => {
  await nextTick()
  place(); watcher.observe(box.value!)
  box.value!.querySelector<HTMLElement>('input,button:not(:disabled)')?.focus()
})
function arrow(d: number) {
  const els = [...box.value!.querySelectorAll<HTMLElement>('input,button:not(:disabled)')]
  els[(els.indexOf(document.activeElement as HTMLElement) + d + els.length) % els.length]?.focus()
}
</script>

<template>
  <div class="veil" @mousedown.self="emit('close')" @contextmenu.prevent.self="emit('close')" @keydown.esc.stop="emit('close')">
    <div ref="box" class="pop" :style="pos" :class="{ up }" role="dialog" :aria-label="label" @keydown.down.prevent="arrow(1)" @keydown.up.prevent="arrow(-1)"><slot /></div>
  </div>
</template>
