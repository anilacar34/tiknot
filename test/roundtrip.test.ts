import { Editor } from '@tiptap/core'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { isLossy, lostWords } from '../src/shared/notefile'
import { schema } from '../src/shared/schema'

const pass = (md: string) => {
  const e = new Editor({ extensions: schema(), content: md, contentType: 'markdown' })
  const r = { md: e.getMarkdown(), json: e.getJSON() }; e.destroy(); return r
}
const cases: Record<string, string> = {
  başlık: '# Bir\n\n## İki\n\n### Üç\n\nmetin',
  biçim: '**kalın** *italik* ~~çizili~~ `kod` [bağ](https://ornek.com/a_b?x=1&y=2)',
  özel: 'a * b * c, snake_case_name, 5 < 6 > 3, AT&T, \\*yıldız\\*, [köşeli], 1\\. değil, # değil',
  kod: '```ts\nconst a: Map<string, number> = x && y\n\n  // **yorum** &amp;\n```',
  kodİçindeÇit: '````md\n```js\nx\n```\n````',
  satırİçi: 'şu `a | b` ve `<div>` ve ``a`b``',
  liste: '- bir\n- iki\n  - alt\n    - alt alt\n- üç\n\n1. x\n2. y\n   - z',
  görev: '- [x] bitti\n- [ ] açık\n  - [ ] alt görev',
  tablo: '| A | B |\n| --- | --- |\n| 1 | `x` |\n| **k** | a \\| b |',
  alıntı: '> alıntı\n>\n> ikinci\n\nson',
  satırSonu: 'ilk satır  \nikinci satır\nüçüncü',
  çizgi: 'üst\n\n---\n\nalt',
  emoji: 'Türkçe ğüşıöç İ 🚀',
}
it.each(Object.entries(cases))('%s kayıpsız ve kararlı', (_n, md) => {
  const a = pass(md), b = pass(a.md)
  expect(lostWords(md, a.md), a.md).toEqual([])
  expect(b.json, a.md).toEqual(a.json)
  expect(b.md).toBe(a.md)
})
it('desteklenmeyen içerik kayıp olarak yakalanır', () => {
  for (const md of ['![resim](a.png)', '<details><summary>Özet</summary>gizli</details>', '<!-- yorum -->\n\nmetin'])
    expect(isLossy(md, pass(md).md), md).toBe(true)
})

// İsteğe bağlı: PN_CORPUS=dosya1:dosya2 ile gerçek notları salt okunur dener.
it.runIf(process.env.PN_CORPUS)('gerçek notlar', () => {
  for (const f of process.env.PN_CORPUS!.split(':')) {
    const md = readFileSync(f, 'utf8'), a = pass(md), b = pass(a.md), lost = lostWords(md, a.md)
    console.log(f, 'kayıp', lost.length, lost.slice(0, 6), 'kararlı', JSON.stringify(a.json) === JSON.stringify(b.json), a.md === b.md)
  }
})
