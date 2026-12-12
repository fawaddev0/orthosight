"""Observable front-view crossover hold tracking; no contact or force inference."""
import math
from pendulum_tracking import SIDES, distance, visible


class CrossoverTracker:
    def __init__(self, arm='left'):
        if arm not in SIDES:
            raise ValueError('Unsupported arm')
        self.arm = arm
        self.reps, self.attempts = [], []
        self.locked = False
        self.rest = 0.0
        self.released = False
        self.reset_tracking()

    def reset_tracking(self):
        self.pending = None
        self.last_time = None
        self.valid_last = False
        self.missing_since = None
        self.smoothed = None
        self.stage = 'POSITION'

    def result(self, phase, cue, **extra):
        self.stage = phase
        return {'phase': phase, 'cue': cue, 'depth': '—', 'progress': 0,
                'view': 'front', 'rep': None, **extra}

    def update(self, bodies, w, h, time):
        if not math.isfinite(time):
            self.reset_tracking()
            return self.result('POSITION', 'Waiting for a valid camera frame')
        if self.last_time is not None and time <= self.last_time:
            return self.result('TRACKING', 'Waiting for the next camera frame')
        dt = time - self.last_time if self.last_time is not None else 0
        self.last_time = time
        if dt > .8 or len(bodies) > 1:
            self.pending = None
            self.smoothed = None
            self.valid_last = False
        ids = SIDES[self.arm]
        other = SIDES['right' if self.arm == 'left' else 'left']
        required = [ids['shoulder'], ids['elbow'], ids['wrist'], ids['hip'], other['shoulder'], other['hip']]
        raw = bodies[0] if len(bodies) == 1 else None
        if not isinstance(raw, list) or len(raw) != 33 or not all(visible(raw[i], w, h) for i in required):
            self.valid_last = False
            if self.missing_since is None:
                self.missing_since = time
            if time - self.missing_since > .8:
                self.pending = None
                self.smoothed = None
            return self.result('POSITION', 'Keep both shoulders and hips and the selected elbow and wrist visible')
        self.missing_since = None
        clean = [list(p[:3]) if visible(p, w, h) else [0, 0, 0] for p in raw]
        self.smoothed = clean if self.smoothed is None else [[.65*p[i]+.35*old[i] for i in range(2)]+[p[2]] for p, old in zip(clean, self.smoothed)]
        pts = self.smoothed
        sh, el, hip, opposite = [pts[i] for i in (ids['shoulder'], ids['elbow'], ids['hip'], other['shoulder'])]
        width, torso, upper = distance(sh, opposite), distance(sh, hip), distance(sh, el)
        if width < h*.08 or torso < h*.08 or upper < h*.04 or width/torso < .3:
            self.valid_last = False
            self.pending = None
            return self.result('POSITION', 'Face the camera and move closer with your arm and hips visible')
        # Project the upper arm toward the opposite shoulder, normalized by shoulder width.
        crossing = ((el[0]-sh[0])*(opposite[0]-sh[0]) + (el[1]-sh[1])*(opposite[1]-sh[1])) / (width*width)
        raised = abs(el[1]-sh[1]) < torso*.5
        pose = crossing >= .35 and raised
        release = crossing < .18 or not raised
        observed = dt if self.valid_last and dt <= .8 else 0
        self.valid_last = True
        rep = None
        if self.locked:
            self.rest = self.rest + observed if release and self.released else 0
            self.released = release
            if self.rest >= 30 and self.released:
                self.locked = False
                self.rest = 0
                self.released = False
            else:
                remaining = max(0, 30-self.rest)
                return self.result('REST', 'Relax and release your arm; rest before the next hold', depth=f'{remaining:.1f}s', progress=min(100, self.rest/30*100), points=pts, signal=self.rest, side=self.arm)
        if not pose:
            self.pending = None
            return self.result('READY', 'Bring your selected upper arm across your chest', points=pts, signal=0, side=self.arm)
        if self.pending is None:
            self.pending = {'start': time, 'elapsed': 0, 'shoulder': sh[:], 'hip': hip[:], 'crossing': crossing, 'drift': 0, 'variation': 0, 'torso': torso}
            observed = 0
        p = self.pending
        drift = max(distance(sh, p['shoulder']), distance(hip, p['hip']))/p['torso']
        variation = abs(crossing-p['crossing'])
        if drift > .65:
            self.pending = None
            self.valid_last = False
            return self.result('POSITION', 'Reposition and keep your torso in view')
        p['drift'] = max(p['drift'], drift)
        p['variation'] = max(p['variation'], variation)
        p['elapsed'] += observed
        if p['elapsed'] >= 30:
            lost = {'torso': min(45, max(0, (p['drift']-.06)/.35*45)), 'stability': min(35, max(0, (p['variation']-.05)/.35*35))}
            score = max(0, math.floor(100-sum(lost.values())+.5))
            category = 'Best' if score >= 85 else 'Good' if score >= 60 else 'Bad'
            fault = max(lost, key=lost.get) if max(lost.values()) >= 3 else None
            attempt = {'rep': len(self.reps)+1, 'exercise': 'crossover-arm-stretch', 'arm': self.arm, 'start_s': p['start'], 'bottom_s': p['start'], 'time_s': time, 'view': 'front', 'score': score, 'category': category, 'valid': score >= 60, 'measured': {'hold_s': p['elapsed'], 'torso_drift': p['drift'], 'upper_arm_variation': p['variation']}, 'points_lost': lost, 'main_fault': fault, 'cue': f'{category} hold — keep your upper arm and torso steady', 'live_faults': []}
            self.attempts.append(attempt)
            if attempt['valid']:
                self.reps.append(attempt)
                rep = attempt
            self.pending = None
            self.locked = True
            self.rest = 0
            self.released = False
            return self.result('REST', 'Hold complete. Release your arm and rest for 30 seconds', rep=rep, depth='30.0s', progress=0, points=pts, signal=0, side=self.arm)
        return self.result('HOLD', 'Hold your upper arm across your chest steadily', depth=f"{max(0, 30-p['elapsed']):.1f}s", progress=min(100, p['elapsed']/30*100), points=pts, signal=p['elapsed'], side=self.arm)
