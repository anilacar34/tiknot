<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { PRESETS, inDays, localIso } from '../../shared/due'
import { REPEATS, ruleOf } from '../../shared/repeat'
import type { NoteInfo } from '../../shared/types'
import Icon from './Icon.vue'
import { lang } from './lang'
import { locale, tr } from '../../shared/i18n'

const props = defineProps<{ note: NoteInfo }>()
const emit = defineEmits<{ set: [due: string | null]; repeat: [rule: string | null] }>()
const now = new Date()
const pick = (d: Date) => emit('set', localIso(d))
const p2 = (n: number) => String(n).padStart(2, '0')
const clock = (d: Date) => `${p2(d.getHours())}:${p2(d.getMinutes())}`
const day = (d: Date) => d.toLocaleDateString(locale(), { day: 'numeric', month: 'short' })
/** Hazır sürelerin altında tam karşılığı yazar: 1 saat için saat, ötekiler için gün. */
const presets = PRESETS.map((p, i) => { const d = p.at(now); return { label: p.label, d, hint: i ? day(d) : clock(d) } })

const cal = ref<HTMLElement>()
async function openCal() { custom.value = true; await nextTick(); cal.value?.querySelector<HTMLElement>('.grid [aria-pressed=true]')?.focus() }

const days = ref<number | ''>('')
const custom = ref(false)
const start = props.note.due && new Date(props.note.due) > now ? new Date(props.note.due) : inDays(1, now)
const picked = ref(new Date(start.getFullYear(), start.getMonth(), start.getDate()))
const time = ref(clock(start))
const month = ref(new Date(start.getFullYear(), start.getMonth(), 1))
const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
const title = computed(() => month.value.toLocaleDateString(locale(), { month: 'long', year: 'numeric' }))
const week = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(locale(), { weekday: 'short' }).slice(0, 2)) // 1 Ocak 2024 pazartesi
/** Hep 6 hafta: ay değişince menü boy değiştirmez. */
const cells = computed(() => {
  const m = month.value, lead = (m.getDay() + 6) % 7
  return Array.from({ length: 42 }, (_, i) => new Date(m.getFullYear(), m.getMonth(), 1 - lead + i))
})
const step = (n: number) => { month.value = new Date(month.value.getFullYear(), month.value.getMonth() + n, 1) }
const same = (a: Date, b: Date) => a.getTime() === b.getTime()
const chosen = computed(() => {
  const [h, m] = time.value.split(':').map(Number), d = picked.value
  return time.value ? new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m) : null
})
const valid = computed(() => !!chosen.value && chosen.value > new Date())
</script>

<template>
  <div v-if="!custom" class="due">
    <h2>{{ tr('Hatırlat') }}</h2>
    <div class="presets">
      <button v-for="p in presets" :key="p.label" type="button" @click="pick(p.d)">{{ tr(p.label) }}<small>{{ p.hint }}</small></button>
      <button type="button" class="pickdate" @click="openCal"><Icon name="date" /><small>{{ tr('Tarih seç') }}</small></button>
    </div>
    <form class="days" @submit.prevent="days && pick(inDays(days, new Date()))">
      <template v-if="lang === 'en'">Remind me in </template><input v-model.number="days" type="number" min="1" max="3650" placeholder="5" :aria-label="tr('Kaç gün sonra')"> {{ tr('gün sonra hatırlat') }}
    </form>
    <h2>{{ tr('Tekrarla') }}</h2>
    <div class="repeats" role="group" :aria-label="tr('Tekrarla')">
      <button type="button" :aria-pressed="!note.repeat" @click="emit('repeat', null)">{{ tr('Yok') }}</button><button v-for="[k, name, short] in REPEATS" :key="k" type="button" :aria-pressed="ruleOf(note.repeat) === k" :aria-label="tr(name)" :title="note.due ? tr(name) : tr('İlk hatırlatma yarın 09:00')" @click="emit('repeat', k)">{{ tr(short) }}</button>
    </div>
  </div>
  <form v-else ref="cal" class="cal" @submit.prevent="valid && pick(chosen!)">
    <header>
      <button type="button" class="ib" :aria-label="tr('Geri')" :title="tr('Geri')" @click="custom = false"><Icon name="back" /></button>
      <b aria-live="polite">{{ title }}</b>
      <button type="button" class="ib" :aria-label="tr('Önceki ay')" :disabled="month <= today" @click="step(-1)"><Icon name="left" /></button>
      <button type="button" class="ib" :aria-label="tr('Sonraki ay')" @click="step(1)"><Icon name="right" /></button>
    </header>
    <div class="grid">
      <span v-for="(w, i) in week" :key="i">{{ w }}</span>
      <button
        v-for="d in cells" :key="d.getTime()" type="button" :disabled="d < today" :class="{ out: d.getMonth() !== month.getMonth(), today: same(d, today) }"
        :aria-pressed="same(d, picked)" :aria-label="d.toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' })" @click="picked = d"
      >{{ d.getDate() }}</button>
    </div>
    <div class="at"><input v-model="time" type="time" :aria-label="tr('Saat')" required><button v-for="t in ['09:00', '13:00', '18:00']" :key="t" type="button" :aria-pressed="time === t" @click="time = t">{{ t }}</button></div>
    <button class="solid" :disabled="!valid">{{ chosen ? tr('Kur: {d}', { d: `${day(chosen)} ${clock(chosen)}` }) : tr('Tamam') }}</button>
  </form>
  <button v-if="note.due" type="button" class="mi" @click="emit('set', null)"><Icon name="close" />{{ tr('Hatırlatmayı kaldır') }}</button>
</template>
