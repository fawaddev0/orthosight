"""Observed overhead elbow extensions from 2D landmarks; no load or contact is inferred."""
import math
from pendulum_tracking import SIDES, angle, distance, visible, penalty

TIPS = {"range": "Extend through a comfortable range", "elbow": "Keep your upper arm elevated and steady",
        "torso": "Keep your torso steady", "tempo": "Lower slowly and with control"}

class ElbowExtensionTracker:
    def __init__(self, arm="left"):
        if arm not in SIDES:
            raise ValueError("Unsupported arm")
        self.arm = arm
        self.reps, self.attempts = [], []
        self.reset_tracking()

    def reset_tracking(self):
        self.reference = self.calibration = self.pending = self.smoothed = None
        self.last_time = self.last_valid = self.missing_since = None
        self.stage = "POSITION"
        self.feedback = None

    def result(self, phase, cue, **extra):
        self.stage = phase
        return {"phase": phase, "cue": cue, "depth": "—", "progress": 0, "view": "side", "rep": None, **extra}

    def update(self, bodies, w, h, time):
        if not math.isfinite(time):
            self.reset_tracking()
            return self.result("POSITION", "Use a side or slightly oblique view")
        if self.last_time is not None and time <= self.last_time:
            return self.result("TRACKING", "Waiting for the next camera frame")
        if self.last_time is not None and time - self.last_time > .8:
            self.reset_tracking()
        self.last_time = time
        ids = SIDES[self.arm]
        if len(bodies) != 1 or not isinstance(bodies[0], list) or len(bodies[0]) != 33 or not all(visible(bodies[0][i], w, h) for i in ids.values()):
            if self.missing_since is None:
                self.missing_since = time
            self.last_valid = None
            if len(bodies) > 1 or time - self.missing_since > .8:
                self.reset_tracking()
                self.last_time = time
                self.missing_since = time
            return self.result("POSITION", f"Keep your {self.arm} shoulder, elbow, wrist and hip visible; exercise alone")
        if self.missing_since is not None and time - self.missing_since > .8:
            self.reset_tracking()
            self.last_time = time
        self.missing_since = None
        raw = bodies[0]
        clean = [list(p[:3]) if visible(p, w, h) else [0, 0, 0] for p in raw]
        self.smoothed = clean if self.smoothed is None else [[.65*p[i]+.35*old[i] for i in range(2)]+[p[2]] for p, old in zip(clean, self.smoothed)]
        pts = self.smoothed
        sh, el, wr, hip = [pts[ids[n]] for n in ("shoulder", "elbow", "wrist", "hip")]
        upper, fore, torso = distance(sh, el), distance(el, wr), distance(sh, hip)
        if min(upper, fore) < h*.035 or torso < h*.08:
            self.reset_tracking()
            return self.result("POSITION", "Move closer and show your elbow and wrist in a side view")
        a = angle(sh, el, wr)
        upper_vec = [(el[i]-sh[i])/upper for i in range(2)]
        torso_vec = [(hip[i]-sh[i])/torso for i in range(2)]
        alignment = math.hypot(upper_vec[0]+torso_vec[0], upper_vec[1]+torso_vec[1])
        if self.reference is None:
            if a < 55 or a > 125 or alignment > .65 or hip[1] <= sh[1] or el[1] >= sh[1]:
                self.calibration = None
                return self.result("POSITION", "Stand tall with your upper arm overhead and your elbow bent")
            if self.calibration is None or distance(sh, self.calibration["shoulder"]) > torso*.05 or abs(a-self.calibration["angle"]) > 8:
                self.calibration = {"time": time, "shoulder": sh[:], "angle": a}
            if time-self.calibration["time"] < .5:
                return self.result("CALIBRATING", "Hold your comfortable starting position briefly")
            self.reference = {"angle": a, "shoulder": sh[:], "hip": hip[:], "torso": torso, "upper": upper_vec, "length": upper+fore}
        ref = self.reference
        drift = max(distance(sh, ref["shoulder"]), distance(hip, ref["hip"])) / ref["torso"]
        elbow_drift = math.hypot(upper_vec[0]-ref["upper"][0], upper_vec[1]-ref["upper"][1])
        if alignment > .8 or el[1] >= sh[1] or drift > .35 or elbow_drift > .8 or abs((upper+fore)/ref["length"]-1) > .3:
            self.reset_tracking()
            return self.result("POSITION", "Keep your body and upper arm steady; recalibrate")
        flex = a - ref["angle"]
        dt = time-self.last_valid if self.last_valid is not None else 0
        self.last_valid = time
        if self.pending is None and flex >= 20:
            self.pending = {"start": time, "peak": flex, "elbow": 0, "torso": 0, "hold": 0, "holding": False, "held": False, "return_start": None}
        rep = None
        rejected = None
        p = self.pending
        if p is not None:
            p["peak"] = max(p["peak"], flex)
            p["elbow"] = max(p["elbow"], elbow_drift)
            p["torso"] = max(p["torso"], drift)
            if not p["held"]:
                if flex >= (45 if p["holding"] else 55) and a >= (140 if p["holding"] else 150):
                    if p["holding"]:
                        p["hold"] += dt
                    p["holding"] = True
                    if p["hold"] >= 2:
                        p["held"] = True
                        p["return_start"] = None
                else:
                    p["holding"] = False
                    p["hold"] = 0
            if p["held"] and p["return_start"] is None and flex <= p["peak"] - 10:
                p["return_start"] = time
            if flex <= 15:
                if p["held"] and p["return_start"] is not None:
                    attempt = self.score(p, time)
                    self.attempts.append(attempt)
                    if attempt["valid"]:
                        rep = attempt
                        self.reps.append(rep)
                    else:
                        rejected = "Not counted. " + TIPS.get(attempt["main_fault"], "Keep your extension controlled")
                        self.feedback = (rejected, time + 2)
                self.pending = None

        p = self.pending
        phase = "RETURN" if p and p["held"] else "HOLD" if p and p["holding"] else "EXTEND" if p else "READY"
        cue = "Slowly return to your starting position" if phase == "RETURN" else f"Hold: {min(p['hold'], 2):.1f} / 2.0 seconds" if phase == "HOLD" else "Extend overhead while keeping your upper arm steady" if p else "Start a controlled extension"
        if rep:
            cue = rep["cue"]
        elif self.feedback and time < self.feedback[1]:
            cue = self.feedback[0]
        return self.result(phase, cue, rep=rep, depth=f"{round(a)}°", signal=a, progress=100 if rep else min(100, p["hold"]*50) if p else 0, points=pts, side=self.arm)

    def score(self, p, time):
        lost = {"range": penalty(p["peak"], 10, 70, 55), "elbow": penalty(p["elbow"], 35, .12, .65),
                "torso": penalty(p["torso"], 35, .04, .3), "tempo": penalty(time-p["return_start"], 30, .9, .25)}
        score = max(0, math.floor(100-sum(lost.values()) + .5))
        fault = max(lost, key=lost.get)
        fault = fault if lost[fault] >= 3 else None
        category = "Best" if score >= 85 else "Good" if score >= 60 else "Bad"
        return {"rep": len(self.reps)+1, "exercise": "elbow-extension", "arm": self.arm, "start_s": p["start"], "bottom_s": p["return_start"], "time_s": time, "view": "side", "score": score, "category": category, "valid": score >= 60, "measured": {"extension_range": p["peak"], "hold_s": p["hold"], "elbow_drift": p["elbow"], "torso_drift": p["torso"], "return_s": time-p["return_start"], "tempo": time-p["return_start"]}, "points_lost": lost, "main_fault": fault, "cue": f"{category} rep. {TIPS[fault]}" if fault else f"{category} rep — controlled extension", "live_faults": []}
