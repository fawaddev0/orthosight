import type { PoseFrame } from 'expo-mediapipe-pose';
import type { Arm, Continuity, TrackingResult } from './tracker';
import { landmarkConfidence } from './landmarks';

type Rejection = 'duplicate-frame' | 'nonmonotonic-time' | 'stale' | 'future';
const jointNames = { 11: 'leftShoulder', 12: 'rightShoulder', 23: 'leftHip', 24: 'rightHip', 13: 'leftElbow', 15: 'leftWrist', 14: 'rightElbow', 16: 'rightWrist' } as const;
function sample(frame: PoseFrame, arm: Arm, now: number) {
  const meta = frame.additionalData;
  const landmarks = frame.poses?.[0]?.landmarks ?? frame.landmarks;
  const ids = arm === 'left' ? [11, 12, 23, 24, 13, 15] as const : [11, 12, 23, 24, 14, 16] as const;
  const elbowAngle = (shoulder: number, elbow: number, wrist: number) => {
    const a=landmarks[shoulder], b=landmarks[elbow], c=landmarks[wrist];
    if (!a || !b || !c || [a,b,c].some(p=>landmarkConfidence(p)<.4)) return null;
    const ax=(a.x-b.x)*meta.width, ay=(a.y-b.y)*meta.height;
    const cx=(c.x-b.x)*meta.width, cy=(c.y-b.y)*meta.height;
    const length=Math.hypot(ax,ay)*Math.hypot(cx,cy);
    return length>0 ? Math.acos(Math.max(-1,Math.min(1,(ax*cx+ay*cy)/length)))*180/Math.PI : null;
  };
  return {
    frameNumber: meta.frameNumber, ageMs: now - meta.receivedAtMs, inferenceMs: meta.inferenceDurationMs,
    model: meta.poseModelVariant, delegate: meta.poseModelDelegate, modelSource: meta.poseModelSource,
    width: meta.width, height: meta.height, mirrored: meta.cameraMirrored, poseCount: meta.poseCount,
    thermal: meta.thermalState, luminance: meta.luminance,
    leftElbowAngleDeg: elbowAngle(11,13,15), rightElbowAngleDeg: elbowAngle(12,14,16),
    joints: ids.map(id => {
      const p = landmarks[id];
      return { joint: jointNames[id], visibility: p?.visibility ?? null, presence: p?.presence ?? null,
        failedVisibility: (p?.visibility ?? 0) < .4, failedPresence: p?.presence !== undefined && p.presence < .4,
        outsideImage: !!p && (p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1),
        missing: !p || !Number.isFinite(p.x) || !Number.isFinite(p.y) };
    }),
  };
}
type FrameSample = ReturnType<typeof sample>;
type Transition = { frameNumber: number; previousPhase: string | null; previousProgress: number; phase: string; progress: number; reason: string | null; continuity: Continuity; holdReset: boolean; joints: FrameSample['joints'] };
type Window = {
  event: 'coach_diagnostic_window'; sessionId: string; elapsedMs: number; accepted: number; rejected: number;
  reasonCounts: Record<string, number>; rejectionCounts: Partial<Record<Rejection, number>>;
  failedJoints: Record<string, number>; lastFrame: FrameSample | null; transitions: Transition[]; omittedTransitions: number;
  ageP95Ms: number | null; handlerP95Ms: number | null; maxGapMs: number;
};
export type DiagnosticEvent = Window
  | { event: 'coach_session_start'; sessionId: string; arm: Arm; facing: 'front' | 'back'; diagnosticVersion: number }
  | { event: 'coach_session_end'; sessionId: string; reason: string; failureCode: string | null };
const percentile = (values: number[]) => values.length ? [...values].sort((a, b) => a - b)[Math.ceil(values.length * .95) - 1]! : null;

