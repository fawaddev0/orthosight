import { SIDES, distance } from './geometry.js'
const visible=(p,w,h)=>Array.isArray(p)&&p.length>=3&&p.slice(0,3).every(Number.isFinite)&&p[2]>=.4&&p[0]>=0&&p[0]<=w&&p[1]>=0&&p[1]<=h
export class ScapulaSettingTracker {
  constructor() { this.coach={reps:[],attempts:[],stage:'POSITION'}; this.locked=false; this.resetTracking() }
  resetTracking() { this.pending=null; this.startRequested=false; this.lastTime=null; this.validLast=false; this.missingSince=null; this.coach.stage=this.locked?'AWAIT_RELEASE':'POSITION' }
  requestStart() { if (!this.locked && !this.pending && this.coach.stage==='READY') this.startRequested=true }
  requestRelease() { this.pending=null; this.startRequested=false; this.locked=false; this.validLast=false; this.coach.stage='POSITION' }
  result(phase,cue,extra={}) { this.coach.stage=phase; return {phase,cue,depth:'—',progress:0,view:'side',rep:null,canRelease:!!this.pending||this.locked,...extra} }
  update(bodies,w,h,time) {
    if (!Number.isFinite(time)) { this.pending=null; this.startRequested=false; this.validLast=false; return this.result('POSITION','Waiting for a valid camera frame') }
    if (this.lastTime!==null && time<=this.lastTime) return this.result(this.coach.stage,'Waiting for the next camera frame')
    const dt=this.lastTime===null?0:time-this.lastTime; this.lastTime=time
    if (dt>.8 || bodies.length>1) { this.pending=null; this.startRequested=false; this.validLast=false }
    const raw=bodies.length===1?bodies[0]:null
    let side=null
    if (Array.isArray(raw)&&raw.length===33) for (const name of ['left','right']) {
      const ids=SIDES[name], pts=[ids.shoulder,ids.hip,ids.elbow,ids.wrist].map(i=>raw[i])
      if (!pts.every(p=>visible(p,w,h))) continue
      const [sh,hip,el,wr]=pts, torso=distance(sh,hip)
      if (torso>=h*.15 && Math.abs(hip[0]-sh[0])>=1.3*Math.abs(hip[1]-sh[1]) && distance(sh,el)<=torso*.95 && distance(hip,wr)<=torso*.8 && distance(sh,wr)>=torso*.35) { side=name; break }
    }
    if (!side) {
      this.validLast=false; this.startRequested=false; this.missingSince ??= time
      if (time-this.missingSince>.8 || bodies.length>1) this.pending=null
      return this.result(this.locked?'AWAIT_RELEASE':'POSITION','Lie face down with arms by your sides; show a shoulder, hip, elbow and wrist')
    }
    if (this.missingSince!==null && time-this.missingSince>.8) this.pending=null
    this.missingSince=null
    if (this.locked) return this.result('AWAIT_RELEASE','Hold complete. Relax, then select Relax / next hold',{depth:'0.0s',progress:100,points:raw,side})
    if (this.startRequested) { this.startRequested=false; this.pending={start:time,elapsed:0}; this.validLast=false }
    if (!this.pending) { this.validLast=true; return this.result('READY','Face down, gently draw shoulder blades together and down, ease halfway; start when ready. Neck relaxed.',{points:raw,side}) }
    if (this.validLast && dt<=.8) this.pending.elapsed+=dt
    this.validLast=true
    const p=this.pending
    if (p.elapsed>=10) {
      const rep={rep:this.coach.reps.length+1,exercise:'scapula-setting',start_s:p.start,bottom_s:p.start,time_s:time,view:'side',score:null,category:'Timed',verification:'guided-timer',valid:true,measured:{hold_s:10},points_lost:{},main_fault:null,cue:'Timed hold complete; relax',live_faults:[]}
      this.coach.reps.push(rep); this.coach.attempts.push(rep); this.pending=null; this.locked=true
      return this.result('AWAIT_RELEASE','Hold complete. Relax, then select Relax / next hold',{rep,depth:'0.0s',progress:100,points:raw,side})
    }
    return this.result('HOLD','Guided hold: keep your neck relaxed',{depth:`${Math.max(0,10-p.elapsed).toFixed(1)}s`,progress:Math.min(100,p.elapsed*10),points:raw,side})
  }
}
