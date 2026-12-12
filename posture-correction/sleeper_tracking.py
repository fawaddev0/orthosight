"""Image-plane rotation proxy; no contact, force, or 3D angle inference."""
import math
from pendulum_tracking import SIDES, distance, visible


class SleeperStretchTracker:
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
        if not self.locked:
            self.reference = self.calibration = None
        self.pending = None
        self.rest, self.released = 0, False
        self.last_time = None
        self.valid_last = False
        self.missing_since = None
        self.smoothed = None
        self.stage = 'POSITION'

    def result(self, phase, cue, **extra):
        self.stage = phase
        return {'phase': phase, 'cue': cue, 'depth': '—', 'progress': 0,
                'view': 'side', 'rep': None, **extra}

    def update(self, bodies, w, h, time):
        if not math.isfinite(time):
            self.pending = None
            self.valid_last = False
            self.rest, self.released = 0, False
            if not self.locked:
                self.reset_tracking()
            return self.result('POSITION', 'Waiting for a valid camera frame')
        if self.last_time is not None and time <= self.last_time:
            return self.result('TRACKING', 'Waiting for the next camera frame')
        dt = time - self.last_time if self.last_time is not None else 0
        self.last_time = time
        if dt > .8 or len(bodies) > 1:
            if not self.locked:
                self.reference = self.calibration = None
            self.pending = None
            self.smoothed = None
            self.valid_last = False
            self.rest, self.released = 0, False
        ids = SIDES[self.arm]
        other = SIDES['right' if self.arm == 'left' else 'left']
        required = [ids['shoulder'], ids['elbow'], ids['wrist'], ids['hip']]
        raw = bodies[0] if len(bodies) == 1 else None
        if not isinstance(raw, list) or len(raw) != 33 or not all(visible(raw[i], w, h) for i in required):
            self.valid_last = False
            if self.missing_since is None:
                self.missing_since = time
            if time - self.missing_since > .8:
                if not self.locked:
                    self.reference = self.calibration = None
                self.pending = None
                self.smoothed = None
                self.rest, self.released = 0, False
            return self.result('POSITION', 'Keep the selected shoulder, hip, elbow and wrist visible; reposition if occluded')
        self.missing_since = None
        clean = [list(p[:3]) if visible(p, w, h) else [0, 0, 0] for p in raw]
        self.smoothed = clean if self.smoothed is None else [[.65*p[i]+.35*old[i] for i in range(2)]+[p[2]] for p, old in zip(clean, self.smoothed)]
        pts = self.smoothed
        sh, el, wr, hip = [pts[i] for i in (ids['shoulder'], ids['elbow'], ids['wrist'], ids['hip'])]
        opposite, other_hip = sh, hip
        torso, upper = distance(sh, hip), distance(sh, el)
        width = torso
        fore = distance(el, wr)
        # Broad projected bend check; this is not a clinical joint angle.
        bend_cos = ((sh[0]-el[0])*(wr[0]-el[0]) + (sh[1]-el[1])*(wr[1]-el[1])) / (upper*fore) if upper and fore else 1
        if torso < h*.15 or upper < h*.04 or upper > torso*.9 or fore < torso*.12 or abs(bend_cos) > .85 or abs(hip[0]-sh[0]) < 1.3*abs(hip[1]-sh[1]):
            self.valid_last = False
            if not self.locked:
                self.reference = self.calibration = None
            self.pending = None
            return self.result('POSITION', 'Lie on your side in an oblique view; show the selected shoulder, hip, elbow and wrist')
        signal = (wr[1]-el[1])/torso
        if self.reference is None:
            if signal > -.1:
                self.calibration = None
                self.valid_last = False
                return self.result('POSITION', 'Start with your bent forearm raised and visible')
            if self.calibration is None or abs(signal-self.calibration['signal']) > .04 or distance(sh, self.calibration['shoulder']) > torso*.04:
                self.calibration = {'time': time, 'signal': signal, 'shoulder': sh[:]}
            if time-self.calibration['time'] < .5:
                self.valid_last = False
                return self.result('CALIBRATING', 'Hold a comfortable neutral position briefly')
            self.reference = {'signal': signal, 'sh': sh[:], 'hip': hip[:], 'opp': opposite[:], 'oh': other_hip[:], 'el': el[:], 'torso': torso, 'width': width}
        ref = self.reference
        drift = max(distance(sh,ref['sh']),distance(hip,ref['hip']),distance(opposite,ref['opp']),distance(other_hip,ref['oh']))/ref['torso']
        elbow = distance([el[0]-sh[0],el[1]-sh[1]],[ref['el'][0]-ref['sh'][0],ref['el'][1]-ref['sh'][1]])/ref['torso']
        if drift > .2 or elbow > .2 or abs(width/ref['width']-1) > .15:
            if not self.locked:
                self.reference = self.calibration = None
            self.pending = None
            self.valid_last = False
            return self.result('POSITION', 'Return to your original position to finish resting' if self.locked else 'Keep your torso and elbow steady; reposition to recalibrate')
        crossing = signal-ref['signal']
        pose = crossing >= .14
        release = crossing < .06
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
            return self.result('READY', 'Gently lower your forearm while keeping your elbow still', points=pts, signal=0, side=self.arm)
        if self.pending is None:
            self.pending = {'start': time, 'elapsed': 0, 'shoulder': sh[:], 'hip': hip[:], 'crossing': crossing, 'drift': 0, 'variation': 0, 'elbow': 0, 'torso': torso}
            observed = 0
        p = self.pending
        variation = abs(crossing-p['crossing'])
        if drift > .65:
            self.pending = None
            self.valid_last = False
            return self.result('POSITION', 'Reposition and keep your torso in view')
        p['drift'] = max(p['drift'], drift)
        p['elbow'] = max(p['elbow'], elbow)
        p['variation'] = max(p['variation'], variation)
        p['elapsed'] += observed
        if p['elapsed'] >= 30:
            lost = {'torso': min(35, max(0, (p['drift']-.03)/.17*35)), 'elbow': min(35, max(0, (p['elbow']-.03)/.17*35)), 'stability': min(30, max(0, (p['variation']-.04)/.25*30))}
            score = max(0, math.floor(100-sum(lost.values())+.5))
            category = 'Best' if score >= 85 else 'Good' if score >= 60 else 'Bad'
            fault = max(lost, key=lost.get) if max(lost.values()) >= 3 else None
            attempt = {'rep': len(self.reps)+1, 'exercise': 'sleeper-stretch', 'arm': self.arm, 'start_s': p['start'], 'bottom_s': p['start'], 'time_s': time, 'view': 'side', 'score': score, 'category': category, 'valid': score >= 60, 'measured': {'hold_s': p['elapsed'], 'torso_drift': p['drift'], 'elbow_drift': p['elbow'], 'wrist_variation': p['variation']}, 'points_lost': lost, 'main_fault': fault, 'cue': f'{category} hold — keep your elbow and torso steady', 'live_faults': []}
            self.attempts.append(attempt)
            if attempt['valid']:
                self.reps.append(attempt)
                rep = attempt
            self.pending = None
            self.locked = True
            self.rest = 0
            self.released = False
            return self.result('REST', 'Hold complete. Release your arm and rest for 30 seconds', rep=rep, depth='30.0s', progress=0, points=pts, signal=0, side=self.arm)
        return self.result('HOLD', 'Hold gently with your elbow and torso steady', depth=f"{max(0, 30-p['elapsed']):.1f}s", progress=min(100, p['elapsed']/30*100), points=pts, signal=p['elapsed'], side=self.arm)
