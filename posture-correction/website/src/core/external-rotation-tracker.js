import { SIDES, Smoother, distance } from './geometry.js'
import { categoryFor } from './rep-quality.js'
const visible = (p,w,h) => Array.isArray(p) && p.length >= 3 && p.slice(0,3).every(Number.isFinite) && p[2] >= .4 && p[0] >= 0 && p[0] <= w && p[1] >= 0 && p[1] <= h

export class ExternalRotationTracker {
  constructor({arm='left'} = {}) {
    if (!SIDES[arm]) throw new Error('Unsupported arm')
    this.arm=arm; this.coach={reps:[],attempts:[],stage:'POSITION'}
    this.locked=false; this.rest=0; this.released=false; this.resetTracking()
  }
  resetTracking() { if (!this.locked) { this.reference=null; this.calibration=null } this.pending=null; this.lastTime=null; this.validLast=false; this.missingSince=null; this.rest=0; this.released=false; this.smoother=new Smoother(.65); this.coach.stage='POSITION' }
  result(phase,cue,extra={}) { this.coach.stage=phase; return {phase,cue,depth:'—',progress:0,view:'front',rep:null,...extra} }
  update(bodies,w,h,time) {
    if (!Number.isFinite(time)) { this.pending=null; this.validLast=false; this.rest=0; this.released=false; if (!this.locked) this.resetTracking(); return this.result('POSITION','Waiting for a valid camera frame') }
    if (this.lastTime!==null && time<=this.lastTime) return this.result('TRACKING','Waiting for the next camera frame')
    const dt=this.lastTime===null?0:time-this.lastTime; this.lastTime=time
    if (dt>.8 || bodies.length>1) { if (!this.locked) { this.reference=null; this.calibration=null } this.pending=null; this.smoother=new Smoother(.65); this.validLast=false; this.rest=0; this.released=false }
    const ids=SIDES[this.arm], other=SIDES[this.arm==='left'?'right':'left'], raw=bodies.length===1?bodies[0]:null
    const required=[ids.shoulder,ids.elbow,ids.wrist,ids.hip,other.shoulder,other.hip]
    if (!Array.isArray(raw) || raw.length!==33 || !required.every(i=>visible(raw[i],w,h))) { this.validLast=false; this.missingSince ??= time; if (time-this.missingSince>.8) { if (!this.locked) { this.reference=null; this.calibration=null } this.pending=null; this.smoother=new Smoother(.65); this.rest=0; this.released=false } return this.result('POSITION','Keep both shoulders and hips and the selected elbow and wrist visible') }
    this.missingSince=null
    const pts=this.smoother.update(raw.map(p=>visible(p,w,h)?p:[0,0,0]))
    const sh=pts[ids.shoulder], el=pts[ids.elbow], wr=pts[ids.wrist], hip=pts[ids.hip], opposite=pts[other.shoulder], otherHip=pts[other.hip]
    const width=distance(sh,opposite), torso=distance(sh,hip), upper=distance(sh,el)
    if (width<h*.08 || torso<h*.08 || upper<h*.04 || width/torso<.3 || distance(el,wr)<torso*.12 || Math.abs(el[0]-sh[0])>torso*.35 || el[1]-sh[1]<=torso*.2 || el[1]-sh[1]>=torso*.85) { this.validLast=false; if (!this.locked) { this.reference=null; this.calibration=null } this.pending=null; return this.result('POSITION','Use a front or slightly oblique view with forearm visible and elbow near your side') }
    const signal=(sh[0]>opposite[0]?1:-1)*(wr[0]-el[0])/torso
    if (!this.reference) {
      if (!this.calibration || Math.abs(signal-this.calibration.signal)>.04 || distance(sh,this.calibration.shoulder)>torso*.04) this.calibration={time,signal,shoulder:[...sh]}
      if (time-this.calibration.time<.5) { this.validLast=false; return this.result('CALIBRATING','Hold a comfortable neutral position briefly') }
      this.reference={signal,sh:[...sh],hip:[...hip],opp:[...opposite],oh:[...otherHip],el:[...el],torso,width}
    }
    const ref=this.reference, drift=Math.max(distance(sh,ref.sh),distance(hip,ref.hip),distance(opposite,ref.opp),distance(otherHip,ref.oh))/ref.torso
    const elbow=distance([el[0]-sh[0],el[1]-sh[1]],[ref.el[0]-ref.sh[0],ref.el[1]-ref.sh[1]])/ref.torso
    if (drift>.2 || elbow>.2 || Math.abs(width/ref.width-1)>.15) { if (!this.locked) { this.reference=null; this.calibration=null } this.pending=null; this.validLast=false; return this.result('POSITION','Keep hips forward and elbow near your side; recalibrate') }
    const crossing=signal-ref.signal, pose=crossing>=.14, release=crossing<.06
    let observed=this.validLast && dt<=.8?dt:0; this.validLast=true
    if (this.locked) {
      this.rest=release && this.released ? this.rest+observed : 0; this.released=release
      if (this.rest>=30 && this.released) { this.locked=false; this.rest=0; this.released=false }
      else return this.result('REST','Relax and release your arm; rest before the next hold',{depth:`${Math.max(0,30-this.rest).toFixed(1)}s`,progress:Math.min(100,this.rest/30*100),points:pts,side:this.arm})
    }
    if (!pose) { this.pending=null; return this.result('READY','Move your forearm outward gently with your elbow at your side',{points:pts,side:this.arm}) }
    if (!this.pending) { this.pending={start:time,elapsed:0,shoulder:[...sh],hip:[...hip],crossing,drift:0,elbow:0,variation:0,torso}; observed=0 }
    const p=this.pending, variation=Math.abs(crossing-p.crossing)
    if (drift>.65) { this.pending=null; this.validLast=false; return this.result('POSITION','Reposition and keep your torso in view') }
    p.drift=Math.max(p.drift,drift); p.elbow=Math.max(p.elbow,elbow); p.variation=Math.max(p.variation,variation); p.elapsed+=observed
    if (p.elapsed>=30) {
      const lost={torso:Math.min(35,Math.max(0,(p.drift-.03)/.17*35)),elbow:Math.min(35,Math.max(0,(p.elbow-.03)/.17*35)),stability:Math.min(30,Math.max(0,(p.variation-.04)/.25*30))}
      const score=Math.max(0,Math.round(100-Object.values(lost).reduce((a,b)=>a+b,0))), category=categoryFor(score), fault=Object.keys(lost).sort((a,b)=>lost[b]-lost[a])[0], main_fault=lost[fault]>=3?fault:null
      const attempt={rep:this.coach.reps.length+1,exercise:'passive-external-rotation',arm:this.arm,start_s:p.start,bottom_s:p.start,time_s:time,view:'front',score,category,valid:score>=60,measured:{hold_s:p.elapsed,torso_drift:p.drift,elbow_drift:p.elbow,wrist_variation:p.variation},points_lost:lost,main_fault,cue:`${category} hold — keep your elbow and torso steady`,live_faults:[]}
      this.coach.attempts.push(attempt); const rep=attempt.valid?attempt:null; if(rep) this.coach.reps.push(rep)
      this.pending=null; this.locked=true; this.rest=0; this.released=false
      return this.result('REST','Hold complete. Release your arm and rest for 30 seconds',{rep,depth:'30.0s',progress:0,points:pts,side:this.arm})
    }
    return this.result('HOLD','Hold gently with your elbow near your side',{depth:`${Math.max(0,30-p.elapsed).toFixed(1)}s`,progress:Math.min(100,p.elapsed/30*100),points:pts,side:this.arm})
  }
}
