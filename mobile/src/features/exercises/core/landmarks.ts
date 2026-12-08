import type { Landmark } from 'expo-mediapipe-pose';

/** A visible point must also be present when the detector provides that score. */
export function landmarkConfidence(point: Pick<Landmark, 'visibility' | 'presence'>): number {
  return Math.min(point.visibility ?? 0, point.presence ?? 1);
}
