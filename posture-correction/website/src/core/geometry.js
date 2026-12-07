export const SIDES = {
  left: { shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27, heel: 29, foot: 31, ear: 7 },
  right: { shoulder: 12, elbow: 14, wrist: 16, hip: 24, knee: 26, ankle: 28, heel: 30, foot: 32, ear: 8 },
}

export const point = (landmarks, index, width = 1, height = 1) => {
  const p = landmarks[index]
  // Analysis points are [x, y, visibility] pixel tuples; MediaPipe's raw
  // browser result uses {x, y, visibility} objects. Accept either shape.
  if (Array.isArray(p)) return [p[0] * width, p[1] * height]
  return [p.x * width, p.y * height]
}
export const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
export function angle(a, b, c) {
  const ba = [a[0] - b[0], a[1] - b[1]]
  const bc = [c[0] - b[0], c[1] - b[1]]
  const dot = ba[0] * bc[0] + ba[1] * bc[1]
  const cosine = dot / (Math.hypot(...ba) * Math.hypot(...bc) + 1e-6)
  return Math.acos(Math.max(-1, Math.min(1, cosine))) * 180 / Math.PI
}
export const joint = (landmarks, side, name, width, height) => point(landmarks, SIDES[side][name], width, height)
export const median = (values) => {
  if (!values.length) return 0
  const s = [...values].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}
export function penalty(value, [points, start, end], lowerIsWorse = false) {
  if (lowerIsWorse) [value, start, end] = [-value, -start, -end]
  return points * Math.max(0, Math.min(1, (value - start) / (end - start)))
}
export class Smoother {
  constructor(alpha = 0.5) { this.alpha = alpha; this.state = null }
  update(points) {
    if (!this.state) this.state = points.map(p => [...p])
    else points.forEach((p, i) => {
      this.state[i][0] = this.alpha * p[0] + (1 - this.alpha) * this.state[i][0]
      this.state[i][1] = this.alpha * p[1] + (1 - this.alpha) * this.state[i][1]
      this.state[i][2] = p[2]
    })
    return this.state
  }
  reset() { this.state = null }
}
export class SideChooser {
  constructor(margin = 0.1) { this.margin = margin; this.side = null }
  update(points) {
    const score = side => median(['shoulder', 'hip', 'knee', 'ankle'].map(n => points[SIDES[side][n]][2]))
    const left = score('left'), right = score('right')
    const best = left >= right ? 'left' : 'right'
    if (!this.side || score(best) > score(this.side) + this.margin) this.side = best
    return this.side
  }
}
export class ViewDetector {
  constructor() { this.view = null; this.history = [] }
  update(points, width = 1, height = 1) {
    const vis = side => median(['shoulder','hip','knee','ankle'].map(n => points[SIDES[side][n]][2]))
    const hidden = Math.abs(vis('left') - vis('right')) > 0.3
    const ls=joint(points,'left','shoulder',width,height), rs=joint(points,'right','shoulder',width,height)
    const lh=joint(points,'left','hip',width,height), rh=joint(points,'right','hip',width,height)
    const widthRatio = Math.abs(ls[0]-rs[0])/(distance([(ls[0]+rs[0])/2,(ls[1]+rs[1])/2],[(lh[0]+rh[0])/2,(lh[1]+rh[1])/2])+1e-6)
    this.history.push(hidden ? 0 : widthRatio)
    if(this.history.length>15)this.history.shift()
    const ratio=median(this.history)
    if(!this.view)this.view=ratio>0.5?'front':'side'
    else if(this.view==='side'&&ratio>0.6)this.view='front'
    else if(this.view==='front'&&ratio<0.4)this.view='side'
    return this.view
  }
}
export class HipDrop {
  constructor(fps=30) { this.history=[]; this.limit=Math.max(1,Math.round(fps*4)) }
  update(points,width=1,height=1) {
    const mid = name => { const a=joint(points,'left',name,width,height),b=joint(points,'right',name,width,height); return [(a[0]+b[0])/2,(a[1]+b[1])/2] }
    const standingHeight=mid('ankle')[1]-mid('hip')[1]
    this.history.push(standingHeight); if(this.history.length>this.limit)this.history.shift()
    const standing=Math.max(...this.history), ratio=standingHeight/(standing+1e-6)
    return Math.max(40,Math.min(180,180-200*(1-ratio)))
  }
}
export function toPixelPoints(landmarks, width, height) {
  return landmarks.map(p => [p.x * width, p.y * height, p.visibility ?? 0])
}