/** Opt-in, bounded summaries. No images, raw coordinates, or per-frame console writes. */
export class CoachDiagnostics {
  private sessionId: string | null = null;
  private arm: Arm = 'left';
  private since = 0;
  private accepted = 0;
  private rejected = 0;
  private reasons: Record<string, number> = {};
  private rejections: Partial<Record<Rejection, number>> = {};
  private failedJoints: Record<string, number> = {};
  private lastFrame: FrameSample | null = null;
  private transitions: Transition[] = [];
  private omitted = 0;
  private ages: number[] = [];
  private handlers: number[] = [];
  private lastArrival: number | null = null;
  private maxGap = 0;
  private previous: Pick<TrackingResult, 'phase' | 'reason' | 'progress' | 'paused'> | null = null;
  constructor(readonly enabled: boolean, private readonly sink: (event: DiagnosticEvent) => void = event => console.log('Coach diagnostics', JSON.stringify(event))) {}
  start(id: number, arm: Arm, facing: 'front' | 'back', now = Date.now()) {
    if (!this.enabled) return;
    this.stop('restart', undefined, now);
    this.sessionId = `${now}-${id}`; this.arm = arm; this.since = now; this.previous = null; this.lastArrival = null;
    this.sink({ event: 'coach_session_start', sessionId: this.sessionId, arm, facing, diagnosticVersion: 1 });
  }
  observe(frame: PoseFrame, output: TrackingResult, continuity: Continuity, handlerMs: number, now = Date.now()) {
    if (!this.enabled || !this.sessionId) return;
    const current = sample(frame, this.arm, now);
    this.accepted++; this.lastFrame = current;
    this.reasons[output.reason ?? 'ok'] = (this.reasons[output.reason ?? 'ok'] ?? 0) + 1;
    for (const joint of current.joints) {
      for (const [kind, failed] of [['visibility', joint.failedVisibility], ['presence', joint.failedPresence], ['outside', joint.outsideImage], ['missing', joint.missing]] as const) {
        if (failed) { const key = `${joint.joint}:${kind}`; this.failedJoints[key] = (this.failedJoints[key] ?? 0) + 1; }
      }
    }
    if (this.ages.length < 120) { this.ages.push(current.ageMs); this.handlers.push(handlerMs); }
    if (this.lastArrival !== null) this.maxGap = Math.max(this.maxGap, now - this.lastArrival);
    this.lastArrival = now;
    const previous = this.previous;
    const holdReset = !!previous && previous.phase === 'HOLD' && previous.progress > output.progress && !output.completed;
    if (!previous || previous.phase !== output.phase || previous.reason !== output.reason || previous.paused !== output.paused || holdReset) {
      if (this.transitions.length < 4) this.transitions.push({ frameNumber: current.frameNumber, previousPhase: previous?.phase ?? null, previousProgress: previous?.progress ?? 0, phase: output.phase, progress: output.progress, reason: output.reason, continuity, holdReset, joints: current.joints });
      else this.omitted++;
    }
    this.previous = { phase: output.phase, progress: output.progress, paused: output.paused, reason: output.reason };
    if (now - this.since >= 1000) this.flush(now);
  }
  reject(frame: PoseFrame, reason: Rejection, now = Date.now()) {
    if (!this.enabled || !this.sessionId) return;
    this.rejected++; this.rejections[reason] = (this.rejections[reason] ?? 0) + 1;
    this.lastFrame = sample(frame, this.arm, now);
    if (now - this.since >= 1000) this.flush(now);
  }
  stop(reason: string, failureCode?: string, now = Date.now()) {
    if (!this.enabled || !this.sessionId) return;
    this.flush(now);
    this.sink({ event: 'coach_session_end', sessionId: this.sessionId, reason, failureCode: failureCode ?? null });
    this.sessionId = null;
  }
  private flush(now: number) {
    if (!this.sessionId || !(this.accepted || this.rejected)) return;
    this.sink({ event: 'coach_diagnostic_window', sessionId: this.sessionId, elapsedMs: now - this.since, accepted: this.accepted, rejected: this.rejected,
      reasonCounts: this.reasons, rejectionCounts: this.rejections, failedJoints: this.failedJoints, lastFrame: this.lastFrame,
      transitions: this.transitions, omittedTransitions: this.omitted, ageP95Ms: percentile(this.ages), handlerP95Ms: percentile(this.handlers), maxGapMs: this.maxGap });
    this.since = now; this.accepted = 0; this.rejected = 0; this.reasons = {}; this.rejections = {}; this.failedJoints = {};
    this.transitions = []; this.omitted = 0; this.ages = []; this.handlers = []; this.maxGap = 0; this.lastFrame = null;
  }
}
