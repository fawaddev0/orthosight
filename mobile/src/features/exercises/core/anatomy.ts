import type { Landmark, PoseFrame } from 'expo-mediapipe-pose';

const mirroredIndices = [0, 4, 5, 6, 1, 2, 3, 8, 7, 10, 9, 12, 11, 14, 13, 16, 15, 18, 17, 20, 19, 22, 21, 24, 23, 26, 25, 28, 27, 30, 29, 32, 31];
const swap = (points: Landmark[]) => points.map((_, i) => points[mirroredIndices[i] ?? i] ?? { x: 0, y: 0, z: 0, visibility: 0, presence: 0 });

/** Native 0.3.0 mirrors pixels before inference. Restore labels; keep preview coordinates mirrored. */
export function anatomicalFrame(frame: PoseFrame): PoseFrame {
  if (!frame.additionalData.cameraMirrored) return frame;
  return { ...frame, landmarks: swap(frame.landmarks), worldLandmarks: swap(frame.worldLandmarks),
    ...(frame.poses ? { poses: frame.poses.map(pose => ({ landmarks: swap(pose.landmarks), worldLandmarks: swap(pose.worldLandmarks) })) } : {}) };
}
