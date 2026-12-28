<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { Lang } from '../../shared/i18n'
import type { AppInfo, Theme } from '../../shared/types'
import { SKINS } from '../../shared/themes'
import { APP_NAME } from '../../shared/brand'
import Icon from './Icon.vue'
import { tr } from '../../shared/i18n'

const props = defineProps<{ info: AppInfo; ws: string }>()
const emit = defineEmits<{ close: []; theme: [t: Theme]; lang: [l: Lang]; autostart: [on: boolean]; quick: [on: boolean]; imported: []; export: []; beforeExport: [done: () => void] }>()
const box = ref<HTMLDialogElement>()
const message = ref('')
const failed = ref(false)
const busy = ref(false)
onMounted(() => box.value!.showModal())
const groups = [{ label: 'Açık temalar', list: SKINS.filter(s => s.mode === 'light') }, { label: 'Koyu temalar', list: SKINS.filter(s => s.mode === 'dark') }]

const dark = () => document.documentElement.dataset.theme === 'dark'

async function run(fn: () => Promise<string>) {
  busy.value = true; message.value = ''; failed.value = false
  try { message.value = await fn() } catch (e) {
    failed.value = true
    message.value = String((e as Error).message).replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '')
  }
  busy.value = false
}
const copied = ref(false)
async function copyCommand() { await navigator.clipboard.writeText(props.info.quick.text); copied.value = true; setTimeout(() => { copied.value = false }, 1500) }
const exportAll = () => run(async () => {
  await new Promise<void>(done => emit('beforeExport', done)) // yazılmakta olan not da girsin
  const f = await window.api.exportNotes(null)
  return f ? tr('Kaydedildi: {x}', { x: f }) : ''
})
const importFiles = () => run(async () => {
  const r = await window.api.importFiles(props.ws)
  if (!r) return ''
  emit('imported')
  return [r.added && tr('{n} not eklendi', { n: r.added }), r.updated && tr('{n} not güncellendi', { n: r.updated }), r.same && tr('{n} not zaten vardı', { n: r.same })].filter(Boolean).join(', ') || tr('Dosyada not yok')
})
</script>

<template>
  <dialog ref="box" class="settings" aria-labelledby="st" @close="emit('close')" @mousedown.self="box!.close()">
    <div>
      <header><h1 id="st">{{ tr('Ayarlar') }}</h1><button type="button" class="ib" :aria-label="tr('Kapat')" @click="box!.close()"><Icon name="close" /></button></header>
      <div class="set">
        <span>{{ tr('Dil') }}</span>
        <div class="seg" role="group" :aria-label="tr('Dil')"><button v-for="[k, name] in ([['tr', 'Türkçe'], ['en', 'English']] as const)" :key="k" type="button" :lang="k" :aria-pressed="info.lang === k" @click="emit('lang', k)">{{ name }}</button></div>
      </div>
      <label v-if="info.canAutostart" class="set">
        <span>{{ tr('Oturum açılınca başlat') }}<small>{{ tr('Hatırlatmalar için arka planda bekler') }}</small></span>
        <input type="checkbox" class="switch" :checked="info.autostart" @change="emit('autostart', ($event.target as HTMLInputElement).checked)">
      </label>
      <label v-if="info.quick.mode === 'key'" class="set">
        <span>{{ tr('Hızlı not kısayolu') }}<small>{{ tr('{x}, başka programdayken de çalışır', { x: info.quick.text }) }}</small></span>
        <input type="checkbox" class="switch" :checked="info.quick.on" @change="emit('quick', ($event.target as HTMLInputElement).checked)">
      </label>
      <div v-else class="set">
        <span>{{ tr('Hızlı not kısayolu') }}<small>{{ tr('Bu komutu sistem ayarlarında bir kısayola bağla') }}</small><code>{{ info.quick.text }}</code></span>
        <button type="button" class="act" @click="copyCommand"><Icon name="copy" />{{ copied ? tr('Kopyalandı') : tr('Kopyala') }}</button>
      </div>
      <div class="set">
        <span>{{ tr('Dışarı aktar') }}<small>{{ tr('Bütün veriler tek dosyada') }}</small></span>
        <div class="acts2"><button type="button" class="act" :disabled="busy" @click="emit('export')">{{ tr('Seçerek…') }}</button><button type="button" class="act" :disabled="busy" @click="exportAll"><Icon name="out" />{{ tr('Tümünü aktar') }}</button></div>
      </div>
      <div class="set">
        <span>{{ tr('İçe aktar') }}<small>{{ tr('Yedek veya .md dosyası, mevcut notlar silinmez') }}</small></span>
        <button type="button" class="act" :disabled="busy" @click="importFiles"><Icon name="into" />{{ tr('İçe aktar') }}</button>
      </div>
      <p v-if="message" role="status" :class="{ late: failed }">{{ message }}</p>
      <div class="set">
        <span>{{ tr('Sistem temasını izle') }}<small>{{ tr('Gündüz Açık, gece Koyu') }}</small></span>
        <input type="checkbox" class="switch" :aria-label="tr('Sistem temasını izle')" :checked="info.theme === 'system'" @change="emit('theme', ($event.target as HTMLInputElement).checked ? 'system' : dark() ? 'dark' : 'light')">
      </div>
      <div class="themes">
        <template v-for="g in groups" :key="g.label">
          <h2>{{ tr(g.label) }}</h2>
          <div role="group" :aria-label="tr(g.label)">
            <button v-for="s in g.list" :key="s.id" type="button" :data-id="s.id" :aria-pressed="info.theme === s.id" @click="emit('theme', s.id)">
              <i :style="{ '--a': s.bg, '--b': s.side, '--c': s.acc, '--d': s.ink }" /><span>{{ tr(s.name) }}</span>
            </button>
          </div>
        </template>
      </div>
      <footer>{{ APP_NAME }} {{ info.version }}</footer>
    </div>
  </dialog>
</template>
