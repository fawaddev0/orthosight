/** Deterministic crossover tracking. Coordinates are unmirrored image pixels. */
export type Arm = 'left' | 'right';
export type Point = [number, number, number];
export type Phase = 'POSITION' | 'READY' | 'HOLD' | 'REST';
export type Continuity = 'same' | 'uncertain' | 'discontinuity';
export interface Hold { arm: Arm; time: number; duration: number; score: number }
export interface TrackingResult { phase: Phase; cue: string; progress: number; remaining: number | null; paused: boolean; reason: string | null; completed: Hold | null; points: Point[] | null }
const sides = {left:{shoulder:11, elbow:13, wrist:15, hip:23}, right:{shoulder:12, elbow:14, wrist:16, hip:24}} as const;
const distance = (a: Point, b: Point) => Math.hypot(a[0]-b[0], a[1]-b[1]);
export const visible = (p: Point | undefined, w: number, h: number): p is Point => !!p && p.every(Number.isFinite) && p[2] >= .4 && p[0] >= 0 && p[0] <= w && p[1] >= 0 && p[1] <= h;
type Pending = {elapsed:number; shoulder:Point; hip:Point; crossing:number; drift:number; variation:number; torso:number};
export class CrossoverTracker {
  readonly arm: Arm;
  holds: Hold[] = [];
  private lastTime: number | null = null;
  private validLast = false;
  private missingSince: number | null = null;
  private releaseSince: number | null = null;
  private pending: Pending | null = null;
  private locked = false;
  private rest = 0;
  private framingIssue = false;
  private driftReference: {shoulder:Point; hip:Point; torso:number} | null = null;
  private smoothed: Point[] | null = null;
  constructor(arm: Arm = 'left') { this.arm = arm; }
  reset() { this.holds = []; this.locked = false; this.rest = 0; this.resetTracking(); }
  private resetTracking() { this.pending = null; this.lastTime = null; this.validLast = false; this.missingSince = null; this.releaseSince = null; this.driftReference = null; this.framingIssue = false; if (!this.locked) this.rest = 0; this.smoothed = null; }
  private result(phase: Phase, cue: string, elapsed: number | null = null, reason: string | null = null, points: Point[] | null = null, completed: Hold | null = null): TrackingResult { return {phase,cue,progress:elapsed === null ? 0 : Math.min(100,elapsed * 10),remaining:elapsed === null ? null : Math.ceil(Math.max(0,10-elapsed)*10)/10,paused:reason !== null,reason,points,completed}; }
  private pause(time: number, reason: string, cue: string, unknown = false): TrackingResult {
    this.validLast = false; this.missingSince ??= time; if (unknown) this.releaseSince = null;
    if (time - this.missingSince > 5) this.pending = null;
    return this.result(this.locked ? 'REST' : this.pending ? 'HOLD' : 'POSITION', cue, this.locked ? this.rest : this.pending?.elapsed ?? null, reason);
  }
  update(bodies: Point[][], w: number, h: number, time: number, continuity: Continuity = 'same'): TrackingResult {
    if (!Number.isFinite(time)) { this.resetTracking(); return this.result('POSITION','Waiting for a valid camera frame',null,'camera-gap'); }
    if (this.lastTime !== null && time <= this.lastTime) return this.pause(time,'camera-gap','Waiting for the next camera frame',true);
    const dt = this.lastTime === null ? 0 : time-this.lastTime; this.lastTime = time;
    if (dt > .8) { if (dt > 5) this.pending = null; this.validLast = false; this.releaseSince = null; this.smoothed = null; }
    if (bodies.length > 1 || continuity === 'discontinuity') { this.resetTracking(); this.lastTime = time; return this.pause(time,'person-discontinuity',bodies.length > 1 ? 'Multiple people detected. Please exercise alone.' : 'Tracking changed. Set up again.',true); }
    if (continuity === 'uncertain') return this.pause(time,'tracking-uncertain','Keep your shoulders and hips visible',true);
    const ids = sides[this.arm], other = sides[this.arm === 'left' ? 'right' : 'left'], raw = bodies[0];
    if (!raw || ![11,12,23,24,ids.elbow,ids.wrist].every(i => visible(raw[i],w,h))) return this.pause(time,'missing-joints','Show both shoulders, hips, and your selected elbow and wrist');
    const pts: Point[] = Array.from({length:33},(_,i) => visible(raw[i],w,h) ? [...raw[i]!] as Point : [0,0,0]);
    if (this.smoothed) this.smoothed = pts.map((p,i) => { const old = this.smoothed![i]!; return [.65*p[0]+.35*old[0],.65*p[1]+.35*old[1],p[2]]; }); else this.smoothed = pts;
    const smooth = this.smoothed, sh = smooth[ids.shoulder]!, el = smooth[ids.elbow]!, hip = smooth[ids.hip]!, opposite = smooth[other.shoulder]!;
    const width = distance(sh,opposite), torso = distance(sh,hip), upper = distance(sh,el), short = Math.min(w,h);
    const bad = width < Math.max(12,.02*short) || torso < Math.max(24,.04*short) || upper < Math.max(8,.015*short);
    this.framingIssue = bad || width/torso < (this.framingIssue ? .33 : .3);
    if (this.framingIssue) return this.pause(time,'framing','Face the camera and move slightly closer');
    const crossing = ((el[0]-sh[0])*(opposite[0]-sh[0])+(el[1]-sh[1])*(opposite[1]-sh[1]))/(width*width), offset = Math.abs(el[1]-sh[1])/torso;
    const entry = crossing >= .35 && offset < .50, holding = crossing >= .30 && offset <= .55, released = crossing < .18 || offset > .55;
    const reference = this.driftReference || this.pending;
    if (reference) { const drift = Math.max(distance(sh,reference.shoulder),distance(hip,reference.hip))/reference.torso; if (drift > (this.driftReference ? .585 : .65)) { this.driftReference ??= {shoulder:reference.shoulder,hip:reference.hip,torso:reference.torso}; return this.pause(time,'torso-drift','Keep your torso steady'); } this.driftReference = null; }
    if (this.locked) {
      if (!released) { if (entry) { this.releaseSince ??= time; if (time-this.releaseSince >= .3) this.rest = 0; } else this.releaseSince = null; return this.pause(time,'rest-not-released','Relax and release your arm before the next hold'); }
      this.releaseSince = null; this.rest += this.validLast && dt <= .8 ? dt : 0; this.validLast = true; this.missingSince = null;
      if (this.rest >= 10) { this.locked = false; this.rest = 0; this.validLast = false; } else return this.result('REST','Relax and release your arm; rest before the next hold',this.rest,null,smooth);
    }
    if (!this.pending) { this.validLast = true; this.missingSince = null; this.releaseSince = null; if (!entry) return this.result('READY','Bring your selected upper arm across your chest',null,null,smooth); this.pending = {elapsed:0,shoulder:[...sh],hip:[...hip],crossing,drift:0,variation:0,torso}; this.validLast = false; }
    if (!holding) { if (released) { this.releaseSince ??= time; if (time-this.releaseSince >= .3) { this.pending = null; this.validLast = false; this.missingSince = null; this.releaseSince = null; return this.result('READY','Bring your selected upper arm across your chest',null,null,smooth); } } else this.releaseSince = null; return this.pause(time,released ? 'release-pending' : 'position-uncertain','Hold your upper arm across your chest'); }
    this.releaseSince = null; const p = this.pending;
    p.drift = Math.max(p.drift,Math.max(distance(sh,p.shoulder),distance(hip,p.hip))/p.torso); p.variation = Math.max(p.variation,Math.abs(crossing-p.crossing)); p.elapsed += this.validLast && dt <= .8 ? dt : 0; this.validLast = true; this.missingSince = null;
    if (p.elapsed >= 10) { const score = Math.max(0,Math.round(100-Math.min(45,Math.max(0,(p.drift-.06)/.35*45))-Math.min(35,Math.max(0,(p.variation-.05)/.35*35)))); const completed = {arm:this.arm,time,duration:p.elapsed,score}; this.holds.push(completed); this.pending = null; this.locked = true; this.rest = 0; this.validLast = false; return this.result('REST','Hold complete. Release your arm and rest for 10 seconds',0,null,smooth,completed); }
    return this.result('HOLD','Hold your upper arm across your chest steadily',p.elapsed,null,smooth);
  }
}
