import type { TrackingResult } from './tracker';
/** Mirrors the web cue hysteresis: confirmation, visibility, and recovery. */
export class CoachFeedback {
  private display = {key:'initial',text:'Start a session to begin',kind:'instruction'};
  private shownAt = 0;
  private issue: {key:string; text:string; since:number; confirmed:boolean} | null = null;
  private clearSince: number | null = null;
  private lastObservation: number | null = null;
  update(result:TrackingResult, now:number): string {
    if (result.completed) { this.issue=null; this.clearSince=null; this.display={key:'rest-transition',text:result.cue,kind:'transition'}; this.shownAt=now; return this.display.text; }
    if (result.reason==='person-discontinuity') { this.issue=null; this.clearSince=null; if(this.display.key!=='operational'){this.display={key:'operational',text:result.cue,kind:'operational'};this.shownAt=now;} return this.display.text; }
    const unknown=result.reason==='camera-gap' || result.reason==='tracking-uncertain';
    if (unknown || (this.lastObservation!==null && now-this.lastObservation>800)) { if(this.issue && !this.issue.confirmed)this.issue=null; this.clearSince=null; }
    this.lastObservation=now;
    const key=unknown ? null : result.reason;
    if(key){this.clearSince=null;if(!this.issue || this.issue.key!==key)this.issue={key,text:result.cue,since:now,confirmed:false};else {this.issue.text=result.cue;if(now-this.issue.since>=2000)this.issue.confirmed=true;}}
    else if(!unknown && this.issue){if(!this.issue.confirmed)this.issue=null;else {this.clearSince ??= now;if(now-this.clearSince>=750){this.issue=null;this.clearSince=null;}}}
    let next={key:`phase:${result.phase}`,text:result.cue,kind:'instruction'};
    if(this.issue?.confirmed && key===this.issue.key)next={key:`issue:${key}`,text:this.issue.text,kind:'correction'};
    else if(this.issue?.confirmed && this.display.kind==='correction')next=this.display;
    else if(key || unknown)next=this.display;
    if(next.key!==this.display.key && (this.display.kind==='operational' || now-this.shownAt>=3000)){this.display=next;this.shownAt=now;} return this.display.text;
  }
}
