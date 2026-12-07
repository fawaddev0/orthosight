"""Dependency-free pendulum measurements and counting; mirrors the web rules.

Input landmarks are 33 [pixel_x, pixel_y, confidence] triples. One rep is a
complete alternating swing, measured relative to the selected shoulder. No
physical support contact, muscle relaxation or back curvature is inferred.
"""
import math

MODES = ("forward-backward", "side-to-side")
SIDES = {
    "left": {"shoulder": 11, "elbow": 13, "wrist": 15, "hip": 23},
    "right": {"shoulder": 12, "elbow": 14, "wrist": 16, "hip": 24},
}
TIPS = {"elbow": "Let your arm hang with a steady elbow angle",
        "torso": "Keep your torso steadier", "tempo": "Use a slow, even swing",
        "consistency": "Keep your swings even"}


def distance(a, b):
    return math.hypot(a[0] - b[0], a[1] - b[1])


def angle(a, b, c):
    u, v = (a[0] - b[0], a[1] - b[1]), (c[0] - b[0], c[1] - b[1])
    cosine = (u[0] * v[0] + u[1] * v[1]) / (math.hypot(*u) * math.hypot(*v) + 1e-6)
    return math.degrees(math.acos(max(-1, min(1, cosine))))


def penalty(value, points, start, end):
    return points * max(0, min(1, (value - start) / (end - start)))


def visible(p, w, h):
    return (isinstance(p, (list, tuple)) and len(p) >= 3
            and all(isinstance(n, (int, float)) and math.isfinite(n) for n in p[:3])
            and p[2] >= .4 and 0 <= p[0] <= w and 0 <= p[1] <= h)


