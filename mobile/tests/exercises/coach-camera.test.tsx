import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { type Asset, useAssets } from 'expo-asset';
import { type PoseFrame } from 'expo-mediapipe-pose';
import { CoachCamera } from '../../src/features/exercises/CoachCamera';

jest.mock('expo-asset', () => ({ useAssets: jest.fn() }));
jest.mock('../../assets/models/pose_landmarker_lite.task', () => 1);
jest.mock('expo-mediapipe-pose', () => ({
  PoseCameraView: (props: React.ComponentProps<typeof import('react-native').View>) => {
    const { View } = jest.requireActual<typeof import('react-native')>('react-native');
    return <View {...props} testID="pose-camera" />;
  },
}));
jest.mock('react-native-svg', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    __esModule: true,
    default: View,
    Line: (props: React.ComponentProps<typeof View>) => <View {...props} testID="skeleton-line" />,
    Circle: (props: React.ComponentProps<typeof View>) => <View {...props} testID="skeleton-joint" />,
  };
});

const onFrame = jest.fn((frame: PoseFrame) => Boolean(frame));
const onInferenceError = jest.fn();
const camera = <CoachCamera facing="front" arm="left" onFrame={onFrame} onInferenceError={onInferenceError} />;

beforeEach(() => {
  jest.clearAllMocks();
});

test('keeps the camera off until the Lite model is available locally', async () => {
  jest.mocked(useAssets).mockReturnValue([undefined, undefined]);
  await render(camera);
  expect(screen.queryByTestId('pose-camera')).toBeNull();
  expect(onInferenceError).not.toHaveBeenCalled();
});

test('starts single-person Lite detection with the local model file', async () => {
  const model = { localUri: 'file:///cache/pose_landmarker_lite.task' } as Asset;
  jest.mocked(useAssets).mockReturnValue([[model], undefined]);
  await render(camera);
  expect(screen.getByTestId('pose-camera').props).toMatchObject({
    maxPoses: 1,
    poseModelVariant: 'lite',
    poseModelAssetPath: model.localUri,
  });
});

test('reports model loading failures without starting the camera', async () => {
  jest.mocked(useAssets).mockReturnValue([undefined, new Error('Asset unavailable')]);
  await render(camera);
  expect(screen.queryByTestId('pose-camera')).toBeNull();
  expect(onInferenceError).toHaveBeenCalledTimes(1);
});

test('rejects an asset without a local path instead of falling back to Full', async () => {
  const model = { localUri: null } as Asset;
  jest.mocked(useAssets).mockReturnValue([[model], undefined]);
  await render(camera);
  expect(screen.queryByTestId('pose-camera')).toBeNull();
  expect(onInferenceError).toHaveBeenCalledTimes(1);
});

function poseFrame(): PoseFrame {
  const landmarks = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0, presence: 0 }));
  for (const [index, x, y] of [[11, .3, .2], [12, .6, .2], [23, .3, .6], [24, .6, .6], [13, .5, .25], [15, .6, .3], [14, .4, .2], [16, .2, .2]]) {
    landmarks[index!] = { x: x!, y: y!, z: 0, visibility: .9, presence: .9 };
  }
  return {
    landmarks, worldLandmarks: [],
    additionalData: {
      width: 1000, height: 800, cameraFacing: 'front', cameraLens: 'wide', cameraMirrored: true,
      cameraZoomFactor: 1, receivedAtMs: Date.now(), frameNumber: 1, inferenceDurationMs: 75,
      luminance: .5, poseCount: 1, poseModelDelegate: 'CPU', poseModelSource: 'local',
      poseModelVariant: 'lite', thermalState: 'fair',
    },
  };
}

async function renderLoadedCamera() {
  const model = { localUri: 'file:///cache/pose_landmarker_lite.task' } as Asset;
  jest.mocked(useAssets).mockReturnValue([[model], undefined]);
  const view = await render(camera);
  const root = view.root;
  if (!root) throw new Error('Camera stage did not mount');
  await fireEvent(root, 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 1000, height: 800 } },
  });
}

test('does not connect fresh joints to a wrist missing from the current frame', async () => {
  await renderLoadedCamera();
  await fireEvent(screen.getByTestId('pose-camera'), 'landmark', poseFrame());
  expect(screen.queryAllByTestId('skeleton-line')).toHaveLength(6);

  const next = poseFrame();
  next.landmarks.forEach(point => { point.x += .1; });
  next.landmarks[16]!.visibility = 0;
  await fireEvent(screen.getByTestId('pose-camera'), 'landmark', next);
  expect(screen.queryAllByTestId('skeleton-line')).toHaveLength(5);
  expect(screen.queryAllByTestId('skeleton-joint')).toHaveLength(5);
});

test('clears the skeleton as soon as the detector reports no person', async () => {
  await renderLoadedCamera();
  await fireEvent(screen.getByTestId('pose-camera'), 'landmark', poseFrame());
  expect(screen.queryAllByTestId('skeleton-line')).toHaveLength(6);

  const missing = poseFrame();
  await fireEvent(screen.getByTestId('pose-camera'), 'landmark', {
    ...missing, landmarks: [], additionalData: { ...missing.additionalData, poseCount: 0 },
  });
  expect(screen.queryAllByTestId('skeleton-line')).toHaveLength(0);
});

test('does not draw a landmark with low presence despite high visibility', async () => {
  await renderLoadedCamera();
  const frame = poseFrame();
  frame.landmarks[16]!.presence = .05;
  await fireEvent(screen.getByTestId('pose-camera'), 'landmark', frame);
  expect(screen.queryAllByTestId('skeleton-line')).toHaveLength(5);
});

test('front camera uses the anatomical working arm for tracking and overlay', async () => {
  await renderLoadedCamera();
  const frame = poseFrame();
  await fireEvent(screen.getByTestId('pose-camera'), 'landmark', frame);
  const measured = onFrame.mock.calls.at(-1)?.[0];
  expect(measured?.landmarks[13]).toBe(frame.landmarks[14]);
  expect(measured?.landmarks[15]).toBe(frame.landmarks[16]);
  expect(screen.queryAllByTestId('skeleton-line').at(-1)?.props).toMatchObject({ x1: 400, y1: 160, x2: 200, y2: 160 });
});
