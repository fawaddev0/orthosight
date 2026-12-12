import math
import unittest
from elbow_extension_tracking import ElbowExtensionTracker
from test_pendulum import voice_namespace

def pose(flex=0, arm='left', shift=0, upper=0):
    p = [[0,0,0] for _ in range(33)]
    o = 0 if arm == 'left' else 1
    x, y = 400+shift, 300
    u = math.radians(180+upper)
    ex, ey = x+100*math.sin(u), y+100*math.cos(u)
    f = math.radians(270+upper-flex)
    p[11+o], p[13+o], p[15+o], p[23+o] = [x,y,.99], [ex,ey,.99], [ex+100*math.sin(f),ey+100*math.cos(f),.99], [x,500,.99]
    return p

class Driver:
    def __init__(self, arm='left'):
        self.t=0; self.arm=arm; self.tracker=ElbowExtensionTracker(arm); self.state=None
    def frames(self, flex, n, shift=0, upper=0):
        for _ in range(n):
            self.t+=.1; self.state=self.tracker.update([pose(flex,self.arm,shift,upper)],1000,720,self.t)
        return self
    def missing(self,n):
        for _ in range(n):
            self.t+=.1; self.state=self.tracker.update([],1000,720,self.t)
        return self
    def ready(self): return self.frames(0,10)
    def curl(self): return self.frames(75,8)
    def hold(self,n=25): return self.frames(75,n)
    def lower(self):
        for a in (65,55,45,35,25,15,5,0,0,0): self.frames(a,2)
        return self

class ElbowExtensionTests(unittest.TestCase):
    def test_both_arms_complete_and_static_never_repeats(self):
        for arm in ('left','right'):
            d=Driver(arm).ready().curl().hold().lower()
            self.assertEqual(len(d.tracker.reps),1)
            self.assertEqual(d.tracker.reps[0]['arm'],arm)
            self.assertGreaterEqual(d.tracker.reps[0]['measured']['hold_s'],2)
            d.frames(0,30)
            self.assertEqual(len(d.tracker.reps),1)
    def test_incomplete_and_separated_holds_do_not_count(self):
        d=Driver().ready().curl().hold(10).frames(25,8).hold(10).lower()
        self.assertEqual(d.tracker.reps,[])
        d=Driver().ready().curl().hold(25).frames(40,5)
        self.assertEqual(d.tracker.reps,[])
    def test_bent_terminal_and_dropped_upper_arm_cannot_count(self):
        for arm in ('left', 'right'):
            d=Driver(arm).frames(-30,10).frames(25,50).frames(-30,15)
            self.assertEqual(d.tracker.reps, [])
            d=Driver(arm).ready().curl().hold(15).frames(75,10,upper=55).hold(30).lower()
            self.assertEqual(d.tracker.reps, [])

    def test_wrong_movement_and_loss(self):
        self.assertEqual(Driver().ready().frames(0,60,upper=35).frames(0,20).tracker.reps,[])
        d=Driver().ready().curl().hold(15).missing(10).hold(30).lower()
        self.assertEqual(d.tracker.reps,[])
        d=Driver().ready().curl().hold(10).missing(3).hold(3)
        self.assertLess(d.tracker.pending['hold'],2)
        d.tracker.update([pose(),pose()],1000,720,d.t+.1)
        self.assertIsNone(d.tracker.pending)
    def test_repeated_timestamp_and_fast_return_after_long_hold(self):
        d=Driver().ready().curl().hold(15)
        before=d.tracker.pending['hold']
        for _ in range(50): d.tracker.update([pose(75)],1000,720,d.t)
        self.assertEqual(d.tracker.pending['hold'],before)
        d.hold(40).frames(0,5)
        self.assertTrue(d.tracker.attempts)
        self.assertEqual(d.tracker.attempts[0]['main_fault'],'tempo')
    def test_rejected_feedback_and_voice_keys(self):
        d=Driver().ready().curl().hold().frames(75,4,shift=55,upper=30).frames(0,8,shift=55,upper=30)
        self.assertTrue(d.tracker.attempts)
        self.assertFalse(d.tracker.attempts[0]['valid'])
        self.assertEqual(d.tracker.reps,[])
        self.assertIn('Not counted',d.state['cue'])
        voice=voice_namespace(); ph=voice['phrases']({'exercise':'elbow-extension'})
        for key in ('range','elbow','torso','tempo'):
            self.assertIn(key,ph['fix']); self.assertIn(key,ph['tip']); self.assertIn(key,ph['focus'])
        self.assertFalse(ph['depth_praise'])

if __name__ == '__main__': unittest.main()


class ReportIntegrationTests(unittest.TestCase):
    def test_real_report_voice_and_dashboard(self):
        import ast
        import types
        import numpy as np
        from PIL import Image
        from pathlib import Path
        d=Driver().ready().curl().hold().lower()
        report={'exercise':'elbow-extension','arm':'left','duration_s':8,'people':[{'person':1,'reps':d.tracker.reps,'attempts':d.tracker.attempts,'series':[[0,170],[2,90],[6,170]],'average_score':100}]}
        voice=voice_namespace()
        text=' '.join(line['text'] for line in voice['write_lines'](report)).lower()
        self.assertNotIn('depth',text)
        self.assertNotIn('squat',text)
        tree=ast.parse(Path('step5_dashboard.py').read_text(encoding='utf-8'))
        tree.body=[n for n in tree.body if not (isinstance(n,ast.Import) and any(a.name in ('cv2','imageio_ffmpeg') for a in n.names)) and not (isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id in ('FFMPEG','FONT_PATHS') for t in n.targets))]
        cv=types.SimpleNamespace(INTER_AREA=0,COLOR_BGR2RGB=1,COLOR_RGB2BGR=2,resize=lambda frame,size,interpolation:np.asarray(Image.fromarray(frame).resize(size)),cvtColor=lambda frame,mode:frame[:,:,::-1])
        ns={'__name__':'dashboard_test','cv2':cv,'FONT_PATHS':{}}
        exec(compile(tree,'step5_dashboard.py','exec'),ns)
        dashboard=ns['Dashboard'](report,1280,720)
        for key in ('range','elbow','torso','tempo'):
            self.assertIn(key,dashboard.ex['tags']); self.assertIn(key,dashboard.ex['focus'])
        self.assertIn('ELBOW EXTENSION',dashboard.ex['title'])
        self.assertEqual(dashboard.render(np.zeros((720,1280,3),dtype=np.uint8),6).shape[2],3)