class PendulumTracker:
    def __init__(self, arm="left", mode="forward-backward"):
        if arm not in SIDES or mode not in MODES:
            raise ValueError("Unsupported pendulum arm or mode")
        self.arm, self.mode = arm, mode
        self.view = "side" if mode == "forward-backward" else "front"
        self.reps = []
        self.attempts = []
        self.reset_tracking()

    def reset_tracking(self):
        self.reference = self.calibration = self.pending = None
        self.last_time = self.missing_since = self.feedback = self.last_range = None
        self.smoothed = None
        self.stage = "POSITION"

    def result(self, phase, cue, **extra):
        self.stage = phase
        return {"phase": phase, "cue": cue, "depth": "—", "progress": 0,
                "view": self.view, "rep": None, **extra}

    def pause(self, time, immediate=False):
        if self.missing_since is None:
            self.missing_since = time
        if immediate or time - self.missing_since > .8:
            self.reset_tracking()
            self.missing_since = time
        return self.result("POSITION", f"Keep your {self.arm} shoulder, elbow, wrist and hips visible")

    def update(self, bodies, w, h, time):
        if not math.isfinite(time):
            return self.pause(0, True)
        if self.last_time is not None and time <= self.last_time:
            return self.result("TRACKING", "Waiting for the next camera frame")
        if self.last_time is not None and time - self.last_time > .8:
            self.reset_tracking()
        self.last_time = time
        if len(bodies) != 1:
            return self.pause(time, len(bodies) > 1)
        raw, ids = bodies[0], SIDES[self.arm]
        other = SIDES["right" if self.arm == "left" else "left"]
        required = list(ids.values())
        if self.view == "front":
            required += [other["shoulder"], other["hip"]]
        if not isinstance(raw, list) or len(raw) != 33 or not all(visible(raw[i], w, h) for i in required):
            return self.pause(time)
        if self.missing_since is not None and time - self.missing_since > .8:
            self.reset_tracking()
        self.missing_since = None
        clean = [list(p[:3]) if visible(p, w, h) else [0, 0, 0] for p in raw]
        if self.smoothed is None:
            self.smoothed = clean
        else:
            self.smoothed = [[.65 * p[i] + .35 * old[i] for i in range(2)] + [p[2]]
                             for p, old in zip(clean, self.smoothed)]
        pts = self.smoothed
        sh, el, wr, hip = [pts[ids[n]] for n in ("shoulder", "elbow", "wrist", "hip")]
        length, torso = distance(sh, el) + distance(el, wr), distance(sh, hip)
        elbow = angle(sh, el, wr)
        issue = None
        if length < h * .08 or torso < h * .08:
            issue = "Move closer with your moving arm and hips visible"
        elif (wr[1] - sh[1] < length * .55 or elbow < 140
              or (self.view == "side" and abs(hip[0] - sh[0]) < torso * .4)):
            issue = "Lean forward with support and let the selected arm hang down"
        if issue:
            self.reset_tracking()
            return self.result("POSITION", issue)
        if visible(raw[other["shoulder"]], w, h):
            width = distance(sh, pts[other["shoulder"]]) / torso
            if (self.view == "side" and width > .75) or (self.view == "front" and width < .3):
                self.reset_tracking()
                return self.result("POSITION", f"Use a {self.view} view so the selected swing is visible")
        signal = (wr[0] - sh[0]) / length
        if self.reference is None:
            if abs(signal) > .25:
                self.calibration = None
                return self.result("POSITION", "Let your selected arm hang still below your shoulder")
            if (self.calibration is None or abs(signal - self.calibration["signal"]) > .04
                    or distance(sh, self.calibration["shoulder"]) > torso * .08):
                self.calibration = {"time": time, "signal": signal, "shoulder": sh[:]}
            if time - self.calibration["time"] < .5:
                return self.result("CALIBRATING", "Hold your starting position briefly")
            self.reference = {"signal": signal, "upper": (el[0] - sh[0]) / distance(sh, el), "length": length, "torso": torso,
                              "shoulder": sh[:], "vector": [hip[0] - sh[0], hip[1] - sh[1]], "elbow": elbow}
        ref = self.reference
        drift = distance(sh, ref["shoulder"]) / ref["torso"]
        turn = math.hypot(hip[0] - sh[0] - ref["vector"][0], hip[1] - sh[1] - ref["vector"][1]) / ref["torso"]
        if drift > .65 or turn > .65 or abs(length / ref["length"] - 1) > .3:
            self.reset_tracking()
            return self.result("POSITION", "Settle into position, then let your arm hang still")
        value = signal - ref["signal"]
        upper = (el[0] - sh[0]) / distance(sh, el) - ref["upper"]
        sign = 1 if value > .06 else -1 if value < -.06 else 0
        if self.pending is None and sign:
            self.pending = self.new_cycle(sign, time, value, upper)
        rep = None
        if self.pending is not None:
            p = self.pending
            p["min"], p["max"] = min(p["min"], value), max(p["max"], value)
            p["upper_min"], p["upper_max"] = min(p["upper_min"], upper), max(p["upper_max"], upper)
            p["elbow"] = max(p["elbow"], abs(elbow - ref["elbow"]))
            p["torso"] = max(p["torso"], drift, turn)
            if time - p["start"] > 12:
                self.pending = None
                return self.result("READY", "Start a fresh, complete swing")
            if p["opposite"] is None and sign == -p["sign"]:
                if time - p["start"] < .2:
                    self.pending = None
                    return self.result("READY", "Use a slow, even swing")
                p["opposite"] = time
            elif p["opposite"] is not None and sign == p["sign"]:
                duration, swing_range = time - p["start"], p["max"] - p["min"]
                if duration >= .6 and time - p["opposite"] >= .2 and swing_range >= .16 and p["upper_max"] - p["upper_min"] >= .08:
                    attempt = self.score(p, time)
                    self.attempts.append(attempt)
                    if attempt["score"] >= 60:
                        rep = attempt
                        self.reps.append(rep)
                    cue = rep["cue"] if rep else "Not counted. " + TIPS.get(attempt["main_fault"], "Keep your swings controlled")
                    self.feedback = {"cue": cue, "until": time + 2}
                    self.last_range = swing_range
                self.pending = self.new_cycle(sign, time, value, upper)
        p = self.pending
        cue = (self.feedback["cue"] if self.feedback and self.feedback["until"] > time else
               "Complete the swing and return to the same side" if p else "Gently swing your hanging arm")
        return self.result("RETURN" if p and p["opposite"] is not None else "SWING" if p else "READY", cue,
                           rep=rep, depth=f"{math.floor(math.degrees(math.atan(value)) + .5)}°",
                           progress=100 if rep else 75 if p and p["opposite"] is not None else 25 if p else 0,
                           signal=math.degrees(math.atan(value)), points=pts, side=self.arm)

    @staticmethod
    def new_cycle(sign, time, value, upper):
        return {"sign": sign, "start": time, "opposite": None,
                "min": value, "max": value, "upper_min": upper, "upper_max": upper, "elbow": 0, "torso": 0}

    def score(self, p, time):
        duration, swing_range = time - p["start"], p["max"] - p["min"]
        balance = abs((p["opposite"] - p["start"]) / duration - .5)
        lost = {"elbow": penalty(p["elbow"], 25, 10, 40),
                "torso": penalty(p["torso"], 40, .08, .35),
                "tempo": penalty(duration, 10, 5, 10) + penalty(duration, 10, 1.2, .6) + penalty(balance, 5, .15, .4),
                "consistency": penalty(abs(swing_range / self.last_range - 1), 20, .25, 1) if self.last_range else 0}
        score = max(0, math.floor(100 - sum(lost.values()) + .5))
        fault = max(lost, key=lost.get)
        main_fault = fault if lost[fault] >= 3 else None
        category = "Best" if score >= 85 else "Good" if score >= 60 else "Bad"
        return {"rep": len(self.reps) + 1, "exercise": "pendulum", "arm": self.arm, "mode": self.mode,
                "start_s": p["start"], "bottom_s": p["opposite"], "time_s": time, "view": self.view,
                "score": score, "category": category, "valid": score >= 60,
                "measured": {"swing_range": swing_range, "upper_arm_range": p["upper_max"] - p["upper_min"], "elbow_change": p["elbow"], "torso_drift": p["torso"], "tempo": duration},
                "points_lost": lost, "main_fault": main_fault,
                "cue": f"{category} rep. {TIPS[main_fault]}" if main_fault else f"{category} rep — steady swing",
                "live_faults": []}
