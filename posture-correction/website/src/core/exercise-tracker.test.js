import test from 'node:test'
import assert from 'node:assert/strict'
import { ExerciseTracker, categoryFor } from './exercise-tracker.js'
import { countingBodies, summarizeReps } from './session.js'

const W=1000,H=720
function squat(d=0,front=false,scale=1) {
  // Deliberately no face, shoulders, arms, heels or toes.
  const p=Array.from({length:33},()=>[NaN,NaN,0])
  for(const [s,sign] of [[0,-1],[1,1]]) {
    const x=front?500+sign*50:500+s*8, v=front||s===0?.9:.2
    p[23+s]=[front?x:x-50*d,330+140*d,v]
    p[25+s]=[front?x+sign*80*d:x+100*d,490+30*d,v]
    p[27+s]=[x,650,v]
  }
  return p.map(([x,y,v])=>[500+(x-500)*scale,360+(y-360)*scale,v])
}
function pushup(d=0) {
  // Face and heels are unnecessary; legs/toes verify a floor-plank position.
  const p=Array.from({length:33},()=>[NaN,NaN,0])
  const radians=(175-90*d)*Math.PI/180
  p[13]=[400,400,.9]; p[15]=[400,520,.9]
  p[11]=[400+120*Math.sin(radians),400+120*Math.cos(radians),.9]
  p[27]=[900,500,.9]; p[31]=[930,520,.9]
  p[23]=[p[11][0]+.45*(900-p[11][0]),p[11][1]+.45*(500-p[11][1]),.9]
  p[25]=[p[11][0]+.75*(900-p[11][0]),p[11][1]+.75*(500-p[11][1]),.9]
  return p
}
function harness(exercise='squat',make=squat,dt=.05) {
  const tracker=new ExerciseTracker(exercise)
  let time=0,last
  const feed=(p,bodies=null)=> { time+=dt; return last=tracker.update(bodies??[p],W,H,time) }
  const hold=(d,n=12)=> { for(let i=0;i<n;i++) feed(make(d)) }
  const cycle=(depth=1)=> {
    for(let i=1;i<=24;i++) feed(make(depth*i/24))
    hold(depth,4)
    for(let i=23;i>=0;i--) feed(make(depth*i/24))
    hold(0,8)
  }
  return {tracker,feed,hold,cycle,last:()=>last}
}

test('squat tracking only needs lower-body joints at several distances and views',()=> {
  for(const front of [false,true]) for(const scale of [.35,.5,1]) {
    const h=harness('squat',d=>squat(d,front,scale))
    h.hold(0); h.cycle()
    assert.equal(h.tracker.coach.reps.length,1,JSON.stringify(h.last()))
    assert.equal(h.tracker.coach.reps[0].category,'Best')
  }
})
test('floor push-ups count without face or heel landmarks',()=> {
  const h=harness('pushup',pushup); h.hold(0); h.cycle()
  assert.equal(h.tracker.coach.reps.length,1,JSON.stringify(h.last()))
  assert.equal(h.tracker.coach.reps[0].category,'Best')
})
test('counts good squats and ignores shallow bad attempts without consuming a rep number',()=> {
  const h=harness(); h.hold(0)
  h.cycle(1); h.cycle(.55); h.cycle(.4)
  assert.equal(h.tracker.coach.reps.length,2)
  assert.match(h.last().cue, /Not counted/)
  assert.equal(h.last().rep, null)
  assert.deepEqual(h.tracker.coach.reps.map(r=>r.category),['Best','Good'])
  const before = summarizeReps(h.tracker.coach.reps)
  h.cycle(.4)
  assert.deepEqual(summarizeReps(h.tracker.coach.reps), before)
  h.cycle(1)
  assert.deepEqual(h.tracker.coach.reps.map(r=>r.rep),[1,2,3])
  assert.ok(h.tracker.coach.reps.every(r=>!r.cue.includes('No rep')))
})
test('push-up partial reps with meaningful depth count with a lower rating',()=> {
  const h=harness('pushup',pushup); h.hold(0); h.cycle(.65)
  assert.equal(h.tracker.coach.reps.length,1)
  assert.notEqual(h.tracker.coach.reps[0].category,'Best')
})

test('slight elbow bends and arm-only movement do not count as push-ups',()=> {
  for(const depth of [.15,.3,.45]) {
    const h=harness('pushup',pushup); h.hold(0); h.cycle(depth)
    assert.equal(h.tracker.coach.reps.length,0)
  }
  const armOnly=d=> {
    const p=pushup(0)
    p[13]=[400+100*d,400,.9]
    return p
  }
  const h=harness('pushup',armOnly); h.hold(0); h.cycle()
  assert.equal(h.tracker.coach.reps.length,0)
})

test('elevated feet, bent legs and missing feet cannot count a floor push-up',()=> {
  const variants=[
    p=> { for(const i of [27,31]) p[i][1]-=180; return p },
    p=> { p[25]=[650,610,.9]; return p },
    p=> { p[31]=[NaN,NaN,0]; return p },
  ]
  for(const transform of variants) {
    const h=harness('pushup',d=>transform(pushup(d)))
    h.hold(0); h.cycle()
    assert.equal(h.tracker.coach.reps.length,0)
  }
})

