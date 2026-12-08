import { CoachDiagnostics, type DiagnosticEvent } from '../../src/features/exercises/core/diagnostics';
import type { PoseFrame } from 'expo-mediapipe-pose';
import type { TrackingResult } from '../../src/features/exercises/core/tracker';

function frame(now: number): PoseFrame {
  return {
    landmarks: Array.from({ length: 33 }, () => ({ x: .5, y: .5, z: 0, visibility: .9, presence: .9 })),
    worldLandmarks: [],
    additionalData: {
      width: 688, height: 1440, cameraFacing: 'front', cameraLens: 'wide', cameraMirrored: true,
      cameraZoomFactor: 1, receivedAtMs: now - 160, frameNumber: now, inferenceDurationMs: 78,
      luminance: .5, poseCount: 1, poseModelDelegate: 'CPU', poseModelSource: 'local',
      poseModelVariant: 'lite', thermalState: 'fair',
    },
  };
}
const holding: TrackingResult = { phase: 'HOLD', progress: 40, remaining: 6, paused: false, reason: null, cue: 'Hold', completed: null, points: null };

test('logs the exact reset and confidence failures without logging coordinates', () => {
  const events: DiagnosticEvent[] = [];
  const diagnostics = new CoachDiagnostics(true, event => events.push(event));
  diagnostics.start(1, 'left', 'front', 1000);
  diagnostics.observe(frame(1100), holding, 'same', 2, 1100);
  const bad = frame(1250);
  bad.landmarks[15]!.presence = .05;
  diagnostics.observe(bad, { ...holding, phase: 'POSITION', progress: 0, remaining: null, paused: true, reason: 'person-discontinuity' }, 'discontinuity', 3, 1250);
  diagnostics.stop('complete', undefined, 1300);
  const window = events.find(event => event.event === 'coach_diagnostic_window');
  expect(window?.event).toBe('coach_diagnostic_window');
  if (window?.event !== 'coach_diagnostic_window') throw new Error('Missing diagnostic window');
  expect(window.transitions).toEqual(expect.arrayContaining([expect.objectContaining({ holdReset: true, previousProgress: 40, reason: 'person-discontinuity' })]));
  expect(window.lastFrame?.joints).toEqual(expect.arrayContaining([expect.objectContaining({ joint: 'leftWrist', presence: .05, failedPresence: true })]));
  expect(window.lastFrame).toMatchObject({ model: 'lite', delegate: 'CPU', ageMs: 160 });
  expect(JSON.stringify(events)).not.toMatch(/"[xyz]":/);
});

test('bounds output during flapping and flushes rejected-only windows', () => {
  const events: DiagnosticEvent[] = [];
  const diagnostics = new CoachDiagnostics(true, event => events.push(event));
  diagnostics.start(1, 'left', 'front', 1000);
  for (let i = 1; i <= 20; i++) diagnostics.observe(frame(1000 + i * 40), { ...holding, paused: i % 2 === 0, reason: i % 2 === 0 ? 'tracking-uncertain' : null }, 'same', 1, 1000 + i * 40);
  diagnostics.reject(frame(2100), 'stale', 2100);
  diagnostics.reject(frame(3200), 'duplicate-frame', 3200);
  diagnostics.stop('complete', undefined, 3300);
  const windows = events.filter(event => event.event === 'coach_diagnostic_window');
  expect(windows).toHaveLength(2);
  for (const window of windows) {
    if (window.event !== 'coach_diagnostic_window') throw new Error('Unexpected event');
    expect(window.transitions.length).toBeLessThanOrEqual(4);
  }
  expect(windows[1]).toMatchObject({ accepted: 0, rejected: 1, rejectionCounts: { 'duplicate-frame': 1 } });
});

test('disabled diagnostics emit nothing and ending twice does not duplicate logs', () => {
  const sink = jest.fn();
  const disabled = new CoachDiagnostics(false, sink);
  disabled.start(1, 'left', 'front', 1000);
  disabled.observe(frame(2000), holding, 'same', 1, 2000);
  disabled.stop('complete', undefined, 2100);
  expect(sink).not.toHaveBeenCalled();
  const enabled = new CoachDiagnostics(true, sink);
  enabled.start(2, 'right', 'back', 1000);
  enabled.stop('error', 'inferenceRuntime', 1100);
  enabled.stop('interrupted', undefined, 1200);
  expect(sink).toHaveBeenCalledTimes(2);
  expect(sink).toHaveBeenLastCalledWith(expect.objectContaining({ event: 'coach_session_end', failureCode: 'inferenceRuntime' }));
});

test('reports the model elbow angle without straightening or bending its coordinates', () => {
  const events: DiagnosticEvent[] = [];
  const diagnostics = new CoachDiagnostics(true, event => events.push(event));
  const straight = frame(1100);
  straight.landmarks[11]!.x = .2;
  straight.landmarks[13]!.x = .5;
  straight.landmarks[15]!.x = .8;
  diagnostics.start(1, 'left', 'front', 1000);
  diagnostics.observe(straight, holding, 'same', 1, 1100);
  diagnostics.stop('complete', undefined, 1200);
  const window = events.find(event => event.event === 'coach_diagnostic_window');
  if (window?.event !== 'coach_diagnostic_window') throw new Error('Missing window');
  expect(window.lastFrame?.leftElbowAngleDeg).toBeCloseTo(180);
});
