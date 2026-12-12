import unittest
from sleeper_tracking import SleeperStretchTracker


def body(arm='left', outward=False, elbow_shift=0, shift=0):
    p = [[0, 0, 0] for _ in range(33)]
    p[11], p[12], p[23], p[24] = [250+shift,400,1], [250+shift,400,1], [550+shift,410,1], [550+shift,410,1]
    i = 13 if arm == 'left' else 14
    p[i] = [350+shift,400+elbow_shift,1]
    p[i+2] = [350+shift, (350 if outward else 280)+elbow_shift,1]
    return p


def feed(t, a, b, arm='left', outward=False, elbow_shift=0):
    for i in range(a,b): t.update([body(arm,outward,elbow_shift)],800,800,i/10)


class SleeperTests(unittest.TestCase):
    def test_both_arms_release_and_rest(self):
        for arm in ('left','right'):
            t = SleeperStretchTracker(arm)
            feed(t,0,10,arm); feed(t,10,325,arm,True)
            self.assertEqual(len(t.reps),1)
            feed(t,325,700,arm,True)
            self.assertEqual(len(t.reps),1)
            feed(t,700,710,arm); feed(t,710,1025,arm,True)
            self.assertEqual(len(t.reps),1)
            feed(t,1025,1340,arm); feed(t,1340,1660,arm,True)
            self.assertEqual(len(t.reps),2)
    def test_interruptions(self):
        for missing in ([], [body(),body()]):
            t=SleeperStretchTracker(); feed(t,0,10); feed(t,10,210,outward=True)
            for i in range(210,220): t.update(missing,800,800,i/10)
            feed(t,220,350,outward=True)
            self.assertEqual(len(t.reps),0)
        t=SleeperStretchTracker(); feed(t,0,10); feed(t,10,210,outward=True)
        for i in range(210,215): t.update([],800,800,i/10)
        feed(t,215,310,outward=True); self.assertFalse(t.reps)
        feed(t,310,325,outward=True); self.assertEqual(len(t.reps),1)
    def test_wrong_pose_and_timestamps(self):
        t=SleeperStretchTracker(); feed(t,0,400); self.assertFalse(t.reps)
        feed(t,400,410); feed(t,410,450,outward=True)
        before=t.pending['elapsed']; t.update([body(outward=True)],800,800,44.9)
        self.assertEqual(t.pending['elapsed'],before)
        for i in range(450,800): t.update([body(outward=True,elbow_shift=-120)],800,800,i/10)
        self.assertFalse(t.reps)
    def test_standing_straight_arm_and_translation_do_not_count(self):
        for kind in ('standing', 'straight'):
            t = SleeperStretchTracker()
            for i in range(400):
                p = body(outward=i >= 10)
                if kind == 'standing': p[23] = [250, 700, 1]
                else: p[15] = [450, 400, 1]
                t.update([p], 800, 800, i / 10)
            self.assertFalse(t.reps)
        t = SleeperStretchTracker(); feed(t, 0, 10); feed(t, 10, 100, outward=True)
        for i in range(100, 410): t.update([body(outward=True, shift=100)], 800, 800, i / 10)
        self.assertFalse(t.reps)

    def test_poor_stability_is_not_counted(self):
        t = SleeperStretchTracker(); feed(t, 0, 10)
        for i in range(10, 30):
            p = body(outward=True); p[15][1] += 10
            t.update([p], 800, 800, i / 10)
        for i in range(30, 340):
            p = body(outward=True, elbow_shift=50, shift=45)
            p[15][1] -= 20
            t.update([p], 800, 800, i / 10)
        self.assertTrue(t.attempts)
        self.assertFalse(t.attempts[0]['valid'])
        self.assertFalse(t.reps)

    def test_elbow_scoring(self):
        t=SleeperStretchTracker(); feed(t,0,10); feed(t,10,30,outward=True)
        feed(t,30,340,outward=True,elbow_shift=35)
        self.assertEqual(t.attempts[0]['main_fault'],'elbow')
        self.assertGreaterEqual(t.attempts[0]['score'],60)

class SleeperIntegrationTests(unittest.TestCase):
    def test_voice_and_dashboard(self):
        import ast, sys, types
        from pathlib import Path
        from unittest.mock import patch
        import numpy as np
        from PIL import Image
        tracker=SleeperStretchTracker(); feed(tracker,0,10); feed(tracker,10,30,outward=True); feed(tracker,30,340,outward=True,elbow_shift=35)
        report={'exercise':'sleeper-stretch','arm':'left','duration_s':40,'people':[{'person':1,'average_score':tracker.reps[0]['score'],'reps':tracker.reps,'attempts':tracker.attempts,'series':[[0,0],[15,15],[30,30]]}]}
        ff=types.ModuleType('imageio_ffmpeg'); ff.get_ffmpeg_exe=lambda:'ffmpeg'
        with patch.dict(sys.modules,{'edge_tts':types.ModuleType('edge_tts'),'imageio_ffmpeg':ff}):
            import step4_voice_coach
            self.assertTrue(step4_voice_coach.write_lines(report))
        tree=ast.parse(Path('step5_dashboard.py').read_text(encoding='utf8'))
        tree.body=[n for n in tree.body if not (isinstance(n,ast.Import) and any(a.name in ('cv2','imageio_ffmpeg') for a in n.names)) and not (isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id in ('FFMPEG','FONT_PATHS') for t in n.targets))]
        cv=types.SimpleNamespace(INTER_AREA=0,COLOR_BGR2RGB=1,COLOR_RGB2BGR=2,resize=lambda frame,size,interpolation:np.asarray(Image.fromarray(frame).resize(size)),cvtColor=lambda frame,mode:frame[:,:,::-1])
        ns={'__name__':'dashboard_test','cv2':cv,'FONT_PATHS':{}}
        exec(compile(tree,'step5_dashboard.py','exec'),ns)
        self.assertEqual(tracker.reps[0]['view'], 'side')
        dashboard=ns['Dashboard'](report,1280,720)
        dashboard.people = []
        class Badge:
            def __init__(self): self.labels = []
            def width_of(self, *args): return 100
            def rrect(self, *args, **kwargs): pass
            def text(self, x, y, label, *args, **kwargs): self.labels.append(label)
        badge = Badge(); dashboard.draw_view_badge(badge)
        self.assertIn('SIDE VIEW', badge.labels)
        dashboard.people = report['people']
        self.assertEqual(dashboard.render(np.zeros((720,1280,3),dtype=np.uint8),35).shape[2],3)

if __name__ == '__main__': unittest.main()
