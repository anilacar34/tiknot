/** Kısa hali: Jira anahtarı varsa o (PROJ-123), yoksa alan adı ve adresin son parçası. */
export function shortLink(url: string): string {
  let u: URL
  try { u = new URL(url) } catch { return url }
  const key = /^[A-Z][A-Z0-9_]+-\d+$/i
  const parts = u.pathname.split('/').filter(Boolean)
  const hit = [u.searchParams.get('selectedIssue') ?? '', ...parts.reverse()].find(x => key.test(x))
  if (hit) return hit.toUpperCase()
  const host = u.hostname.replace(/^www\./, '')
  if (!parts.length) return host
  let last = parts[0]
  try { last = decodeURIComponent(last) } catch { /* bozuk kaçış, olduğu gibi */ }
  return `${host}/${parts.length > 1 ? '…/' : ''}${last}`
}
export const longLink = (url: string) => url.replace(/^https?:\/\//, '').replace(/\/$/, '')

/** Notun kopyalanacak kısmı: ilk kod bloğu, yoksa bütün metin. */
export function copyText(body: string): string {
  const m = /^(`{3,}|~{3,})[^\n]*\n([\s\S]*?)\n?^\1[ \t]*$/m.exec(body)
  return (m ? m[2] : body).trim()
}
