import { useEffect, useRef } from 'react'

const font = '700 360px Inter'
const orange = '#ff5400'
const cell = 20
const runway = 65
const fillTime = .94

// Place one ball in each occupied cell of the word. Lower rows land first,
// so new arrivals build up the letters instead of passing through them.
function buildWord() {
  const mask = document.createElement('canvas')
  const ink = mask.getContext('2d')!
  ink.font = font
  ink.letterSpacing = '-20px'
  const split = ink.measureText('ortho').width
  mask.width = Math.ceil(split + ink.measureText('sight').width + 16)
  mask.height = 395
  ink.font = font
  ink.letterSpacing = '-20px'
  ink.fillStyle = '#fff'
  ink.fillText('ortho', 0, 285)
  ink.fillStyle = orange
  ink.fillText('sight', split, 285)

  const { data } = ink.getImageData(0, 0, mask.width, mask.height)
  const columns = []
  for (let x = cell / 2; x < mask.width; x += cell) {
    // Stagger neighboring columns, keeping every trajectory vertical.
    const start = .44 + .45 * x / mask.width + Math.random() * .17
    const balls = []
    for (let y = cell / 2; y < mask.height; y += cell) {
      const pixel = 4 * (y * mask.width + x)
      if (data[pixel + 3] < 128) continue
      const height = y + runway + 90
      const fall = Math.sqrt(2 * height / 4500)
      const land = start + fillTime * (1 - y / mask.height)
      balls.push({ y, fall, land, height, color: data[pixel + 1] < 180 ? orange : '#fff' })
    }
    columns.push({ x, start, balls })
  }
  return { mask, columns }
}

export function ParticleWordmark() {
  const root = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = root.current
    const context = canvas?.getContext('2d')
    const word = canvas?.parentElement
    if (!canvas || !context || !word || !document.fonts || !window.IntersectionObserver) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let disposed = false
    let observer: IntersectionObserver | undefined
    void document.fonts.load(font).then(() => {
      if (disposed) return
      const { mask, columns } = buildWord()
      canvas.width = mask.width
      canvas.height = mask.height + runway
      let start = 0
      const draw = (now: number) => {
        if (!start) start = now
        const elapsed = (now - start) / 1000
        context.clearRect(0, 0, canvas.width, canvas.height)
        if (reduced.matches || elapsed >= 2.4) {
          context.drawImage(mask, 0, runway)
          return
        }

        // A continuous fill follows the bouncing balls and preserves the edges of the type.
        for (const column of columns) {
          const { x, balls } = column
          const level = Math.min(1, (elapsed - column.start - .18) / fillTime)
          if (level > 0) {
            const height = Math.ceil(mask.height * level)
            const top = mask.height - height
            context.globalAlpha = 1
            context.drawImage(mask, x - cell / 2, top, cell, height,
              x - cell / 2, top + runway, cell, height)
          }
          for (const ball of balls) {
            const age = elapsed - ball.land
            if (age < -ball.fall || age >= .26) continue
            const falling = (age + ball.fall) / ball.fall
            const bounce = Math.min(1, age / .13)
            const lift = age < 0 ? ball.height * (1 - falling ** 2) : 4 * bounce * (1 - bounce) * cell * .75
            const y = ball.y + runway - lift
            if (y <= 0) continue
            context.globalAlpha = Math.min(1, y / runway, (.26 - age) / .1)
            context.fillStyle = ball.color
            context.beginPath()
            context.arc(x, y, cell * .45, 0, 2 * Math.PI)
            context.fill()
          }
        }
        context.globalAlpha = 1
        frame = requestAnimationFrame(draw)
      }
      canvas.classList.add('is-ready')
      observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) {
          cancelAnimationFrame(frame)
          context.clearRect(0, 0, canvas.width, canvas.height)
          start = 0
        } else if (!start && entry.intersectionRatio >= .35) {
          frame = requestAnimationFrame(draw)
        }
      }, { threshold: [0, .35] })
      observer.observe(word)
    })
    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      observer?.disconnect()
    }
  }, [])

  return <div className="os-wordmark" role="img" aria-label="OrthoSight">
    <canvas ref={root} aria-hidden="true" />
    <span aria-hidden="true">ortho<em>sight</em></span>
  </div>
}
