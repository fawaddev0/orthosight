import test from 'node:test'
import assert from 'node:assert/strict'
import { createExerciseTracker } from './exercise-tracker.js'
function pose(flex=0,arm='left',shift=0,upper=0) {
  const p=Array.from({length:33},()=>[0,0,0]), o=arm==='left'?0:1, x=400+shift,y=300,u=(180+upper)*Math.PI/180,f=(270+upper-flex)*Math.PI/180
  const ex=x+100*Math.sin(u),ey=y+100*Math.cos(u)
  p[11+o]=[x,y,.99];p[13+o]=[ex,ey,.99];p[15+o]=[ex+100*Math.sin(f),ey+100*Math.cos(f),.99];p[23+o]=[x,500,.99];return p
}
class Driver {
  constructor(arm='left'){this.arm=arm;this.t=0;this.tracker=createExerciseTracker('elbow-extension',{arm})}
  frames(f,n,shift=0,upper=0){for(let i=0;i<n;i++){this.t+=.1;this.state=this.tracker.update([pose(f,this.arm,shift,upper)],1000,720,this.t)}return this}
  missing(n){for(let i=0;i<n;i++){this.t+=.1;this.state=this.tracker.update([],1000,720,this.t)}return this}
  ready(){return this.frames(0,10)} curl(){return this.frames(75,8)} hold(n=25){return this.frames(75,n)}
  lower(){for(const f of [65,55,45,35,25,15,5,0,0,0])this.frames(f,2);return this}
}
test('both anatomical arms count only after hold and complete return',()=>{for(const arm of ['left','right']){const d=new Driver(arm).ready().curl().hold().lower();assert.equal(d.tracker.coach.reps.length,1);assert.equal(d.tracker.coach.reps[0].arm,arm);d.frames(0,30);assert.equal(d.tracker.coach.reps.length,1)}})
test('short separated holds, incomplete return and arm swing do not count',()=>{assert.equal(new Driver().ready().curl().hold(10).frames(25,8).hold(10).lower().tracker.coach.reps.length,0);assert.equal(new Driver().ready().curl().hold().frames(40,5).tracker.coach.reps.length,0);assert.equal(new Driver().ready().frames(0,60,0,35).tracker.coach.reps.length,0)})
test('missing frames pause and sustained loss or another person cancel',()=>{let d=new Driver().ready().curl().hold(10).missing(3).hold(3);assert.ok(d.tracker.pending.hold<2);d.tracker.update([pose(),pose()],1000,720,d.t+.1);assert.equal(d.tracker.pending,null);d=new Driver().ready().curl().hold(15).missing(10).hold(30).lower();assert.equal(d.tracker.coach.reps.length,0)})
test('repeated time cannot add hold, and a late fast return is penalized',()=>{const d=new Driver().ready().curl().hold(15), before=d.tracker.pending.hold;for(let i=0;i<50;i++)d.tracker.update([pose(75)],1000,720,d.t);assert.equal(d.tracker.pending.hold,before);d.hold(40).frames(0,5);assert.equal(d.tracker.coach.attempts[0].main_fault,'tempo')})
test('poor stability is rejected with correction',()=>{const d=new Driver().ready().curl().hold().frames(75,4,55,30).frames(0,8,55,30);assert.equal(d.tracker.coach.reps.length,0);assert.equal(d.tracker.coach.attempts[0].valid,false);assert.match(d.state.cue,/Not counted/)})

test('a bent terminal pose and a dropped upper arm cannot count',()=>{for(const arm of ['left','right']){let d=new Driver(arm).frames(-30,10).frames(25,50).frames(-30,15);assert.equal(d.tracker.coach.reps.length,0);d=new Driver(arm).ready().curl().hold(15).frames(75,10,0,55).hold(30).lower();assert.equal(d.tracker.coach.reps.length,0)}})
