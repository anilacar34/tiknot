<script setup lang="ts">
import { MAC } from './lang'
import { Placeholder } from '@tiptap/extensions'
import { Editor, EditorContent } from '@tiptap/vue-3'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { EN } from '../../shared/i18n'
import { repeatLabel } from '../../shared/repeat'
import { fold } from '../../shared/search'
import { shortLink, longLink } from '../../shared/link'
import { dateLabel, hasDue, isOverdue, LEVELS, remaining } from '../../shared/due'
import { isLossy } from '../../shared/notefile'
import { schema } from '../../shared/schema'
import type { Kind, NewNote, NoteInfo, NotePatch } from '../../shared/types'
import { CodeBlock } from './codeblock'
import Icon from './Icon.vue'
import type { IconName } from './icons'
import { tr } from '../../shared/i18n'

const props = defineProps<{ id: string; body: string; note: NoteInfo; now: Date; scrollTop?: number; draft?: boolean; ws: string; right: boolean; linkFull: boolean }>()
const emit = defineEmits<{ saved: [patch: NotePatch]; keep: []; level: [e: MouseEvent]; done: [on: boolean]; due: [e: MouseEvent]; kind: [k: Kind]; folder: [e: MouseEvent]; link: [e: MouseEvent]; more: [e: MouseEvent]; toggleRight: [] }>()

const status = ref('')
const locked = ref(false)
const scroll = ref<HTMLElement>()
const editor = shallowRef<Editor>()
const heads = ref<{ text: string; level: number }[]>([])
const active = ref(-1)
const title = ref(props.draft ? '' : props.note.title)
const desc = ref(props.note.desc ?? '')
const titleBox = ref<HTMLTextAreaElement>()
const descBox = ref<HTMLTextAreaElement>()
/** Yalnızca değişen alanlar yazılır; dokunulmayan içerik harfi harfine kalır. */
let touched = { title: false, desc: false, body: false }
let dirty = false
let timer: ReturnType<typeof setTimeout> | undefined
let saving: Promise<boolean> | null = null

