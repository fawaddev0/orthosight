import type { Node } from '../../api/contracts'
import type { ShoulderLocale } from './shoulder-copy'
import './shoulder-picker.css'

const images: Record<string, string> = {
  outer_arm: 'shoulder-areas/outer-arm', front_shoulder: 'shoulder-areas/front', top_shoulder: 'shoulder-areas/top',
  back_shoulder: 'shoulder-areas/back', deep_all_around: 'shoulder-areas/deep', neck_to_arm: 'shoulder-areas/neck-arm',
  outer_elbow: 'elbow/elbow-pain-area', thumb_side_wrist: 'wrist/wrist-pain-area',
  side_neck: 'neck/neck-pain-area',
}

const panels: Record<string, { file: string; size: string; position: string }> = {
  inner_elbow: { file: 'elbow/pain-locations.png', size: '300% 300%', position: '50% 0%' },
  front_elbow: { file: 'elbow/pain-locations.png', size: '300% 300%', position: '100% 0%' },
  back_elbow: { file: 'elbow/pain-locations.png', size: '300% 300%', position: '0% 50%' },
  elbow_to_fingers: { file: 'neck/pain-locations.png', size: '200% 200%', position: '100% 0%' },
  palm_wrist_fingers: { file: 'elbow/pain-locations.png', size: '300% 300%', position: '100% 50%' },
  pinky_side_wrist: { file: 'elbow/pain-locations.png', size: '300% 300%', position: '50% 100%' },
  back_center_wrist: { file: 'elbow/pain-locations.png', size: '300% 300%', position: '100% 100%' },
  wrist_neck_referral: { file: 'neck/pain-locations.png', size: '200% 200%', position: '100% 0%' },
  back_neck: { file: 'neck/pain-locations.png', size: '200% 200%', position: '0% 0%' },
  neck_arm: { file: 'neck/pain-locations.png', size: '200% 200%', position: '100% 0%' },
  neck_head: { file: 'neck/pain-locations.png', size: '200% 200%', position: '0% 100%' },
  unclear_neck: { file: 'neck/pain-locations.png', size: '200% 200%', position: '100% 100%' },
}

export function ShoulderPicker({ node, disabled, locale, onSelect }: { node: Extract<Node, { type: 'body_map' }>; disabled: boolean; locale: ShoulderLocale; onSelect: (value: string) => void }) {
  return <div className="shoulder-picker">
    <p lang={locale} dir={locale === 'ur' ? 'rtl' : 'ltr'}>{locale === 'ur' ? 'وہ جگہ چنیں جہاں سب سے زیادہ تکلیف ہے۔' : 'Choose the area that bothers you most.'}</p>
    <div className="shoulder-picker-grid">
      {node.hotspots.map((spot) => <button className="shoulder-picker-card" type="button" key={spot.value} disabled={disabled} onClick={() => onSelect(spot.value)}>
        {images[spot.value] && <img src={`/assets/${images[spot.value]}.jpg`} alt="" />}
        {panels[spot.value] && <div className="pain-location-panel" aria-hidden="true" style={{ backgroundImage: `url(/assets/${panels[spot.value].file})`, backgroundSize: panels[spot.value].size, backgroundPosition: panels[spot.value].position }} />}
        <span>{spot.label}</span>
      </button>)}
    </div>
  </div>
}
