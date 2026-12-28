const MAP: Record<string, string> = { ı: 'i', ş: 's', ğ: 'g', ü: 'u', ö: 'o', ç: 'c', â: 'a', î: 'i', û: 'u' }

/** Büyük/küçük harf ve Türkçe karakter farkını yok sayar; uzunluğu korur ki konumlar metinle örtüşsün. */
export const fold = (s: string) => s.replace(/İ/g, 'i').replace(/I/g, 'i').toLowerCase().replace(/[ışğüöçâîû]/g, c => MAP[c])
export const terms = (q: string) => fold(q.normalize('NFC')).split(/\s+/).filter(Boolean)

/** Metni aranan sözlere göre parçalar; hit olanlar vurgulanır. */
export function mark(text: string, q: string): { t: string; hit: boolean }[] {
  const ts = terms(q).sort((a, b) => b.length - a.length), f = fold(text), out: { t: string; hit: boolean }[] = []
  let i = 0
  while (i < text.length) {
    let at = -1, len = 0
    for (const t of ts) { const p = f.indexOf(t, i); if (p >= 0 && (at < 0 || p < at)) { at = p; len = t.length } }
    if (at < 0) { out.push({ t: text.slice(i), hit: false }); break }
    if (at > i) out.push({ t: text.slice(i, at), hit: false })
    out.push({ t: text.slice(at, at + len), hit: true })
    i = at + len
  }
  return out
}

export function snippet(body: string, q: string): string {
  const text = body.replace(/[#>*_`|~]+/g, ' ').replace(/\s+/g, ' ').trim()
  const f = fold(text), at = terms(q).map(t => f.indexOf(t)).filter(i => i >= 0).sort((a, b) => a - b)[0]
  if (at === undefined) return ''
  const from = Math.max(0, at - 30)
  return (from ? '…' : '') + text.slice(from, at + 90) + (at + 90 < text.length ? '…' : '')
}
