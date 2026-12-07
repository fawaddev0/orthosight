import unittest
from crossover_tracking import CrossoverTracker


def body(arm='left', crossed=True, shift=0):
    p = [[0, 0, 0] for _ in range(33)]
    p[11], p[12], p[23], p[24] = [300+shift,200,1], [500+shift,200,1], [310+shift,500,1], [490+shift,500,1]
    side = 13 if arm == 'left' else 14
    shoulder = p[11 if arm == 'left' else 12]
    direction = 1 if arm == 'left' else -1
    p[side] = [shoulder[0]+direction*(100 if crossed else 0), 210 if crossed else 350, 1]
    p[side+2] = [p[side][0]+direction*60, p[side][1]+30, 1]
    return p


class CrossoverTests(unittest.TestCase):
    def feed(self, tracker, start, end, pose=True, arm='left'):
        for i in range(start, end):
            tracker.update([body(arm, pose)], 800, 800, i/10)

    def test_both_arms_and_release_rest(self):
        for arm in ('left', 'right'):
            t = CrossoverTracker(arm)
            self.feed(t, 0, 305, arm=arm)
            self.assertEqual(len(t.reps), 1)
            self.feed(t, 305, 705, arm=arm)
            self.feed(t, 705, 715, False, arm)
            self.feed(t, 715, 1030, arm=arm)
            self.assertEqual(len(t.reps), 1)
            self.feed(t, 1030, 1340, False, arm)
            self.feed(t, 1340, 1650, arm=arm)
            self.assertEqual(len(t.reps), 2)

    def test_missing_and_multiple_cancel(self):
        for missing in ([], [body(), body()]):
            t = CrossoverTracker()
            self.feed(t, 0, 200)
            for i in range(200, 220): t.update(missing, 800, 800, i/10)
            self.feed(t, 220, 350)
            self.assertEqual(len(t.reps), 0)
            self.feed(t, 350, 530)
            self.assertEqual(len(t.reps), 1)

    def test_wrong_pose_and_short_gap(self):
        t = CrossoverTracker()
        self.feed(t, 0, 400, False)
        self.assertEqual(len(t.reps), 0)
        self.feed(t, 400, 600)
        for i in range(600, 605): t.update([], 800, 800, i/10)
        self.feed(t, 605, 700)
        self.assertEqual(len(t.reps), 0)
        self.feed(t, 700, 715)
        self.assertEqual(len(t.reps), 1)
        self.assertGreaterEqual(t.reps[0]['score'], 60)

if __name__ == '__main__': unittest.main()

class IntegrationTests(unittest.TestCase):
    def test_voice_lines_from_tracker_report(self):
        import sys, types
        from unittest.mock import patch
        fake_ffmpeg = types.ModuleType('imageio_ffmpeg')
        fake_ffmpeg.get_ffmpeg_exe = lambda: 'ffmpeg'
        with patch.dict(sys.modules, {'edge_tts': types.ModuleType('edge_tts'), 'imageio_ffmpeg': fake_ffmpeg}):
            import step4_voice_coach
            tracker = CrossoverTracker()
            CrossoverTests().feed(tracker, 0, 305)
            report = {'exercise': 'crossover-arm-stretch', 'people': [{'person': 1, 'average_score': 100, 'reps': tracker.reps, 'attempts': tracker.attempts}]}
            lines = step4_voice_coach.write_lines(report)
            self.assertTrue(lines)
            self.assertNotIn('depth', ' '.join(line['text'].lower() for line in lines))


class DashboardSmoke(unittest.TestCase):
    def test_render_crossover_report(self):
        import ast
        import types
        import numpy as np
        from PIL import Image
        from pathlib import Path
        source = Path('step5_dashboard.py').read_text(encoding='utf-8')
        tree = ast.parse(source)
        tree.body = [n for n in tree.body if not (isinstance(n, ast.Import) and any(a.name in ('cv2', 'imageio_ffmpeg') for a in n.names)) and not (isinstance(n, ast.Assign) and any(isinstance(t, ast.Name) and t.id in ('FFMPEG', 'FONT_PATHS') for t in n.targets))]
        cv = types.SimpleNamespace(INTER_AREA=0, COLOR_BGR2RGB=1, COLOR_RGB2BGR=2,
            resize=lambda frame, size, interpolation: np.asarray(Image.fromarray(frame).resize(size)),
            cvtColor=lambda frame, mode: frame[:, :, ::-1])
        namespace = {'__name__': 'dashboard_test', 'cv2': cv, 'FONT_PATHS': {}}
        exec(compile(tree, 'step5_dashboard.py', 'exec'), namespace)
        tracker = CrossoverTracker()
        CrossoverTests().feed(tracker, 0, 305)
        report = {'exercise': 'crossover-arm-stretch', 'arm': 'left', 'duration_s': 40,
                  'people': [{'person': 1, 'reps': tracker.reps, 'attempts': tracker.attempts,
                              'series': [[0, 0], [15, 15], [30, 30]], 'average_score': 100}]}
        dashboard = namespace['Dashboard'](report, 1280, 720)
        rendered = dashboard.render(np.zeros((720, 1280, 3), dtype=np.uint8), 31)
        self.assertEqual(rendered.shape[2], 3)

class StabilityTests(unittest.TestCase):
    def test_body_drift_is_scored_and_wrist_bend_does_not_count(self):
        t = CrossoverTracker()
        for i in range(330):
            pose = body(crossed=False)
            pose[15] = [480, 210, 1]
            t.update([pose], 800, 800, i/10)
        self.assertFalse(t.reps)
        t = CrossoverTracker()
        for i in range(310):
            t.update([body(shift=0 if i < 50 else 120)], 800, 800, i/10)
        self.assertEqual(len(t.attempts), 1)
        self.assertLess(t.attempts[0]['score'], 60)
        self.assertFalse(t.reps)
