import { landmarkVisible } from './exercise-landmarks.js'
const HOLD_MS = 200
const EXPIRE_MS = 400
const POSE_SMOOTHING_MS = 60

export class SkeletonOverlay {
  constructor(connections, indexes = null) {
    this.connections = connections
    this.indexes = indexes || [...new Set(connections.flatMap(({ start, end }) => [start, end]))]
    this.reset()
  }
  reset() { this.points = Array(33).fill(null); this.acceptedAt = Array(33).fill(null); this.lastTime = null; this.frameId = null; this.width = null; this.height = null; this.consecutive = Array(33).fill(false) }
  observe(body, now, { frameId, width, height, bodyCount, subjectChanged }) {
    if (!Number.isFinite(now) || (this.lastTime !== null && now < this.lastTime) || width <= 0 || height <= 0) { this.reset(); return }
    if ((this.width !== null && (width !== this.width || height !== this.height)) || bodyCount > 1 || subjectChanged) { this.reset(); if (bodyCount > 1 || subjectChanged) return }
    this.width = width; this.height = height; this.lastTime = now
    if (frameId === this.frameId) return
    this.frameId = frameId
    const points = body?.points
    const valid = i => landmarkVisible(points?.[i], width, height)
    const drawable = bodyCount === 1 && Array.isArray(points) && [11, 12, 23, 24].some(valid) && this.connections.some(({ start, end }) => valid(start) && valid(end))
    for (const i of this.indexes) {
      if (!drawable || !valid(i)) { this.consecutive[i] = false; continue }
      const p = points[i], previous = this.points[i], age = now - this.acceptedAt[i]
      const alpha = this.consecutive[i] && previous && age < EXPIRE_MS ? 1 - Math.exp(-age / POSE_SMOOTHING_MS) : 1
      this.points[i] = previous && alpha < 1 ? [previous[0] + alpha * (p[0] - previous[0]), previous[1] + alpha * (p[1] - previous[1]), p[2]] : p.slice(0, 3)
      this.acceptedAt[i] = now; this.consecutive[i] = true
    }
  }
  snapshot(now) {
    if (!Number.isFinite(now) || (this.lastTime !== null && now < this.lastTime)) { this.reset(); return { points: null, opacity: 0, state: 'empty', alphas: [] } }
    this.lastTime = now
    const points = Array(33).fill(null), alphas = Array(33).fill(0)
    for (const i of this.indexes) {
      if (this.acceptedAt[i] === null) continue
      const age = now - this.acceptedAt[i]
      if (age >= EXPIRE_MS) { this.points[i] = null; this.acceptedAt[i] = null; this.consecutive[i] = false; continue }
      points[i] = this.points[i]
      alphas[i] = age <= HOLD_MS ? 1 : (EXPIRE_MS - age) / (EXPIRE_MS - HOLD_MS)
    }
    const active = this.indexes.filter(i => points[i])
    if (!active.length) return { points: null, opacity: 0, state: 'empty', alphas }
    const newest = Math.max(...active.map(i => this.acceptedAt[i]))
    const age = now - newest
    const state = age === 0 ? 'visible' : age <= HOLD_MS ? 'held' : 'fading'
    const opacity = Math.max(...active.map(i => alphas[i]))
    return { points, opacity, state, alphas }
  }
}