test('feet elevated midway through a push-up cancel the unfinished rep',()=> {
  const h=harness('pushup',pushup); h.hold(0)
  for(let i=1;i<=24;i++) h.feed(pushup(i/24))
  const elevated=pushup(1); elevated[31][1]-=180; elevated[27][1]-=180
  h.feed(elevated)
  for(let i=23;i>=0;i--) h.feed(pushup(i/24))
  h.hold(0)
  assert.equal(h.tracker.coach.reps.length,0)
  h.cycle()
  assert.equal(h.tracker.coach.reps.length,1)
})
test('brief confidence dips and missing frames preserve a partial rep without warnings',()=> {
  for(const missing of [true,false]) {
    const h=harness(); h.hold(0)
    for(let i=1;i<=24;i++) h.feed(squat(i/24))
    for(let i=0;i<4;i++) {
      const p=squat(1); p[25][2]=.2
      const result=h.feed(p,missing?[]:null)
      assert.equal(result.phase,'TRACKING')
    }
    for(let i=23;i>=0;i--) h.feed(squat(i/24))
    h.hold(0)
    assert.equal(h.tracker.coach.reps.length,1)
  }
})
test('sustained missing joints and multiple people cancel a partial movement',()=> {
  for(const multiple of [true,false]) {
    const h=harness(); h.hold(0); h.hold(1)
    for(let i=0;i<20;i++) h.feed(null,multiple?[squat(),squat()]:[])
    h.hold(0)
    assert.equal(h.tracker.coach.reps.length,0)
    h.cycle()
    assert.equal(h.tracker.coach.reps.length,1)
  }
})
test('tiny detections, walking, jitter and starting bent do not generate reps',()=> {
  const tiny=harness('squat',d=>squat(d,false,.1)); tiny.hold(0); tiny.cycle()
  assert.equal(tiny.tracker.coach.reps.length,0)
  const walking=harness(); walking.hold(0)
  for(let i=1;i<=60;i++) walking.feed(squat(Math.sin(i/60*Math.PI)).map(([x,y,v])=>[x+i*5,y,v]))
  assert.equal(walking.tracker.coach.reps.length,0)
  const jitter=harness(); jitter.hold(0); jitter.cycle(.08)
  assert.equal(jitter.tracker.coach.reps.length,0)
  const bent=harness(); bent.hold(1); bent.hold(0)
  assert.equal(bent.tracker.coach.reps.length,0)
})
test('ordinary confidence variation and slower inference still count',()=> {
  const h=harness('squat',d=>squat(d).map(([x,y,v])=>[x,y,v>.3?.45:v]),.15)
  h.hold(0); h.cycle()
  assert.equal(h.tracker.coach.reps.length,1)
})
test('classification boundaries are explicit',()=> {
  assert.equal(categoryFor(85),'Best'); assert.equal(categoryFor(84),'Good')
  assert.equal(categoryFor(60),'Good'); assert.equal(categoryFor(59),'Bad')
})
test('both exercises emit only reps meeting the score threshold and recover after rejection',()=> {
  for (const [exercise, make] of [['squat',squat],['pushup',pushup]]) {
    const h=harness(exercise,make)
    const score=h.tracker.score.bind(h.tracker)
    let forcedScore=59
    const emitted=[]
    h.tracker.score=(...args)=> {
      const attempt=score(...args)
      return {...attempt,score:forcedScore,category:categoryFor(forcedScore),valid:forcedScore>=60}
    }
    const update=h.tracker.update.bind(h.tracker)
    h.tracker.update=(...args)=> {
      const result=update(...args)
      if(result.rep) emitted.push(result.rep)
      return result
    }
    h.hold(0); h.cycle()
    assert.equal(emitted.length,0)
    assert.equal(h.tracker.coach.reps.length,0)
    assert.equal(h.tracker.pending,null)
    forcedScore=60; h.cycle()
    forcedScore=59; h.cycle()
    forcedScore=85; h.cycle()
    assert.deepEqual(emitted.map(r=>[r.rep,r.score]),[[1,60],[2,85]])
    assert.deepEqual(h.tracker.coach.reps,emitted)
    assert.equal(summarizeReps(emitted).score,73)
  }
})
test('partial body frames reach the counter even when the full-body guide is not ready',()=> {
  const tracker = new ExerciseTracker('squat')
  let time = 0
  const feed = d => tracker.update(countingBodies([squat(d)], false), W, H, time += .05)
  for (let i=0;i<12;i++) feed(0)
  for (let i=1;i<=24;i++) feed(i/24)
  for (let i=23;i>=0;i--) feed(i/24)
  for (let i=0;i<8;i++) feed(0)
  assert.equal(tracker.coach.reps.length, 1)
  assert.deepEqual(countingBodies([squat()], true), [])
  assert.equal(countingBodies([squat(), squat()], false).length, 2)
})
test('quality summary derives counts and percentages from completed reps',()=> {
  assert.deepEqual(summarizeReps([]), {total:0,good:0,bad:0,goodPercent:0,badPercent:0,score:'—'})
  assert.deepEqual(summarizeReps([{category:'Best',score:90},{category:'Good',score:70},{category:'Bad',score:50}]),
    {total:3,good:2,bad:1,goodPercent:200/3,badPercent:100/3,score:70})
})
