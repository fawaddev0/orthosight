import { describe, expect, it } from 'vitest'
import { SkeletonOverlay } from './skeleton-overlay.js'
import { drawBody } from './body-tracking.js'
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
  it('tracks mixed-age landmarks without renewing stale points', () => {
    const overlay = new SkeletonOverlay([{ start: 11, end: 12 }, { start: 12, end: 13 }])
    overlay.observe({ points: pose(10) }, 100, meta(1))
    expect(overlay.snapshot(100)).toMatchObject({ state: 'visible', opacity: 1 })
    const partial = pose(20); partial[13][2] = 0
    overlay.observe({ points: partial }, 250, meta(2))
    const fresh = overlay.snapshot(250)
    expect(fresh).toMatchObject({ state: 'visible', opacity: 1 })
    expect(fresh.alphas[13]).toBe(1)
    const mixed = overlay.snapshot(400)
    expect(mixed).toMatchObject({ state: 'held', opacity: 1 })
    expect(mixed.alphas[13]).toBe(.5)
    expect(overlay.snapshot(550)).toMatchObject({ state: 'fading', opacity: .5 })
  })
  it('draws midpoint fade with absolute per-landmark alpha', () => {
    const overlay = new SkeletonOverlay(connections, [11, 12])
    overlay.observe({ points: pose(10) }, 100, meta(1))
    const snapshot = overlay.snapshot(400), drawn = [], stack = []
    const ctx = { globalAlpha: 1, save() { stack.push(this.globalAlpha) }, restore() { this.globalAlpha = stack.pop() }, setLineDash() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, stroke() { drawn.push(this.globalAlpha) }, fill() { drawn.push(this.globalAlpha) } }
    drawBody(ctx, { guide: { x: 0, y: 0, width: 200, height: 100 }, indexes: [11, 12] }, connections, 200, 100, snapshot)
    expect(snapshot.opacity).toBe(.5)
    expect(drawn).toEqual([.5, .5, .5])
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