const els = () => [...(editor.value?.view.dom.querySelectorAll<HTMLElement>('h1,h2,h3,h4,h5,h6') ?? [])].filter(h => h.textContent?.trim())
const top = (el: HTMLElement) => el.getBoundingClientRect().top - scroll.value!.getBoundingClientRect().top
function outline() {
  if (!scroll.value) return
  // Başlık rengi, başlık yukarı kayarken söner; seçili sekme de aynı rengi kullanır
  scroll.value.closest('main')?.style.setProperty('--fade', String(Math.max(0, 1 - scroll.value.scrollTop / 160).toFixed(2)))
  const hs = els()
  let a = -1
  hs.forEach((h, i) => { if (top(h) <= 60) a = i })
  heads.value = hs.map(h => ({ text: h.textContent!, level: Number(h.tagName[1]) }))
  active.value = a
}
const markdown = () => editor.value!.getMarkdown()
const patch = (): NotePatch => ({
  ...(touched.title && { title: title.value }), ...(touched.desc && { desc: desc.value }), ...(touched.body && { body: markdown() }),
})
const api = window.api
const newNote = (): NewNote => ({ ws: props.ws, title: title.value, desc: desc.value, due: props.note.due ?? null, priority: props.note.priority, kind: props.note.kind, folder: props.note.folder, link: props.note.link, repeat: props.note.repeat, body: touched.body ? markdown() : '' })
function touch() {
  dirty = true; status.value = ''
  if (props.draft) return // yeni not Kaydet ile veya sekmeden çıkınca oluşur
  clearTimeout(timer); timer = setTimeout(() => { void flush() }, 500)
}
function goTo(i: number) {
  const h = els()[i]
  if (h) scroll.value!.scrollBy({ top: top(h) - 20, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}

/** commands.focus bir kare geç odaklar, hızlı yazılan harfler açıklamada kalır. */
function toBody() { editor.value?.view.focus(); editor.value?.commands.setTextSelection(1) }
const onTitle = () => { touched.title = true; touch() }
const onDesc = () => { touched.desc = true; touch() }
let createdId: string | null = null

/** Bekleyen değişikliği yazar; yazılamadıysa false döner. */
async function flush(): Promise<boolean> {
  clearTimeout(timer)
  if (saving) await saving
  if (!dirty) return true
  saving = (async () => {
    dirty = false
    const p = patch(), before = touched
    touched = { title: false, desc: false, body: false }
    try {
      if (props.draft) createdId = await window.api.create({ ...newNote(), body: before.body ? markdown() : '' })
      else { await window.api.save(props.id, p); emit('saved', p) }
      status.value = ''
      return true
    } catch (e) {
      console.error(e)
      touched = { title: before.title || touched.title, desc: before.desc || touched.desc, body: before.body || touched.body }
      dirty = true; status.value = tr('Kaydedilemedi')
      return false
    }
  })()
  const ok = await saving
  saving = null
  return ok
}
defineExpose({ created: () => createdId, flush, scrollPos: () => scroll.value?.scrollTop ?? 0 })

function lastSave() {
  if (!dirty) return
  window.api.lastSave(props.draft ? null : props.id, props.draft ? newNote() : patch())
  dirty = false
}

onMounted(async () => {
  const e = new Editor({
    extensions: [...schema(CodeBlock), Placeholder.configure({ placeholder: () => tr('Yaz, / ile blok ekle') })],
    content: props.body, contentType: 'markdown',
    editorProps: {
      handleKeyDown: (_v, ev) => slashKey(ev),
      attributes: { 'aria-label': tr('Not içeriği') },
      handleClick(_v, _p, ev) {
        const a = (ev.target as HTMLElement).closest('a')
        if (!a || !((MAC ? ev.metaKey : ev.ctrlKey) || locked.value)) return false
        window.api.openLink(a.href)
        return true
      },
    },
    onUpdate() { touched.body = true; touch(); outline(); findSlash() },
    onSelectionUpdate() { findSlash() },
    onBlur() { slash.value = null },
  })
  locked.value = isLossy(props.body, e.getMarkdown())
  if (locked.value) e.setEditable(false, false)
  editor.value = e
  addEventListener('beforeunload', lastSave)
  await nextTick()
  if (props.draft) titleBox.value?.focus()
  if (props.scrollTop) scroll.value!.scrollTop = props.scrollTop
  outline()
  requestAnimationFrame(outline) // içerik ekrana yerleşmeden ölçülen başlık yerleri yanlış çıkar
})
onBeforeUnmount(() => { clearTimeout(timer); removeEventListener('beforeunload', lastSave); editor.value?.destroy() })

function unlock() { locked.value = false; editor.value!.setEditable(true, false); editor.value!.commands.focus() }

type Cmd = { label?: string; icon?: IconName; hint: string; run: (e: Editor) => unknown; on: (e: Editor) => boolean }
const h = (level: 1 | 2 | 3): Cmd => ({ label: `H${level}`, hint: `Başlık ${level}`, run: e => e.chain().focus().toggleHeading({ level }).run(), on: e => e.isActive('heading', { level }) })
const groups: Cmd[][] = [
  [h(1), h(2), h(3)],
  [{ label: 'B', hint: 'Kalın (Ctrl+B)', run: e => e.chain().focus().toggleBold().run(), on: e => e.isActive('bold') },
    { label: 'I', hint: 'İtalik (Ctrl+I)', run: e => e.chain().focus().toggleItalic().run(), on: e => e.isActive('italic') },
    { icon: 'code', hint: 'Satır içi kod (Ctrl+E)', run: e => e.chain().focus().toggleCode().run(), on: e => e.isActive('code') }],
  [{ icon: 'bullets', hint: 'Madde listesi', run: e => e.chain().focus().toggleBulletList().run(), on: e => e.isActive('bulletList') },
    { icon: 'task', hint: 'Yapılacak listesi', run: e => e.chain().focus().toggleTaskList().run(), on: e => e.isActive('taskList') },
    { icon: 'quote', hint: 'Alıntı', run: e => e.chain().focus().toggleBlockquote().run(), on: e => e.isActive('blockquote') },
    { icon: 'block', hint: 'Kod bloğu', run: e => e.chain().focus().toggleCodeBlock().run(), on: e => e.isActive('codeBlock') },
    { icon: 'table', hint: 'Tablo', run: e => e.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(), on: e => e.isActive('table') }],
]

// "/" menüsü: satır başında veya boşluktan sonra yazılan / ile blok ekler
const BLOCKS: { icon: IconName; label?: string; hint: string; run: (e: Editor) => unknown }[] = [
  ...groups[0].map(c => ({ ...c, icon: 'h' as IconName })), ...groups[2].map(c => ({ ...c, icon: c.icon! })),
  { icon: 'rule', hint: 'Ayırıcı çizgi', run: e => e.chain().focus().setHorizontalRule().run() },
]
const slash = ref<{ from: number; q: string; x: number; y: number; up: boolean } | null>(null)
const slashAt = ref(0)
let ignored = -1 // Esc ile kapatılan / yeniden açılmaz
const blocks = computed(() => slash.value ? BLOCKS.filter(b => fold(`${b.hint} ${EN[b.hint] ?? ''} ${b.label ?? ''}`).includes(slash.value!.q)) : [])
function findSlash() {
  const e = editor.value, sel = e?.state.selection
  slash.value = null
  if (!e || !sel?.empty || !e.isFocused || !sel.$from.parent.isTextblock || e.isActive('codeBlock') || e.isActive('code')) return
  const before = sel.$from.parent.textBetween(0, sel.$from.parentOffset, undefined, '\ufffc'), m = /(?:^|\s)\/([\p{L}\d]*)$/u.exec(before)
  if (!m) { ignored = -1; return }
  const from = sel.from - m[1].length - 1
  if (from === ignored) return
  const c = e.view.coordsAtPos(from), up = c.bottom + 356 > innerHeight
  slash.value = { from, q: fold(m[1]), x: Math.min(c.left, innerWidth - 236), y: up ? innerHeight - c.top + 6 : c.bottom + 6, up }
  slashAt.value = 0
}
function insertBlock(b = blocks.value[slashAt.value]) {
  const e = editor.value!, s = slash.value
  if (!b || !s) return
  slash.value = null
  e.chain().focus().deleteRange({ from: s.from, to: e.state.selection.from }).run()
  b.run(e)
}
function slashKey(ev: KeyboardEvent): boolean {
  if (!slash.value || !blocks.value.length) return false
  if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
    slashAt.value = (slashAt.value + (ev.key === 'ArrowDown' ? 1 : -1) + blocks.value.length) % blocks.value.length
    void nextTick(() => document.querySelector('.slash [aria-selected=true]')?.scrollIntoView({ block: 'nearest' }))
  } else if (ev.key === 'Enter' || ev.key === 'Tab') insertBlock()
  else if (ev.key === 'Escape') { ignored = slash.value.from; slash.value = null }
  else return false
  return true
}
const level0 = () => Math.min(...heads.value.map(x => x.level))
</script>

<template>
  <div class="split">
  <div class="pane">
  <div v-if="status" class="notice" role="alert">{{ status }} <button type="button" @click="flush()">{{ tr('Yeniden dene') }}</button></div>
  <div v-if="locked" class="notice">
    {{ tr('Bu notta HTML veya resim var, düzenlersen o kısımlar bozulur.') }}
    <button type="button" @click="unlock">{{ tr('Yine de düzenle') }}</button>
  </div>
  <div ref="scroll" class="scroll" @scroll.passive="outline(); slash = null">
    <header class="head">
  <div class="path">
    <div>
      <button v-if="!draft && note.kind === 'task'" type="button" class="ib finish" :class="{ done: note.done }" :title="note.done ? tr('Tamamlandı, geri al') : tr('Tamamlandı')" :aria-label="note.done ? tr('Geri al') : tr('Tamamlandı')" :aria-pressed="!!note.done" @click="emit('done', !note.done)"><Icon name="check" /></button>
      <button type="button" class="ib" :title="tr('Not menüsü')" :aria-label="tr('Not menüsü')" @click="emit('more', $event)"><Icon name="more" /></button>
      <button type="button" class="ib" :title="tr('Başlıklar')" :aria-label="tr('Başlıklar panelini aç veya kapat')" :aria-expanded="right" @click="emit('toggleRight')"><Icon name="outline" /></button>
    </div>
  </div>
      <div class="top">
        <textarea ref="titleBox" v-model="title" class="title" rows="1" :aria-label="tr('Başlık')" :placeholder="tr('Başlık')" spellcheck="false" @input="onTitle" @keydown.enter.prevent="descBox?.focus()" />
        <textarea id="desc" ref="descBox" v-model="desc" class="desc" rows="1" :aria-label="tr('Açıklama')" :placeholder="tr('Kısa açıklama')" spellcheck="false" @input="onDesc" @keydown.enter.prevent="toBody" />
        <div class="meta">
          <div class="seg kind" role="group" :aria-label="tr('Tür')">
            <button type="button" :aria-pressed="note.kind === 'note'" @click="emit('kind', 'note')"><Icon name="note" />{{ tr('Not') }}</button><button type="button" :aria-pressed="note.kind === 'task'" @click="emit('kind', 'task')"><Icon name="todo" />{{ tr('Yapılacak') }}</button>
          </div>
          <button v-if="note.kind === 'note'" type="button" class="chip dir" :title="tr('Klasörü değiştir')" @click="emit('folder', $event)"><Icon name="folder" /><span>{{ note.folder ?? tr('Klasör') }}</span></button>
          <button v-if="note.kind === 'task'" type="button" class="pr" :class="'p' + (note.priority ?? 0)" :title="tr('Önemi değiştir')" @click="emit('level', $event)"><template v-if="note.priority">{{ tr(LEVELS[note.priority - 1]) }}</template><template v-else><Icon name="flag" />{{ tr('Önem') }}</template></button>
          <button type="button" class="remind" :class="{ late: isOverdue(note, now) }" :title="tr('Hatırlatmayı değiştir')" @click="emit('due', $event)"><Icon name="bell" />{{ hasDue(note) ? `${remaining(note.due!, now)}, ${dateLabel(note.due!, now)}` : tr('Hatırlat') }}<template v-if="hasDue(note) && note.repeat"><Icon name="repeat" />{{ tr(repeatLabel(note.repeat)!) }}</template></button>
          <span v-if="note.link" class="chip link"><a :href="note.link" :title="note.link" @click.prevent="api.openLink(note.link)"><Icon name="link" /><span>{{ linkFull ? longLink(note.link) : shortLink(note.link) }}</span></a><button type="button" :title="tr('Linki düzenle')" :aria-label="tr('Linki düzenle')" @click="emit('link', $event)"><Icon name="pen" /></button></span>
          <button v-else type="button" class="chip addlink" @click="emit('link', $event)"><Icon name="link" />{{ tr('Link ekle') }}</button>
          <span v-if="!draft">{{ tr('{d} eklendi', { d: dateLabel(note.created, now) }) }}</span>
          <button v-if="draft" type="button" class="solid keep" :title="MAC ? '⌘S' : 'Ctrl+S'" @click="emit('keep')">{{ tr('Kaydet') }}</button>
        </div>
      </div>
    </header>
    <article class="paper"><EditorContent v-if="editor" :editor="editor" /></article>
  </div>
  <div v-if="slash && blocks.length" class="pop slash" role="listbox" :aria-label="tr('Blok ekle')" :style="{ left: slash.x + 'px', [slash.up ? 'bottom' : 'top']: slash.y + 'px' }">
    <button v-for="(b, i) in blocks" :key="b.hint" type="button" role="option" :aria-selected="i === slashAt" @mousedown.prevent @mousemove="slashAt = i" @click="insertBlock(b)"><Icon v-if="!b.label" :name="b.icon" /><b v-else>{{ b.label }}</b>{{ tr(b.hint) }}</button>
  </div>
  <div v-if="editor && !locked" class="float" role="toolbar" :aria-label="tr('Biçim')">
    <template v-for="(g, i) in groups" :key="i">
      <i v-if="i" />
      <button v-for="b in g" :key="b.hint" type="button" :title="tr(b.hint)" :aria-label="tr(b.hint)" :class="[{ on: b.on(editor) }, b.label]" @mousedown.prevent @click="b.run(editor)"><Icon v-if="b.icon" :name="b.icon" /><template v-else>{{ b.label }}</template></button>
    </template>
  </div>
  </div>
  <nav class="outline" :class="{ shut: !right }" :inert="!right" :aria-label="tr('Başlıklar')"><div class="inner">
    <h2>{{ tr('Başlıklar') }}</h2>
    <p v-if="!heads.length">{{ tr('Notta başlık yok.') }}</p>
    <button v-for="(x, i) in heads" :key="i" type="button" :class="{ on: i === active }" :style="{ paddingLeft: 8 + (x.level - level0()) * 14 + 'px' }" :title="x.text" @click="goTo(i)">{{ x.text }}</button>
  </div></nav>
  </div>
</template>
