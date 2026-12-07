import unittest
from external_rotation_tracking import ExternalRotationTracker


def body(arm='left', outward=False, elbow_shift=0, shift=0):
    p = [[0, 0, 0] for _ in range(33)]
    p[11], p[12], p[23], p[24] = [300+shift,200,1], [500+shift,200,1], [310+shift,500,1], [490+shift,500,1]
    i = 13 if arm == 'left' else 14
    sh = p[11 if arm == 'left' else 12]
    d = -1 if arm == 'left' else 1
    p[i] = [sh[0],350+elbow_shift,1]
    p[i+2] = [sh[0]+d*(100 if outward else 40),350+elbow_shift,1]
    return p


def feed(t, a, b, arm='left', outward=False, elbow_shift=0):
    for i in range(a,b): t.update([body(arm,outward,elbow_shift)],800,800,i/10)


class RotationTests(unittest.TestCase):
    def test_both_arms_release_and_rest(self):
        for arm in ('left','right'):
            t = ExternalRotationTracker(arm)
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
            t=ExternalRotationTracker(); feed(t,0,10); feed(t,10,210,outward=True)
            for i in range(210,220): t.update(missing,800,800,i/10)
            feed(t,220,350,outward=True)
            self.assertEqual(len(t.reps),0)
        t=ExternalRotationTracker(); feed(t,0,10); feed(t,10,210,outward=True)
        for i in range(210,215): t.update([],800,800,i/10)
        feed(t,215,310,outward=True); self.assertFalse(t.reps)
        feed(t,310,325,outward=True); self.assertEqual(len(t.reps),1)
    def test_wrong_pose_and_timestamps(self):
        t=ExternalRotationTracker(); feed(t,0,400); self.assertFalse(t.reps)
        feed(t,400,410); feed(t,410,450,outward=True)
        before=t.pending['elapsed']; t.update([body(outward=True)],800,800,44.9)
        self.assertEqual(t.pending['elapsed'],before)
        for i in range(450,800): t.update([body(outward=True,elbow_shift=-120)],800,800,i/10)
        self.assertFalse(t.reps)
    def test_elbow_scoring(self):
        t=ExternalRotationTracker(); feed(t,0,10); feed(t,10,30,outward=True)
        feed(t,30,340,outward=True,elbow_shift=35)
        self.assertEqual(t.attempts[0]['main_fault'],'elbow')
        self.assertGreaterEqual(t.attempts[0]['score'],60)

class IntegrationTests(unittest.TestCase):
    def test_voice_and_dashboard(self):
        import ast, sys, types
        from pathlib import Path
        from unittest.mock import patch
        import numpy as np
        from PIL import Image
        tracker=ExternalRotationTracker(); feed(tracker,0,10); feed(tracker,10,30,outward=True); feed(tracker,30,340,outward=True,elbow_shift=35)
        report={'exercise':'passive-external-rotation','arm':'left','duration_s':40,'people':[{'person':1,'average_score':tracker.reps[0]['score'],'reps':tracker.reps,'attempts':tracker.attempts,'series':[[0,0],[15,15],[30,30]]}]}
        ff=types.ModuleType('imageio_ffmpeg'); ff.get_ffmpeg_exe=lambda:'ffmpeg'
        with patch.dict(sys.modules,{'edge_tts':types.ModuleType('edge_tts'),'imageio_ffmpeg':ff}):
            import step4_voice_coach
            self.assertTrue(step4_voice_coach.write_lines(report))
        tree=ast.parse(Path('step5_dashboard.py').read_text(encoding='utf8'))
        tree.body=[n for n in tree.body if not (isinstance(n,ast.Import) and any(a.name in ('cv2','imageio_ffmpeg') for a in n.names)) and not (isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id in ('FFMPEG','FONT_PATHS') for t in n.targets))]
        cv=types.SimpleNamespace(INTER_AREA=0,COLOR_BGR2RGB=1,COLOR_RGB2BGR=2,resize=lambda frame,size,interpolation:np.asarray(Image.fromarray(frame).resize(size)),cvtColor=lambda frame,mode:frame[:,:,::-1])
        ns={'__name__':'dashboard_test','cv2':cv,'FONT_PATHS':{}}
        exec(compile(tree,'step5_dashboard.py','exec'),ns)
        dashboard=ns['Dashboard'](report,1280,720)
        self.assertEqual(dashboard.render(np.zeros((720,1280,3),dtype=np.uint8),35).shape[2],3)

if __name__ == '__main__': unittest.main()
