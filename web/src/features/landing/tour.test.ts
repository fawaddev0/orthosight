import { describe, expect, test } from 'vitest'
import { regions } from './regions'
import { firstArea, lastStop, targetFor, tourFrame, waist } from './tour'

const desktop = { width: 1440, height: 900 }
const phone = { width: 390, height: 844 }

describe('landing camera tour', () => {
  test('starts with the tagline, assembles on scroll and introduces the areas before the close-ups', () => {
    expect(tourFrame(0, desktop)).toMatchObject({ hero: 1, particles: 0, surface: 0, heading: 0, labels: 0 })
    const assembling = tourFrame(.55, desktop)
    expect(assembling.particles).toBeGreaterThan(0)
    expect(assembling).toMatchObject({ hero: 0, heading: 1, labels: 0 })
    expect(tourFrame(1, desktop)).toMatchObject({ hero: 0, heading: 1, surface: 1, approach: 0, labels: 0 })
    for (let i = 100; i <= lastStop * 100; i++) {
      const frame = tourFrame(i / 100, desktop)
      expect(frame).toMatchObject({ gather: 0, particles: 0, surface: 1 })
      expect(frame.heading * frame.labels).toBe(0)
    }
  })

  test.each([desktop, phone])('anchors the waist and alternates headings with the graph on a $width px viewport', layout => {
    const overview = tourFrame(1, layout)
    expect(overview.pivotY).toBe(waist)
    expect(overview.aimY).toBe(layout.height)
    expect(overview.zoom * (waist - 16)).toBeGreaterThan(layout.height * .57)
    expect(tourFrame(firstArea, layout).zoom).toBeGreaterThan(overview.zoom)
    const areas = ['Shoulder', 'Elbow', 'Wrist', 'Neck', 'Upper back']
    areas.forEach((area, i) => {
      const frame = tourFrame(i + firstArea, layout)
      const target = targetFor(frame.index, layout.width / layout.height < .95)
      expect(regions[frame.index].name).toBe(area)
      expect(regions[i].conditions).toHaveLength(5)
      expect(frame).toMatchObject({ heading: 0, labels: 1 })
      expect(frame.aimX > layout.width / 2).toBe(i % 2 === 0)
      expect(target.nodeX < .5).toBe(i % 2 === 0)
      expect([frame.pivotX, frame.pivotY]).toEqual(regions[i].focus)
    })
  })

  test('the camera stays continuous when the condition labels switch sides', () => {
    for (let step = firstArea + .5; step < lastStop; step++) {
      const before = tourFrame(step - .0000001, desktop)
      const after = tourFrame(step + .0000001, desktop)
      expect(before.index).not.toBe(after.index)
      expect(before.labels).toBe(0)
      for (const key of ['aimX', 'aimY', 'pivotX', 'pivotY', 'zoom', 'yaw', 'pitch', 'roll'] as const) {
        expect(before[key]).toBeCloseTo(after[key], 2)
      }
    }
  })
})
