"""Self-confirmed timed holds; landmarks cannot verify scapular action."""
import math
from pendulum_tracking import SIDES, distance, visible


class ScapulaSettingTracker:
    def __init__(self):
        self.reps, self.attempts = [], []
        self.locked = False
        self.reset_tracking()

    def reset_tracking(self):
        self.pending = None
        self.start_requested = False
        self.last_time = None
        self.valid_last = False
        self.missing_since = None
        self.stage = 'AWAIT_RELEASE' if self.locked else 'POSITION'

    def request_start(self, annotated=False):
        if not self.locked and self.pending is None and (annotated or self.stage == 'READY'):
            self.start_requested = True

    def request_release(self):
        self.pending = None
        self.start_requested = False
        self.locked = False
        self.valid_last = False
        self.stage = 'POSITION'

    def result(self, phase, cue, **extra):
        self.stage = phase
        return {'phase': phase, 'cue': cue, 'depth': '—', 'progress': 0,
                'view': 'side', 'rep': None, 'signal': 0, **extra}

    def update(self, bodies, w, h, time):
        if not math.isfinite(time):
            self.pending = None
            self.start_requested = self.valid_last = False
            return self.result('POSITION', 'Waiting for a valid camera frame')
        if self.last_time is not None and time <= self.last_time:
            return self.result(self.stage, 'Waiting for the next camera frame')
        dt = time - self.last_time if self.last_time is not None else 0
        self.last_time = time
        if dt > .8 or len(bodies) > 1:
            self.pending = None
            self.start_requested = self.valid_last = False
        raw = bodies[0] if len(bodies) == 1 else None
        side = None
        if isinstance(raw, list) and len(raw) == 33:
            for name in ('left', 'right'):
                ids = SIDES[name]
                pts = [raw[ids[k]] for k in ('shoulder', 'hip', 'elbow', 'wrist')]
                if not all(visible(p, w, h) for p in pts):
                    continue
                sh, hip, el, wr = pts
                torso = distance(sh, hip)
                if (torso >= h*.15 and abs(hip[0]-sh[0]) >= 1.3*abs(hip[1]-sh[1])
                        and distance(sh, el) <= torso*.95 and distance(hip, wr) <= torso*.8
                        and distance(sh, wr) >= torso*.35):
                    side = name
                    break
        if side is None:
            self.valid_last = self.start_requested = False
            if self.missing_since is None:
                self.missing_since = time
            if time-self.missing_since > .8 or len(bodies) > 1:
                self.pending = None
            return self.result('AWAIT_RELEASE' if self.locked else 'POSITION',
                               'Lie face down with arms by your sides; show a shoulder, hip, elbow and wrist')
        if self.missing_since is not None and time-self.missing_since > .8:
            self.pending = None
        self.missing_since = None
        if self.locked:
            return self.result('AWAIT_RELEASE', 'Hold complete. Relax before the next hold', depth='0.0s', progress=100, points=raw, side=side, signal=10)
        if self.start_requested:
            self.start_requested = False
            self.pending = {'start': time, 'elapsed': 0.0}
            self.valid_last = False
        if self.pending is None:
            self.valid_last = True
            return self.result('READY', 'Face down, gently draw shoulder blades together and down, ease halfway; neck relaxed', points=raw, side=side)
        if self.valid_last and dt <= .8:
            self.pending['elapsed'] += dt
        self.valid_last = True
        p = self.pending
        if p['elapsed'] >= 10:
            rep = {'rep': len(self.reps)+1, 'exercise': 'scapula-setting', 'start_s': p['start'],
                   'bottom_s': p['start'], 'time_s': time, 'view': 'side', 'score': None,
                   'category': 'Timed', 'verification': 'guided-timer', 'valid': True,
                   'measured': {'hold_s': 10}, 'points_lost': {}, 'main_fault': None,
                   'cue': 'Timed hold complete; relax', 'live_faults': []}
            self.reps.append(rep)
            self.attempts.append(rep)
            self.pending = None
            self.locked = True
            return self.result('AWAIT_RELEASE', 'Hold complete. Relax before the next hold', rep=rep, depth='0.0s', progress=100, points=raw, side=side, signal=10)
        return self.result('HOLD', 'Guided hold: keep your neck relaxed', depth=f"{max(0, 10-p['elapsed']):.1f}s", progress=min(100, p['elapsed']*10), points=raw, side=side, signal=p['elapsed'])
