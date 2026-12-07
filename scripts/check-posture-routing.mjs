const base = process.argv[2]
if (!base) throw new Error('Usage: node scripts/check-posture-routing.mjs <base-url>')
const entry = new URL('/posture-correction/?exercise=crossover-arm-stretch&embedded=1', base)
const response = await fetch(entry)
if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) throw new Error(`Coach entry failed: ${response.status}`)
const html = await response.text()
const paths = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']|<link\b[^>]*\bhref=["']([^"']+\.css(?:\?[^"']*)?)["']/g)].map(match => match[1] ?? match[2])
if (!paths.length) throw new Error('No coach scripts or styles found')
for (const path of paths) {
  const url = new URL(path, entry)
  if (url.origin !== entry.origin || !url.pathname.startsWith('/posture-correction/')) throw new Error(`Asset escapes coach prefix: ${url}`)
  const asset = await fetch(url)
  const type = asset.headers.get('content-type') ?? ''
  if (!asset.ok || type.includes('text/html') || (url.pathname.endsWith('.css') ? !type.includes('css') : !/(javascript|ecmascript)/.test(type))) throw new Error(`Invalid asset: ${url} (${asset.status}, ${type})`)
  console.log(`OK ${url.pathname} (${type})`)
}
console.log(`OK ${entry}`)
