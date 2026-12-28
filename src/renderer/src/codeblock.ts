import { tr } from '../../shared/i18n'
import { SafeCodeBlock } from '../../shared/schema'

const LANGS = ['bash', 'css', 'go', 'javascript', 'json', 'php', 'python', 'rust', 'sql', 'typescript', 'xml', 'yaml']

/** Dil seçimi ve kopyala düğmesi olan kod bloğu. */
export const CodeBlock = SafeCodeBlock.extend({
  addNodeView() {
    return ({ node, editor, getPos }) => {
      let cur = node
      const dom = document.createElement('div'); dom.className = 'cb'
      const head = document.createElement('header'); head.contentEditable = 'false'
      const sel = document.createElement('select'); sel.setAttribute('aria-label', tr('Kod dili'))
      const paint = () => {
        const l: string = cur.attrs.language || ''
        const all = l && !LANGS.includes(l) ? [l, ...LANGS] : LANGS
        sel.replaceChildren(new Option(tr('otomatik'), ''), ...all.map(x => new Option(x, x))); sel.value = l
        sel.disabled = !editor.isEditable
      }
      sel.onchange = () => {
        const p = getPos()
        if (p !== undefined) editor.view.dispatch(editor.state.tr.setNodeAttribute(p, 'language', sel.value || null))
      }
      const copy = document.createElement('button'); copy.type = 'button'; copy.textContent = tr('Kopyala')
      copy.onclick = async () => {
        try { await navigator.clipboard.writeText(cur.textContent); copy.textContent = tr('Kopyalandı') } catch { copy.textContent = tr('Kopyalanamadı') }
        setTimeout(() => { copy.textContent = tr('Kopyala') }, 1400)
      }
      const pre = document.createElement('pre'), code = document.createElement('code'); code.spellcheck = false
      pre.append(code); head.append(sel, copy); dom.append(head, pre); paint()
      return {
        dom, contentDOM: code,
        update(n) { if (n.type !== cur.type) return false; cur = n; paint(); return true },
        stopEvent: e => head.contains(e.target as Node),
        ignoreMutation: m => m.type !== 'selection' && !code.contains(m.target),
      }
    }
  },
})
