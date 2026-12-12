import { anatomicalFrame } from '../../src/features/exercises/core/anatomy';
import type { PoseFrame } from 'expo-mediapipe-pose';

const metadata: PoseFrame['additionalData'] = {
  width: 688, height: 1440, cameraFacing: 'front', cameraLens: 'wide', cameraMirrored: true,
  cameraZoomFactor: 1, receivedAtMs: 1000, frameNumber: 1, inferenceDurationMs: 78,
  luminance: .5, poseCount: 1, poseModelDelegate: 'CPU', poseModelSource: 'local',
  poseModelVariant: 'lite', thermalState: 'fair',
};

test('restores anatomical left/right labels after native front-camera mirroring without moving points', () => {
  const landmarks = Array.from({ length: 33 }, (_, i) => ({ x: i / 33, y: .5, z: 0, visibility: 1 }));
  const frame: PoseFrame = { landmarks, worldLandmarks: landmarks, poses: [{ landmarks, worldLandmarks: landmarks }], additionalData: metadata };
  const corrected = anatomicalFrame(frame);
  for (const [left, right] of [[11, 12], [13, 14], [15, 16], [23, 24]]) {
    expect(corrected.landmarks[left!]).toBe(landmarks[right!]);
    expect(corrected.landmarks[right!]).toBe(landmarks[left!]);
    expect(corrected.poses?.[0]?.landmarks[left!]).toBe(landmarks[right!]);
  }
  expect(frame.landmarks[11]).toBe(landmarks[11]);
});

test('leaves rear-camera anatomy and empty detections unchanged', () => {
  const frame: PoseFrame = { landmarks: [], worldLandmarks: [], additionalData: { ...metadata, cameraMirrored: false } };
  expect(anatomicalFrame(frame)).toBe(frame);
  expect(anatomicalFrame({ ...frame, additionalData: { ...frame.additionalData, cameraMirrored: true } }).landmarks).toEqual([]);
});
