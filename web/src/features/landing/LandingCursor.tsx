import { useEffect, useRef } from 'react'

export function LandingCursor() {
  const cursor = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const node = cursor.current
    if (!node || !window.matchMedia) return
    const mouse = window.matchMedia('(any-pointer: fine) and (any-hover: hover)')
    const hide = () => node.classList.remove('is-visible')
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || !mouse.matches) {
        hide()
        return
      }
      node.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`
      node.classList.add('is-visible')
    }
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerdown', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', hide)
    window.addEventListener('blur', hide)
    mouse.addEventListener('change', hide)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', move)
      document.documentElement.removeEventListener('pointerleave', hide)
      window.removeEventListener('blur', hide)
      mouse.removeEventListener('change', hide)
    }
  }, [])

  return <div className="os-cursor" ref={cursor} aria-hidden="true" />
}
