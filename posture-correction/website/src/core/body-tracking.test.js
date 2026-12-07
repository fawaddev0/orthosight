import test from 'node:test'
import assert from 'node:assert/strict'
import { BodyTracker, guideFor } from './body-tracking.js'

const W=1000,H=800
function body() {
  const p=Array.from({length:33},()=>[500,400,.9])
  p[0]=[500,130,.9]; p[7]=[480,140,.9]; p[8]=[520,140,.9]
  for(const [i,x,y] of [[11,450,250],[12,550,250],[15,430,400],[16,570,400],[23,460,430],[24,540,430],[25,460,560],[26,540,560],[27,460,680],[28,540,680],[29,450,700],[30,550,700],[31,450,710],[32,550,710]]) p[i]=[x,y,.9]
  return p
}
test('tracking requires head, hands and both feet and pauses for multiple people',()=>{
  const t=new BodyTracker(), p=body()
  assert.equal(t.update([p],W,H,100,'squat').ready,true)
  p[30][2]=0; p[32][2]=0
  assert.equal(t.update([p],W,H,500,'squat').ready,false)
  assert.equal(t.update([body(),body()],W,H,600,'squat').ready,false)
})
test('truncation is not considered full body and guides suit each exercise',()=>{
  const t=new BodyTracker(), p=body(); p[0][1]=2
  assert.equal(t.update([p],W,H,100,'squat').ready,false)
  assert.ok(guideFor('pushup',W,H).width>guideFor('squat',W,H).width)
})
test('pendulum guide accepts a visible selected arm and hips without demanding the support hand or face',()=>{
  const p=Array.from({length:33},()=>[0,0,0])
  for(const [i,x,y] of [[11,450,250],[13,450,350],[15,450,450],[23,600,270]]) p[i]=[x,y,.9]
  const t=new BodyTracker()
  assert.equal(t.update([p],W,H,100,'pendulum',{arm:'left',mode:'forward-backward'}).ready,true)
  assert.equal(t.update([p],W,H,200,'pendulum',{arm:'right',mode:'forward-backward'}).ready,false)
  assert.equal(t.update([p],W,H,300,'pendulum',{arm:'left',mode:'side-to-side'}).ready,false)
})
