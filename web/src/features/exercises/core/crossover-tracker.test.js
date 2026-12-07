import { test } from 'vitest'
import assert from 'node:assert/strict'
import { CrossoverTracker } from './crossover-tracker.js'
const createExerciseTracker = (_exercise, options) => new CrossoverTracker(options)
function body(arm='left', cross=true) {
  const p=Array.from({length:33},()=>[0,0,0]); p[11]=[300,200,1]; p[12]=[500,200,1]; p[23]=[310,500,1]; p[24]=[490,500,1]
  const i=arm==='left'?13:14, sh=p[arm==='left'?11:12], d=arm==='left'?1:-1
  p[i]=[sh[0]+d*(cross?100:0),cross?210:350,1]; p[i+2]=[p[i][0]+d*60,p[i][1]+30,1]; return p
}
function feed(t,a,b,cross=true,arm='left') { for(let i=a;i<b;i++) t.update([body(arm,cross)],800,800,i/10) }
test('both arms require observed hold, release, and full rest',()=>{
 for(const arm of ['left','right']) { const t=createExerciseTracker('crossover-arm-stretch',{arm}); feed(t,0,305,true,arm); assert.equal(t.coach.reps.length,1); feed(t,305,705,true,arm); feed(t,705,715,false,arm); feed(t,715,1030,true,arm); assert.equal(t.coach.reps.length,1); feed(t,1030,1340,false,arm); feed(t,1340,1650,true,arm); assert.equal(t.coach.reps.length,2) }
})
test('wrong pose, long loss and multiple people do not complete a hold',()=>{
 for(const missing of [[],[body(),body()]]) {const t=createExerciseTracker('crossover-arm-stretch'); feed(t,0,400,false); feed(t,400,600); for(let i=600;i<620;i++)t.update(missing,800,800,i/10); feed(t,620,750); assert.equal(t.coach.reps.length,0); feed(t,750,930); assert.equal(t.coach.reps.length,1)}
})
test('short missing interval does not count as observed time',()=>{const t=createExerciseTracker('crossover-arm-stretch'); feed(t,0,200); for(let i=200;i<205;i++)t.update([],800,800,i/10); feed(t,205,300); assert.equal(t.coach.reps.length,0); feed(t,300,315); assert.equal(t.coach.reps.length,1)})
