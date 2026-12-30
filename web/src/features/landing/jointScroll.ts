import { createPointCloud } from './pointCloud'
import { lastStop, ramp, tourFrame, type TourFrame } from './tour'

function showStill(image: HTMLImageElement, view: TourFrame) {
  image.style.transform = [
    `translate(${view.aimX}px, ${view.aimY}px)`, `scale(${view.zoom})`, `rotate(${view.roll}rad)`,
    `rotateX(${view.pitch}rad)`, `rotateY(${view.yaw}rad)`, `translate(${64 - view.pivotX}px, ${-view.pivotY}px)`,
  ].join(' ')
}

export function bindJointScroll(
  stage: HTMLElement, canvas: HTMLCanvasElement,
  select: (index: number) => void, setCompact: (value: boolean) => void,
) {
  const explorer = stage.closest('section')!
  const scene = explorer.parentElement!
  const sequence = scene.parentElement!
  const hero = scene.querySelector<HTMLElement>('.os-hero')!
  const overview = stage.querySelector<HTMLImageElement>('.os-overview img')!
  const heading = explorer.querySelector<HTMLElement>('.os-map-heading')!
  const firstLine = heading.querySelector<HTMLElement>('h2 > span')!
  const graph = explorer.querySelector<HTMLElement>('.os-graph')!
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let start = 0
  let stride = 1
  let target = 0
  let position = 0
  let active = -1
  let cloud: ReturnType<typeof createPointCloud>
  let disposed = false
  let previous = -1
  let layout = { width: stage.clientWidth, height: stage.clientHeight }
  // Coalesce input events and stop requesting frames once the camera settles.
  let pending = 0
  let lastTime = 0
  function requestDraw() {
    if (!pending && !disposed) pending = requestAnimationFrame(draw)
  }
  const scroll = () => {
    const next = Math.min(lastStop, Math.max(0, (window.scrollY - start) / stride))
    if (target === next) return
    target = next
    requestDraw()
  }
  const resize = () => {
    stride = Math.max(1, (sequence.offsetHeight - scene.offsetHeight) / lastStop)
    start = sequence.getBoundingClientRect().top + window.scrollY
    layout = { width: stage.clientWidth, height: stage.clientHeight }
    setCompact(layout.width / layout.height < .95)
    // Keep the first words black on paper and white over the dark left shoulder.
    const view = tourFrame(1, layout)
    const left = (layout.width - firstLine.parentElement!.offsetWidth) / 2
    const top = layout.height * .55 - firstLine.offsetHeight / 2
    const contour = [[406, 224], [354, 259], [312, 276], [289, 299], [280, 330], [277, 366], [246, 468]]
      .map(([x, y]) => `${view.aimX + (x - view.pivotX) * view.zoom - left}px ${view.aimY + (y - view.pivotY) * view.zoom - top}px`)
    firstLine.style.setProperty('--text-cut', 'polygon(' + contour.join(',') + ', 100% 190%, 100% -100%)')
    scroll()
    cloud?.resize()
    previous = -1
    requestDraw()
  }
  const resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(sequence)
  resizeObserver.observe(stage)
  resizeObserver.observe(firstLine)
  resize()
  position = target
  window.addEventListener('scroll', scroll, { passive: true })
  motion.addEventListener('change', resize)

  // A media query can replace the texture after a phone rotates. Retain
  // the geometry and the current camera position when this happens.
  let source = ''
  const loadMaterial = () => {
    if (disposed || !overview.naturalWidth || source === overview.currentSrc) return
    source = overview.currentSrc
    if (!cloud) {
      cloud = createPointCloud(canvas, overview)
      cloud?.resize()
    } else if ('updateMaterial' in cloud) {
      cloud.updateMaterial()
    }
    previous = -1
    requestDraw()
  }
  const onLoad = () => {
    if (target || cloud) loadMaterial()
  }
  overview.addEventListener('load', onLoad)
  // Prepare GPU buffers in idle time. No particles or mesh are drawn on the hero.
  const idle = window.requestIdleCallback?.(() => {
    if (overview.complete) loadMaterial()
  })

  const style = scene.style
  function draw(now: number) {
    pending = 0
    if (target > 0 && !source && overview.complete) loadMaterial()
    const gap = target - position
    const elapsed = lastTime ? Math.min(now - lastTime, 64) : 16
    if (motion.matches) position = Math.round(target)
    else if (Math.abs(gap) < .0005) position = target
    else {
      const eased = Math.abs(gap) * (1 - Math.exp(-elapsed / 76))
      // Give the assembly time to read when the down arrow jumps one screen.
      const travel = target <= 1.1 && gap > 0 ? Math.min(eased, elapsed / 840) : eased
      position += Math.sign(gap) * travel
    }
    if (!motion.matches && target !== position) {
      lastTime = now
      requestDraw()
    } else lastTime = 0
    if (previous === position) return
    const view = tourFrame(position, layout)
    if (view.index !== active) {
      active = view.index
      select(active)
    }
    hero.inert = view.hero < .1
    heading.inert = view.heading === 0
    graph.inert = view.labels === 0
    explorer.inert = heading.inert && graph.inert
    style.setProperty('--hero-alpha', String(view.hero))
    style.setProperty('--heading', String(view.heading))
    style.setProperty('--highlight', String(ramp(.58, .84, position)))
    style.setProperty('--frame', String(view.approach))
    style.setProperty('--label', String(view.labels))
    style.setProperty('--focal-x', view.aimX + 'px')
    style.setProperty('--focal-y', view.aimY + 'px')
    const nativeSurface = !cloud || cloud.nativeSurface
    style.setProperty('--body-alpha', String(nativeSurface ? view.surface : 0))
    if (nativeSurface && view.surface) showStill(overview, view)
    if (view.surface || view.particles || previous > 0) cloud?.draw(view, now / 1000)
    previous = position
  }
  requestDraw()
  return () => {
    disposed = true
    overview.removeEventListener('load', onLoad)
    if (idle !== undefined) window.cancelIdleCallback(idle)
    resizeObserver.disconnect()
    cancelAnimationFrame(pending)
    window.removeEventListener('scroll', scroll)
    motion.removeEventListener('change', resize)
    cloud?.dispose()
    hero.inert = explorer.inert = graph.inert = heading.inert = false
    scene.removeAttribute('style')
  }
}
