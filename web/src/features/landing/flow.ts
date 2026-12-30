import { ramp } from './tour'

// The outer filaments diverge and then cross the central strand.
export const strands = Array.from({ length: 13 }, (_, index) => (index - 6) / 6)

// Entry and exit points in each illustration's 600 × 460 coordinate system.
const anchors: Record<string, readonly [number, number, number, number]> = {
  'decision-tree': [300, 64, 384, 382],
  'exercise-recommendations': [417, 125, 176, 325],
  'motion-tracking': [272, 8, 300, 396],
}

function threadPath(x: number, end: number, height: number, bend: number, edge?: number) {
  const start = `M${x} 0`
  if (edge !== undefined) {
    // On a phone the thread runs around the copy, returning to the next illustration.
    const side = edge + bend * 8
    const turn = Math.min(height * .24, end * .65)
    return `${start} C${x} ${turn * (.4 + bend * .2)} ${side} 0 ${side} ${turn}
      L${side} ${height - turn}
      C${side} ${height} ${end} ${height - turn * (.45 - bend * .3)} ${end} ${height}`
  }
  if (Math.abs(end - x) < 1) {
    return `${start} C${x + bend * 32} ${height * .55} ${end - bend * 32} ${height * .45} ${end} ${height}`
  }
  const swing = (end - x) * bend
  return `${start} C${x + swing * .17} ${height * (.93 - bend * .42)}
    ${end + swing * .13} ${height * (.07 + bend * .19)} ${end} ${height}`
}

export function bindFlow(section: HTMLElement) {
  const title = section.querySelector('h2')!
  const rows = Array.from(section.querySelectorAll('li'), row => ({
    anchors: anchors[row.id] ?? [300, 64, 300, 382],
    thread: row.querySelector<SVGSVGElement>('.os-thread')!,
    art: row.querySelector<HTMLElement>('.os-flow-art')!,
    copy: row.querySelector<HTMLElement>('.os-flow-copy')!,
    start: 0, end: 0, artTop: 0, artHeight: 0, copyTop: 0,
  }))
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let top = 0
  let bottom = 0
  let frame = 0
  let progress = NaN

  function draw() {
    frame = 0
    const height = window.innerHeight
    const reveal = (a: number, b: number) => reduced.matches ? '1' : ramp(a, b, progress).toFixed(4)
    title.style.setProperty('--rise', reveal(top - height, top - height * .5))
    for (const { thread, art, copy, start, end, artTop, artHeight, copyTop } of rows) {
      thread.style.setProperty('--draw', reveal(start - height * .76, end - height * .76))
      art.style.setProperty('--build', reveal(artTop - height * .89, artTop + .26 * artHeight - height * .73))
      art.style.setProperty('--finish', reveal(artTop - height * .74, artTop + .66 * artHeight - height * .77))
      copy.style.setProperty('--rise', reveal(copyTop - height * .95, copyTop - height * .62))
    }
  }
  function schedule() {
    const next = Math.min(bottom, Math.max(top - window.innerHeight, window.scrollY))
    if (progress === next) return
    progress = next
    if (!frame) frame = requestAnimationFrame(draw)
  }

  // Read layout only when it changes. Artwork transforms happen inside these fixed anchors.
  function measure() {
    const bounds = section.getBoundingClientRect()
    top = bounds.top + window.scrollY
    bottom = bounds.bottom + window.scrollY
    let x = bounds.width / 2
    let y = title.getBoundingClientRect().bottom + 20
    const layout = rows.map(row => ({
      row, art: row.art.getBoundingClientRect(), copy: row.copy.getBoundingClientRect(),
    }))
    for (const [i, { row, art, copy }] of layout.entries()) {
      const [inX, inY, outX, outY] = row.anchors
      const endX = art.left - bounds.left + art.width * inX / 600
      const endY = art.top + art.height * inY / 460
      const side = i > 0 && copy.top >= art.bottom ? bounds.width - 10 : undefined
      row.artTop = art.top + window.scrollY
      row.artHeight = art.height
      row.copyTop = copy.top + window.scrollY
      row.start = y + window.scrollY
      row.end = endY + window.scrollY
      row.thread.style.top = y - bounds.top + 'px'
      row.thread.style.height = endY - y + 'px'
      row.thread.querySelectorAll('path').forEach((path, index) => {
        path.setAttribute('d', threadPath(x, endX, endY - y, strands[index] ?? 0, side))
      })
      x = art.left - bounds.left + art.width * outX / 600
      y = art.top + art.height * outY / 460
    }
    progress = NaN
    schedule()
  }

  const observer = new ResizeObserver(measure)
  observer.observe(section)
  observer.observe(title)
  for (const { art, copy } of rows) {
    observer.observe(art)
    observer.observe(copy)
  }
  measure()
  window.addEventListener('scroll', schedule, { passive: true })
  window.addEventListener('resize', measure)
  reduced.addEventListener('change', measure)
  return () => {
    cancelAnimationFrame(frame)
    observer.disconnect()
    window.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', measure)
    reduced.removeEventListener('change', measure)
  }
}
