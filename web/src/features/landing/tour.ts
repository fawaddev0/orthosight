import { regions } from './regions'

export type Framing = { width: number; height: number }
export const waist = 588
export const firstArea = 2
export const lastStop = firstArea + regions.length - 1
const mix = (a: number, b: number, t: number) => a + (b - a) * t
export function ramp(a: number, b: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// The graph and camera use the same target, expressed in viewport fractions.
export function targetFor(index: number, compact: boolean) {
  const right = index % 2 === 0
  const inset = compact ? .23 : .265
  const node = compact ? .43 : .364
  return {
    x: right ? 1 - inset : inset,
    y: .54,
    nodeX: right ? node : 1 - node,
    right,
  }
}

// The hero, assembly and first close-up are separate scroll stops. The
// entrance runs only between the hero and overview, in either direction.
export function tourFrame(position: number, { width, height }: Framing) {
  const compact = width / height < .95
  const step = Math.max(0, Math.min(regions.length - 1, position - firstArea))
  const index = Math.round(step)
  const start = Math.floor(step)
  const end = Math.ceil(step)
  const from = regions[start]
  const to = regions[end]
  const a = targetFor(start, compact), b = targetFor(end, compact)
  const pan = ramp(.15, .85, step % 1)
  const arc = Math.sin(pan * Math.PI)
  const approach = ramp(1.18, 1.89, position)
  const orbit = Math.sin(approach * Math.PI)
  const stacked = width <= 700 || width / height <= .8
  const scale = Math.min(height * (stacked ? .61 : .93) / (waist - 16), width / 439)
  const span = compact ? Math.min(width * .88, height * .71) : Math.min(width * .54, height * .93)
  const pullBack = start === 2 ? .50 : .16
  const closeUp = span / mix(from.span, to.span, pan) * (1 - pullBack * arc)
  const surface = ramp(.72, .96, position)
  const labels = ramp(.34, .135, Math.abs(position - firstArea - index))
  return {
    index, surface, approach,
    gather: ramp(.92, .30, position),
    particles: ramp(.25, .53, position) * (1 - surface),
    hero: ramp(.30, .015, position),
    heading: ramp(.22, .48, position) * ramp(1.36, 1.1, position),
    labels,
    zoom: mix(scale, closeUp, approach),
    pivotX: mix(502, mix(from.focus[0], to.focus[0], pan) - (start === 2 ? 42 * arc : 0), approach),
    pivotY: mix(waist, mix(from.focus[1], to.focus[1], pan), approach),
    aimX: width * mix(.5, mix(a.x, b.x, pan), approach),
    aimY: height * mix(1, mix(a.y, b.y, pan), approach),
    yaw: mix(from.yaw, to.yaw, pan) * approach + .34 * orbit + .14 * arc,
    pitch: mix(from.pitch, to.pitch, pan) * approach + .12 * arc,
    roll: mix(from.roll, to.roll, pan) * approach - .10 * orbit,
  }
}

export type TourFrame = ReturnType<typeof tourFrame>
