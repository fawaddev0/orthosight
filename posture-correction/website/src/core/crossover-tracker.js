import { SIDES, Smoother, distance } from './geometry.js'
import { categoryFor } from './rep-quality.js'
const visible = (p,w,h) => Array.isArray(p) && p.length >= 3 && p.slice(0,3).every(Number.isFinite) && p[2] >= .4 && p[0] >= 0 && p[0] <= w && p[1] >= 0 && p[1] <= h

export class CrossoverTracker {
  constructor({arm='left'} = {}) {
    if (!SIDES[arm]) throw new Error('Unsupported arm')
    this.arm=arm; this.coach={reps:[],attempts:[],stage:'POSITION'}
    this.locked=false; this.rest=0; this.released=false; this.resetTracking()
  }
  resetTracking() { this.pending=null; this.lastTime=null; this.validLast=false; this.missingSince=null; this.smoother=new Smoother(.65); this.coach.stage='POSITION' }
  result(phase,cue,extra={}) { this.coach.stage=phase; return {phase,cue,depth:'—',progress:0,view:'front',rep:null,...extra} }
  update(bodies,w,h,time) {
    if (!Number.isFinite(time)) { this.resetTracking(); return this.result('POSITION','Waiting for a valid camera frame') }
    if (this.lastTime!==null && time<=this.lastTime) return this.result('TRACKING','Waiting for the next camera frame')
    const dt=this.lastTime===null?0:time-this.lastTime; this.lastTime=time
    if (dt>.8 || bodies.length>1) { this.pending=null; this.smoother=new Smoother(.65); this.validLast=false }
    const ids=SIDES[this.arm], other=SIDES[this.arm==='left'?'right':'left'], raw=bodies.length===1?bodies[0]:null
    const required=[ids.shoulder,ids.elbow,ids.wrist,ids.hip,other.shoulder,other.hip]
    if (!Array.isArray(raw) || raw.length!==33 || !required.every(i=>visible(raw[i],w,h))) { this.validLast=false; this.missingSince ??= time; if (time-this.missingSince>.8) { this.pending=null; this.smoother=new Smoother(.65) } return this.result('POSITION','Keep both shoulders and hips and the selected elbow and wrist visible') }
    this.missingSince=null
    const pts=this.smoother.update(raw.map(p=>visible(p,w,h)?p:[0,0,0]))
    const sh=pts[ids.shoulder], el=pts[ids.elbow], hip=pts[ids.hip], opposite=pts[other.shoulder]
    const width=distance(sh,opposite), torso=distance(sh,hip), upper=distance(sh,el)
    if (width<h*.08 || torso<h*.08 || upper<h*.04 || width/torso<.3) { this.validLast=false; this.pending=null; return this.result('POSITION','Face the camera and move closer with your arm and hips visible') }
    const crossing=((el[0]-sh[0])*(opposite[0]-sh[0])+(el[1]-sh[1])*(opposite[1]-sh[1]))/(width*width)
    const raised=Math.abs(el[1]-sh[1])<torso*.5, pose=crossing>=.35 && raised, release=crossing<.18 || !raised
    let observed=this.validLast && dt<=.8?dt:0; this.validLast=true
    if (this.locked) {
      this.rest=release && this.released ? this.rest+observed : 0; this.released=release
      if (this.rest>=30 && this.released) { this.locked=false; this.rest=0; this.released=false }
      else return this.result('REST','Relax and release your arm; rest before the next hold',{depth:`${Math.max(0,30-this.rest).toFixed(1)}s`,progress:Math.min(100,this.rest/30*100),points:pts,side:this.arm})
    }
    if (!pose) { this.pending=null; return this.result('READY','Bring your selected upper arm across your chest',{points:pts,side:this.arm}) }
    if (!this.pending) { this.pending={start:time,elapsed:0,shoulder:[...sh],hip:[...hip],crossing,drift:0,variation:0,torso}; observed=0 }
    const p=this.pending, drift=Math.max(distance(sh,p.shoulder),distance(hip,p.hip))/p.torso, variation=Math.abs(crossing-p.crossing)
    if (drift>.65) { this.pending=null; this.validLast=false; return this.result('POSITION','Reposition and keep your torso in view') }
    p.drift=Math.max(p.drift,drift); p.variation=Math.max(p.variation,variation); p.elapsed+=observed
    if (p.elapsed>=30) {
      const lost={torso:Math.min(45,Math.max(0,(p.drift-.06)/.35*45)),stability:Math.min(35,Math.max(0,(p.variation-.05)/.35*35))}
      const score=Math.max(0,Math.round(100-lost.torso-lost.stability)), category=categoryFor(score), fault=lost.torso>=lost.stability?'torso':'stability', main_fault=lost[fault]>=3?fault:null
      const attempt={rep:this.coach.reps.length+1,exercise:'crossover-arm-stretch',arm:this.arm,start_s:p.start,bottom_s:p.start,time_s:time,view:'front',score,category,valid:score>=60,measured:{hold_s:p.elapsed,torso_drift:p.drift,upper_arm_variation:p.variation},points_lost:lost,main_fault,cue:`${category} hold — keep your upper arm and torso steady`,live_faults:[]}
      this.coach.attempts.push(attempt); const rep=attempt.valid?attempt:null; if(rep) this.coach.reps.push(rep)
      this.pending=null; this.locked=true; this.rest=0; this.released=false
      return this.result('REST','Hold complete. Release your arm and rest for 30 seconds',{rep,depth:'30.0s',progress:0,points:pts,side:this.arm})
    }
    return this.result('HOLD','Hold your upper arm across your chest steadily',{depth:`${Math.max(0,30-p.elapsed).toFixed(1)}s`,progress:Math.min(100,p.elapsed/30*100),points:pts,side:this.arm})
  }
}
