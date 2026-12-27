import { crossoverLandmarks, landmarkVisible } from './exercise-landmarks.js'
import { PersonContinuity } from './person-continuity.js'

const valid = (p, w, h) => p && p.every(Number.isFinite) && p[2] >= .4 && p[0] >= 0 && p[0] <= w && p[1] >= 0 && p[1] <= h

export function guideFor(exercise, w, h) {
  if (exercise === 'scapula-setting') return { x:w*.08, y:h*.15, width:w*.84, height:h*.7 }
  if (['pendulum','elbow-flexion','elbow-extension','crossover-arm-stretch','passive-external-rotation','sleeper-stretch'].includes(exercise)) return { x:w*.08, y:h*.06, width:w*.84, height:h*.88 }
  return exercise === 'pushup' ? { x:w*.08, y:h*.15, width:w*.84, height:h*.7 } : { x:w*.2, y:h*.06, width:w*.6, height:h*.88 }
}

export class BodyTracker {
  constructor() { this.continuity = new PersonContinuity(); this.box = null; this.last = null; this.state = 'searching'; this.changed = 0; this.message = 'Searching for person…'; this.pending = this.message; this.pendingAt = 0 }
  update(bodies, w, h, now, exercise, options = {}) {
    if (exercise === 'crossover-arm-stretch') {
      const definition = crossoverLandmarks(options.arm || 'left')
      const points = bodies.length === 1 && Array.isArray(bodies[0]) ? bodies[0] : null
      const continuity = this.continuity.update(points, w, h, now, bodies.length)
      const ready = !!points && definition.indexes.every(i => landmarkVisible(points[i], w, h))
      const message = bodies.length > 1 ? 'Multiple people detected. Please exercise alone.' : !points ? 'Searching for person…' : ready ? 'Joints visible.' : 'Show both shoulders, hips, and your selected elbow and wrist.'
      return { message, points, box: null, guide: guideFor(exercise, w, h), ready, landmarksVisible: ready,
        continuity: continuity.status, continuityReason: continuity.reason, subjectChanged: continuity.status === 'discontinuity', indexes: definition.indexes }
    }
    if (bodies.length !== 1) {
      const message = bodies.length > 1 ? 'Multiple people detected. Please exercise alone.' : this.last && now-this.last < 800 ? 'Tracking lost. Searching again…' : 'Searching for person…'
      if (!this.last || now-this.last >= 800 || bodies.length > 1) this.box = null
      this.message = message
      return { message, points:null, box:null, ready:false, guide:guideFor(exercise,w,h) }
    }
    const points = bodies[0], good = points.filter(p => valid(p,w,h))
    if (good.length < 4 || ![11,12,23,24].some(i => valid(points[i],w,h))) return this.update([],w,h,now,exercise,options)
    const xs=good.map(p=>p[0]), ys=good.map(p=>p[1]), pad=Math.max(w,h)*.04
    const next={x:Math.min(...xs)-pad,y:Math.min(...ys)-pad,right:Math.max(...xs)+pad,bottom:Math.max(...ys)+pad}
    const previous = this.box
    const jump = previous && Math.hypot((next.x+next.right-previous.x-previous.right)/2,(next.y+next.bottom-previous.y-previous.bottom)/2) > Math.max(previous.right-previous.x,previous.bottom-previous.y)*.8
    if (!previous || jump || !this.last || now-this.last>800) this.box=next
    else for (const key of ['x','y','right','bottom']) {
      const expand = key==='x'||key==='y' ? next[key]<previous[key] : next[key]>previous[key]
      this.box[key]=previous[key]+(next[key]-previous[key])*(expand?.7:.18)
    }
    this.last=now
    const offset = options.arm === 'right' ? 1 : 0
    const groups=exercise==='sleeper-stretch' ? [[11+offset],[23+offset],[13+offset],[15+offset]] : ['crossover-arm-stretch','passive-external-rotation'].includes(exercise) ? [[11],[12],[23],[24],[13+offset],[15+offset]] : ['pendulum','elbow-flexion','elbow-extension'].includes(exercise)
      ? [[11+offset],[13+offset],[15+offset],[23+offset],...(exercise === 'pendulum' && options.mode === 'side-to-side' ? [[12-offset],[24-offset]] : [])]
      : [[0,7,8],[11],[12],[23],[24],[25],[26],[27],[28],[15],[16],[29,31],[30,32]]
    const complete=exercise==='scapula-setting' ? [0,1].some(offset=>[11,23,13,15].every(i=>valid(points[i+offset],w,h))) : groups.every(g=>g.some(i=>valid(points[i],w,h)))
    const guide=guideFor(exercise,w,h), b=this.box
    const clipped=b.x<0 || b.y<0 || b.right>w || b.bottom>h
    const outside=b.x<guide.x || b.y<guide.y || b.right>guide.x+guide.width || b.bottom>guide.y+guide.height
    const armExercise=['pendulum','elbow-flexion','elbow-extension','crossover-arm-stretch','passive-external-rotation','sleeper-stretch'].includes(exercise)
    const wanted=clipped?'Move backward to fit inside the frame.':!complete?exercise==='scapula-setting'?'Keep one shoulder, hip, elbow and wrist visible.':armExercise?'Keep your selected shoulder, elbow, wrist and hips visible.':'Keep your head, hands and feet visible.':outside?'Move toward the center of the guide.':exercise==='scapula-setting'?'Side landmarks detected.':armExercise?'Shoulder landmarks detected.':'Full body detected.'
    if(wanted!==this.pending){this.pending=wanted;this.pendingAt=now}
    if(now-this.pendingAt>=300 || this.message.includes('Searching') || this.message.includes('lost')) this.message=wanted
    return {message:this.message,points,box:b,guide,ready:complete&&!clipped,subjectChanged:!!jump}
  }
}

export function drawBody(ctx, body, connections, w, h, overlay) {
  const g=body.guide
  ctx.save();ctx.lineWidth=Math.max(2,w/500);ctx.strokeStyle='rgba(255,255,255,.65)';ctx.setLineDash([12,8]);ctx.strokeRect(g.x,g.y,g.width,g.height);ctx.setLineDash([])
  if(body.box){const b=body.box;ctx.strokeStyle=body.ready?'#b8f36b':'#ffc66d';ctx.strokeRect(Math.max(0,b.x),Math.max(0,b.y),Math.min(w,b.right)-Math.max(0,b.x),Math.min(h,b.bottom)-Math.max(0,b.y))}
  const points = overlay === undefined ? body.points : overlay.points
  ctx.save(); if (overlay !== undefined && !overlay.alphas) ctx.globalAlpha *= overlay.opacity
  if(points){ctx.strokeStyle='#b8f36b';ctx.fillStyle='#b8f36b';ctx.lineWidth=Math.max(2,w/400);for(const {start,end} of connections){const a=points[start],b=points[end];if(valid(a,w,h)&&valid(b,w,h)){ctx.save();ctx.globalAlpha *= Math.min(overlay?.alphas?.[start] ?? 1,overlay?.alphas?.[end] ?? 1);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();ctx.restore()}}for(const i of (body.indexes || points.map((_,index)=>index))){const p=points[i];if(valid(p,w,h)){ctx.save();ctx.globalAlpha *= overlay?.alphas?.[i] ?? 1;ctx.beginPath();ctx.arc(p[0],p[1],Math.max(2,w/450),0,Math.PI*2);ctx.fill();ctx.restore()}}}
  ctx.restore()
  ctx.restore()
}
