import { PersonContinuity } from '../../src/features/exercises/core/continuity';
import type { Point } from '../../src/features/exercises/core/tracker';
function pose(dx=0):Point[] { const p:Point[]=Array.from({length:33},()=>[0,0,0]); p[11]=[300+dx,200,1];p[12]=[500+dx,200,1];p[23]=[310+dx,500,1];p[24]=[490+dx,500,1];return p; }
test('pauses while subject changes and rejects multiple people',()=>{const tracker=new PersonContinuity(); expect(tracker.update(pose(),1000,800,0,1)).toBe('same'); expect(tracker.update(pose(300),1000,800,100,1)).toBe('uncertain'); expect(tracker.update(pose(300),1000,800,250,1)).toBe('discontinuity'); expect(tracker.update(pose(),1000,800,300,2)).toBe('discontinuity'); expect(tracker.update(undefined,1000,800,400,0)).toBe('uncertain');});

test.each([8, 15, 30])('keeps the same person during gradual movement at %i FPS', fps => {
  const tracker = new PersonContinuity();
  for (let frame = 0; frame <= fps * 4; frame++) {
    const time = frame * 1000 / fps;
    expect(tracker.update(pose(time * .3), 3000, 800, time, 1)).toBe('same');
  }
});
