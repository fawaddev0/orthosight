import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { bindJointScroll } from './jointScroll'
import { Overview } from './Overview'
import { regions } from './regions'
import { targetFor } from './tour'

function ConditionGraph({ index, compact }: { index: number; compact: boolean }) {
  const region = regions[index]
  const { x, y, nodeX, right } = targetFor(index, compact)
  const nodes = region.conditions.map((_, i) => .30 + i * .12)
  return <div className={'os-graph ' + (right ? 'labels-left' : 'labels-right')}>
    <h3 className="os-area-title" style={{ left: nodeX * 100 + '%' }}>
      {region.name}<span aria-hidden="true">.</span>
    </h3>
    <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
      {nodes.map((ey, i) => {
        const dx = (nodeX - x) * .54
        const path = ['M', x, y, 'C', x + dx, y, nodeX - dx, ey, nodeX, ey]
          .map(value => typeof value === 'number' ? value * 1000 : value).join(' ')
        return <g key={i}>
          <path className="os-connector" d={path} pathLength="1" />
          <path className="os-signal" d={path} pathLength="1" style={{ animationDelay: -i * .48 + 's' }} />
        </g>
      })}
    </svg>
    <div className="os-ring" style={{ left: x * 100 + '%', top: y * 100 + '%' }} />
    <ul aria-label={region.name + ' conditions'}>
      {nodes.map((node, i) =>
        <li key={i} style={{ left: nodeX * 100 + '%', top: node * 100 + '%' }}>
          <span style={{ animationDelay: -i * .72 + 's' }}>{region.conditions[i]}</span>
        </li>
      )}
    </ul>
    {region.comingSoon && <p className="os-coming">Assessment coming soon</p>}
  </div>
}

export function JointExplorer({ children, ready }: { children: ReactNode; ready: boolean }) {
  const [index, setIndex] = useState(0)
  const [compact, setCompact] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const region = regions[index]

  useLayoutEffect(() => {
    const surface = canvas.current
    const layer = stage.current
    if (!ready || !surface || !layer || !window.matchMedia || !window.ResizeObserver) return
    return bindJointScroll(layer, surface, setIndex, setCompact)
  }, [ready])

  return <div className="os-sequence">
    <div id="body-areas" className="os-stop" />
    <div className="os-scene">
      {children}
      <section className="os-explorer" aria-label="Body areas">
        <div ref={stage} className="os-stage">
          <Overview />
          <canvas ref={canvas} aria-hidden="true" />
        </div>
        <div className="os-map-heading">
          <h2><span data-text="What areas">What areas</span>{' '}<em>do we cover?</em></h2>
        </div>
        <ConditionGraph index={index} compact={compact} />
        <span className="sr-only" aria-live="polite" aria-atomic="true">{region.name}, {index + 1} of {regions.length}</span>
      </section>
    </div>
  </div>
}
