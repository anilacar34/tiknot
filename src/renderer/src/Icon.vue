<script setup lang="ts">
import { ICONS } from './icons'
import type { IconName } from './icons'
defineProps<{ name: IconName }>()
</script>

<template><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS[name]" /></svg></template>
