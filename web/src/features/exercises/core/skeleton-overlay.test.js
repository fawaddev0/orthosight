import { describe, expect, it } from 'vitest'
import { SkeletonOverlay } from './skeleton-overlay.js'
const connections = [{ start: 11, end: 12 }]
const pose = x => Array.from({ length: 33 }, (_, i) => [x + i, 20, 1])
const meta = (frameId, extra = {}) => ({ frameId, width: 200, height: 100, bodyCount: 1, subjectChanged: false, ...extra })
describe('SkeletonOverlay', () => {
  it('holds, fades and expires without renewing a repeated frame', () => {
    const overlay = new SkeletonOverlay(connections), points = pose(10)
    overlay.observe({ points }, 100, meta(1)); points[11][0] = 199
    overlay.observe({ points }, 250, meta(1))
    expect(overlay.snapshot(300)).toMatchObject({ state: 'held', opacity: 1 })
    expect(overlay.snapshot(300).points[11][0]).toBe(21)
    expect(overlay.snapshot(400)).toMatchObject({ state: 'fading', opacity: .5 })
    expect(overlay.snapshot(500)).toMatchObject({ state: 'empty', points: null })
  })
  it('reanchors after missing results and resets on discontinuity', () => {
    const overlay = new SkeletonOverlay(connections)
    overlay.observe({ points: pose(10) }, 100, meta(1))
    overlay.observe({ points: null }, 120, meta(2, { bodyCount: 0 }))
    overlay.observe({ points: pose(50) }, 140, meta(3))
    expect(overlay.snapshot(140).points[11][0]).toBe(61)
    overlay.observe({ points: pose(50) }, 150, meta(4, { bodyCount: 2 }))
    expect(overlay.snapshot(150).points).toBeNull()
  })
  it('smooths consecutive observations and rejects disconnected poses', () => {
    const overlay = new SkeletonOverlay(connections)
    overlay.observe({ points: pose(10) }, 0, meta(1))
    overlay.observe({ points: pose(30) }, 60, meta(2))
    expect(overlay.snapshot(60).points[11][0]).toBeCloseTo(21 + 20 * (1 - Math.exp(-1)))
    const weak = pose(10).map((p, i) => [p[0], p[1], [11, 13, 14, 15].includes(i) ? 1 : 0])
    overlay.observe({ points: weak }, 70, meta(3))
    expect(overlay.snapshot(70).state).toBe('held')
  })
})
