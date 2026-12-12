import { SIDES } from './geometry.js'

export function crossoverLandmarks(arm = 'left') {
  if (!SIDES[arm]) throw new Error('Unsupported arm')
  const { shoulder, elbow, wrist } = SIDES[arm]
  return {
    indexes: [11, 12, 23, 24, elbow, wrist],
    anchors: [11, 12, 23, 24],
    connections: [[11, 12], [11, 23], [12, 24], [23, 24], [shoulder, elbow], [elbow, wrist]].map(([start, end]) => ({ start, end })),
  }
}

export const landmarkVisible = (point, width, height) => Array.isArray(point) && point.length >= 3 &&
  point.slice(0, 3).every(Number.isFinite) && point[2] >= .4 &&
  point[0] >= 0 && point[0] <= width && point[1] >= 0 && point[1] <= height
