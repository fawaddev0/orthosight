import { useState } from 'react'
import type { SelfTestNode } from '../types'

const assets = import.meta.glob<string>('/public/**/*', { eager: true, query: '?url', import: 'default' })
type Props = { node: SelfTestNode; disabled: boolean; onSelect: (value: string) => void }
export function SelfTestStep({ node, disabled, onSelect }: Props) {
  const [failed, setFailed] = useState(false)
  const asset = node.media?.asset ? assets[`/public/${node.media.asset.replace(/^\/+/, '')}`] : undefined
  return <>
    <h1>{node.title}</h1><p className="step-intro">{node.patientText}</p>
    {node.safetyCue && <div className="safety-cue"><strong>Move gently</strong><p>{node.safetyCue}</p></div>}
    <div className="movement-card">{asset && !failed ? <img src={asset} alt={node.media?.alt ?? ''} onError={() => setFailed(true)} /> : <><svg viewBox="0 0 160 110" aria-hidden="true"><circle cx="70" cy="21" r="12" /><path d="M70 35v45M70 46l-27 25M70 46l31-21M70 80l-19 24M70 80l23 24" /><path className="movement-arrow" d="M100 48 Q117 40 116 18 M110 23l6-6 5 7" /></svg><p>{node.media?.alt ?? 'Follow the movement instructions above.'}</p></>}</div>
    <h2 className="step-question">{node.questionText}</h2>
    <div className="answer-list">{node.options.map((option) => <button type="button" className="answer-card" key={option.value} disabled={disabled} onClick={() => onSelect(option.value)}>{option.label}<span aria-hidden="true">→</span></button>)}</div>
  </>
}
