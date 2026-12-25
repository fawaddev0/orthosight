import type { Node } from '../../api/contracts'
import type { ShoulderLocale } from './shoulder-copy'
import './shoulder-picker.css'

const images: Record<string, string> = {
  outer_arm: 'outer-arm', front_shoulder: 'front', top_shoulder: 'top',
  back_shoulder: 'back', deep_all_around: 'deep', neck_to_arm: 'neck-arm',
}

export function ShoulderPicker({ node, disabled, locale, onSelect }: { node: Extract<Node, { type: 'body_map' }>; disabled: boolean; locale: ShoulderLocale; onSelect: (value: string) => void }) {
  return <div className="shoulder-picker">
    <p lang={locale} dir={locale === 'ur' ? 'rtl' : 'ltr'}>{locale === 'ur' ? 'وہ جگہ چنیں جہاں سب سے زیادہ تکلیف ہے۔' : 'Choose the area that bothers you most.'}</p>
    <div className="shoulder-picker-grid">
      {node.hotspots.map((spot) => <button className="shoulder-picker-card" type="button" key={spot.value} disabled={disabled} onClick={() => onSelect(spot.value)}>
        {images[spot.value] && <img src={`/assets/shoulder-areas/${images[spot.value]}.jpg`} alt="" />}
        <span>{spot.label}</span>
      </button>)}
    </div>
  </div>
}
