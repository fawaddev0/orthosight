import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { gsap } from 'gsap'
import './intro.css'

export type IntroPhase = 'loading' | 'opening' | 'ready'

const bone = `M20 60 C20 54 6 49 6 34 C6 18 18 7 33 7
  C57 7 53 34 101 38 Q200 45 299 38 C347 34 343 7 367 7
  C382 7 394 18 394 34 C394 49 380 54 380 60
  C380 66 394 71 394 86 C394 102 382 113 367 113
  C343 113 347 86 299 82 Q200 75 101 82 C53 86 57 113 33 113
  C18 113 6 102 6 86 C6 71 20 66 20 60Z`

function BoneMeter() {
  return <div className="os-meter" role="progressbar" aria-label="Loading OrthoSight" aria-valuenow={0}>
    <svg viewBox="0 0 400 120" aria-hidden="true">
      <defs>
        <clipPath id="os-bone"><path d={bone} /></clipPath>
      </defs>
      <rect className="os-meter-fill" clipPath="url(#os-bone)" width="0" height="120" fill="var(--orange)" />
      <path d={bone} fill="none" stroke="#777" strokeWidth="1" vectorEffect="non-scaling-stroke" />
    </svg>
    <span aria-hidden="true"><span className="os-meter-value">0</span>%</span>
  </div>
}

export function LandingIntro({ onPhase }: { onPhase: (phase: IntroPhase) => void }) {
  const screen = useRef<HTMLDivElement>(null)
  const [loaded, setLoaded] = useState(false)
  const split = useRef<gsap.core.Timeline | null>(null)

  useLayoutEffect(() => {
    const layer = screen.current!
    document.getElementById('root')?.removeAttribute('data-intro')
    window.scrollTo({ top: 0, behavior: 'instant' })
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const meter = layer.querySelector<HTMLElement>('.os-meter')!
    const fill = meter.querySelector<SVGRectElement>('.os-meter-fill')!
    const value = meter.querySelector<HTMLElement>('.os-meter-value')!
    const hero = layer.parentElement?.querySelector<HTMLImageElement>('.os-overview img')
    const progress = { value: 0 }
    let disposed = false
    const paint = () => {
      const percent = String(Math.floor(progress.value))
      fill.setAttribute('width', String(6 + progress.value * 3.88))
      value.textContent = percent
      meter.setAttribute('aria-valuenow', percent)
    }
    // Slow down near the end if the first image or typeface is still decoding.
    const loading = gsap.timeline({ onUpdate: paint })
      .fromTo(meter, { opacity: 0, scale: .93 }, { opacity: 1, scale: 1, duration: .46, ease: 'power2.out' }, 0)
      .to(progress, { value: 84, duration: 1.25, ease: 'power1.inOut' }, 0)
      .to(progress, { value: 96, duration: 3, ease: 'power1.out' })

    const reveal = gsap.timeline({ paused: true, onComplete: () => setLoaded(true) })
      .to(progress, { value: 100, duration: .34, ease: 'power2.out', onUpdate: paint })
      .to(meter, { opacity: 0, scale: .93, duration: .3, ease: 'power2.in' }, '+=.16')

    let minimum = 0
    let limit = 0
    const firstPaint = Promise.allSettled([hero?.decode?.(), document.fonts?.ready])
    const minimumFill = new Promise<void>(resolve => { minimum = window.setTimeout(resolve, motion.matches ? 0 : 1250) })
    const timeout = new Promise<void>(resolve => { limit = window.setTimeout(resolve, 4250) })
    void Promise.race([Promise.all([firstPaint, minimumFill]), timeout]).then(() => {
      if (disposed) return
      loading.kill()
      if (motion.matches) setLoaded(true)
      else reveal.play()
    })
    return () => {
      disposed = true
      window.clearTimeout(minimum)
      window.clearTimeout(limit)
      loading.kill()
      reveal.kill()
      split.current?.kill()
    }
  }, [])

  function enter() {
    const layer = screen.current
    if (!layer || split.current) return
    window.scrollTo({ top: 0, behavior: 'instant' })
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onPhase('ready')
      return
    }
    onPhase('opening')
    split.current = gsap.timeline({ onComplete: () => onPhase('ready') })
      .to(layer.querySelector('.os-enter'), { opacity: 0, y: 8, duration: .18 })
      .to(layer.querySelectorAll('.os-shutter'), {
        yPercent: (i: number) => i === 0 ? -102 : 102,
        rotationX: (i: number) => i === 0 ? -13 : 13,
        duration: 1.14, ease: 'power2.inOut',
      }, 0)
  }

  return <div className="os-loader" ref={screen}>
    {['top', 'bottom'].map(side => (
      <div key={side} aria-hidden="true" className={'os-shutter os-shutter-' + side}>
        {loaded && <span className="os-intro-name">ORTHOSIGHT</span>}
      </div>
    ))}
    {loaded ? <button type="button" className="os-enter" onClick={enter}>
      Get Started <ArrowRight size={19} aria-hidden />
    </button> : <BoneMeter />}
  </div>
}
