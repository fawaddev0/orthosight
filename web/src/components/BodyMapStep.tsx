import { useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { BodyMapNode } from '../types'

type Props = { node: BodyMapNode; disabled: boolean; onSelect: (value: string) => void }
const regions: Record<string, { x: number; y: number; rx: number; ry: number }> = {
  region_shoulder: { x: 81, y: 77, rx: 15, ry: 13 },
  region_neck: { x: 100, y: 54, rx: 12, ry: 10 },
  region_lower_back: { x: 100, y: 133, rx: 19, ry: 12 },
  region_knee: { x: 87, y: 210, rx: 12, ry: 11 },
  shoulder_outer: { x: 69, y: 116, rx: 17, ry: 26 },
  shoulder_front: { x: 101, y: 111, rx: 19, ry: 18 },
  shoulder_top: { x: 88, y: 81, rx: 21, ry: 11 },
  shoulder_back: { x: 143, y: 165, rx: 15, ry: 20 },
  shoulder_deep: { x: 123, y: 125, rx: 16, ry: 23 },
  shoulder_neck_arm: { x: 119, y: 67, rx: 13, ry: 15 },
}

export function BodyMapStep({ node, disabled, onSelect }: Props) {
  const [active, setActive] = useState<string | null>(null)
  const shoulder = node.id === '0110'
  const activate = (event: KeyboardEvent<SVGEllipseElement>, value: string) => {
    if (!disabled && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); onSelect(value) }
  }
  return <>
    <h1>{node.title}</h1><p className="step-intro">{node.patientText}</p>
    <div className="body-map-card">
      <p className="map-caption">{shoulder ? 'Shoulder detail' : 'Front view'} <span>Choose an area</span></p>
      <svg className="body-map" viewBox="0 0 200 300" role="group" aria-label={shoulder ? 'Shoulder pain map' : 'Body pain map'}>
        {shoulder ? <g className="body-outline"><path d="M116 25 C112 46 118 58 139 69 C161 81 167 106 165 143 L164 272 L80 272 L76 177 C72 156 58 147 56 127 C52 107 63 80 86 70 C99 65 102 50 101 25 Z" /><path d="M65 102 C80 83 105 82 129 96 M87 70 C93 87 104 100 118 104" fill="none" /></g> : <g className="body-outline"><circle cx="100" cy="31" r="18" /><path d="M88 50 L83 60 C65 62 57 70 52 84 L37 139 Q34 151 42 153 Q49 154 53 144 L68 106 L70 153 L76 175 L72 233 L68 277 Q68 288 77 288 Q85 288 87 278 L98 212 L102 212 L113 278 Q115 288 123 288 Q132 288 132 277 L128 233 L124 175 L130 153 L132 106 L147 144 Q151 154 158 153 Q166 151 163 139 L148 84 C143 70 135 62 117 60 L112 50 Z" /></g>}
        {node.hotspots.map((spot) => { const region = regions[spot.svgRegionId]; if (!region) return null; return <ellipse key={spot.value} id={spot.svgRegionId} cx={region.x} cy={region.y} rx={region.rx} ry={region.ry} className={`map-region${spot.enabled === false ? ' coming-soon' : ''}${active === spot.value ? ' is-active' : ''}`} role="button" tabIndex={disabled ? -1 : 0} aria-label={spot.label} aria-disabled={disabled} onMouseEnter={() => setActive(spot.value)} onMouseLeave={() => setActive(null)} onFocus={() => setActive(spot.value)} onBlur={() => setActive(null)} onClick={() => !disabled && onSelect(spot.value)} onKeyDown={(event) => activate(event, spot.value)} /> })}
      </svg>
    </div>
    <div className="map-options" aria-label="Choose an area">
      {node.hotspots.map((spot) => <button type="button" key={spot.value} className={`map-option${spot.enabled === false ? ' coming-soon' : ''}${active === spot.value ? ' is-active' : ''}`} onMouseEnter={() => setActive(spot.value)} onMouseLeave={() => setActive(null)} onFocus={() => setActive(spot.value)} onBlur={() => setActive(null)} disabled={disabled} onClick={() => onSelect(spot.value)}>{spot.label}<span aria-hidden="true">↗</span></button>)}
    </div>
  </>
}
