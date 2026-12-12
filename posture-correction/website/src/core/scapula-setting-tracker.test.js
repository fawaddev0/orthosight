import test from 'node:test'
import assert from 'node:assert/strict'
import { ScapulaSettingTracker } from './scapula-setting-tracker.js'
import { summarizeReps } from './session.js'
const body=()=>{const p=Array.from({length:33},()=>[0,0,0]); p[11]=[200,400,1];p[23]=[500,410,1];p[13]=[320,400,1];p[15]=[460,400,1];return p}
const step=(t,time,b=[body()])=>t.update(b,800,800,time)
const feed=(t,start,end)=>{for(let i=start;i<=end;i++)step(t,i/10)}
test('self-confirmed start and explicit release govern timed holds',()=>{
 const t=new ScapulaSettingTracker();feed(t,0,120);assert.equal(t.coach.reps.length,0);t.requestStart();feed(t,121,223);assert.equal(t.coach.reps.length,1);assert.equal(t.coach.reps[0].score,null);assert.equal(t.coach.reps[0].verification,'guided-timer');feed(t,224,350);t.requestStart();feed(t,351,460);assert.equal(t.coach.reps.length,1);t.requestRelease();step(t,46.1);t.requestStart();feed(t,462,564);assert.equal(t.coach.reps.length,2)
})
test('early release, invalid pose, gaps, duplicate times and multiple bodies do not fabricate holds',()=>{
 let t=new ScapulaSettingTracker();step(t,0);t.requestStart();feed(t,1,50);t.requestRelease();feed(t,51,180);assert.equal(t.coach.reps.length,0)
 t=new ScapulaSettingTracker();step(t,0);t.requestStart();feed(t,1,50);const before=t.pending.elapsed;step(t,5);assert.equal(t.pending.elapsed,before);step(t,5.1,[]);feed(t,52,100);assert.equal(t.coach.reps.length,0);feed(t,101,105);assert.equal(t.coach.reps.length,1)
 for(const invalid of [[],[body(),body()]]){t=new ScapulaSettingTracker();step(t,0);t.requestStart();feed(t,1,50);for(let i=51;i<=61;i++)step(t,i/10,invalid);feed(t,62,200);assert.equal(t.coach.reps.length,0)}
 t=new ScapulaSettingTracker();const p=body();p[23]=[200,700,1];step(t,0,[p]);t.requestStart();feed(t,1,120);assert.equal(t.coach.reps.length,0)
})
test('unscored holds do not affect rated counts or averages',()=>{
 assert.deepEqual(summarizeReps([{category:'Timed',score:null}]),{total:1,good:0,bad:0,goodPercent:0,badPercent:0,score:'—'})
 assert.deepEqual(summarizeReps([{category:'Timed',score:null},{category:'Good',score:80}]),{total:2,good:1,bad:0,goodPercent:100,badPercent:0,score:80})
})
