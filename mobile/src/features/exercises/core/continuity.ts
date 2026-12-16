import { type Continuity, type Point, visible } from './tracker';
const dist = (a:Point,b:Point) => Math.hypot(a[0]-b[0],a[1]-b[1]);
export class PersonContinuity {
  private reference: Map<number,Point> | null = null;
  private scale = 0;
  private limit = .75;
  private last: number | null = null;
  private candidate: {since:number; points:Map<number,Point>} | null = null;
  reset() { this.reference=null; this.scale=0; this.last=null; this.candidate=null; }
  update(points:Point[] | undefined,w:number,h:number,now:number,count:number): Continuity {
    if (count > 1) { this.reset(); return 'discontinuity'; }
    if (this.last !== null && now-this.last > 5000) { this.reset(); return 'discontinuity'; }
    const current = new Map<number,Point>(); for (const i of [11,12,23,24]) { const p=points?.[i]; if (visible(p,w,h)) current.set(i,p); }
    const a=current.get(11), b=current.get(12), c=current.get(23), d=current.get(24);
    const torso=a&&c ? dist(a,c) : b&&d ? dist(b,d) : 0, shoulders=a&&b ? dist(a,b) : 0;
    if (!this.reference) { if (current.size<2 || !(torso>1 || shoulders>1)) return 'uncertain'; this.reference=current; this.scale=torso>1?torso:shoulders; this.limit=torso>1?.75:1.5; this.last=now; return 'same'; }
    const reference=this.reference, common=[...current.keys()].filter(i=>reference.has(i));
    if (common.length<2 || !common.some((i,n)=>common.slice(n+1).some(j=>dist(reference.get(i)!,reference.get(j)!)>this.scale*.1))) return 'uncertain';
    const elapsed=this.last===null ? 0 : Math.max(0,now-this.last);
    this.last=now; const moves=common.map(i=>dist(current.get(i)!,reference.get(i)!)).sort((x,y)=>x-y); const movement=moves[Math.floor((moves.length-1)/2)]!; const comparable=this.limit===.75?torso:shoulders; const ratio=comparable?comparable/this.scale:1;
    if (movement>this.scale*this.limit || ratio>1.8 || ratio<1/1.8) { if (!this.candidate || common.filter(i=>this.candidate!.points.has(i)).length < 2 || !common.filter(i=>this.candidate!.points.has(i)).every(i=>dist(current.get(i)!,this.candidate!.points.get(i)!)<this.scale*.5)) this.candidate={since:now,points:current}; else if (now-this.candidate.since>=100) { this.reference=current; this.candidate=null; if(torso>1){this.scale=torso;this.limit=.75;} else if(shoulders>1){this.scale=shoulders;this.limit=1.5;} return 'discontinuity'; } return 'uncertain'; }
    // Preserve the 15 FPS response while adapting to the actual inference cadence.
    const positionMix=1-Math.pow(.85,elapsed*15/1000), scaleMix=1-Math.pow(.95,elapsed*15/1000);
    this.candidate=null; for (const [i,p] of current) { const old=reference.get(i); reference.set(i,old ? [old[0]+positionMix*(p[0]-old[0]),old[1]+positionMix*(p[1]-old[1]),p[2]] : p); } if(torso>1){this.scale=this.limit===.75?this.scale+(torso-this.scale)*scaleMix:torso;this.limit=.75;} return 'same';
  }
}
