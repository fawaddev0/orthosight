import ast
import sys
import types
import unittest
from pathlib import Path
from unittest.mock import patch
from scapula_setting_tracking import ScapulaSettingTracker
from scapula_setting_form_score import parse_hold_starts, update_annotated_frame


def body():
    p = [[0, 0, 0] for _ in range(33)]
    p[11], p[23], p[13], p[15] = [200,400,1], [500,410,1], [320,400,1], [460,400,1]
    return p


def feed(t, start, end):
    for i in range(start, end+1):
        t.update([body()], 800, 800, i/10)


class ScapulaTests(unittest.TestCase):
    def test_guided_start_release_and_gaps(self):
        t = ScapulaSettingTracker(); feed(t,0,120); self.assertFalse(t.reps)
        t.request_start(); feed(t,121,223); self.assertEqual(len(t.reps),1)
        self.assertIsNone(t.reps[0]['score']); self.assertEqual(t.reps[0]['verification'],'guided-timer')
        feed(t,224,350); t.request_start(); feed(t,351,460); self.assertEqual(len(t.reps),1)
        t.request_release(); t.update([body()],800,800,46.1); t.request_start(); feed(t,462,564); self.assertEqual(len(t.reps),2)
        t = ScapulaSettingTracker(); t.update([body()],800,800,0); t.request_start(); feed(t,1,50)
        elapsed=t.pending['elapsed']; t.update([body()],800,800,5); self.assertEqual(t.pending['elapsed'],elapsed)
        t.update([],800,800,5.1); feed(t,52,100); self.assertFalse(t.reps); feed(t,101,105); self.assertEqual(len(t.reps),1)
        for bad in ([], [body(),body()]):
            t=ScapulaSettingTracker(); t.update([body()],800,800,0); t.request_start(); feed(t,1,50)
            for i in range(51,62): t.update(bad,800,800,i/10)
            feed(t,62,200); self.assertFalse(t.reps)
        t=ScapulaSettingTracker();t.update([body()],800,800,0);t.request_start();feed(t,1,50);t.request_release();feed(t,51,200);self.assertFalse(t.reps)

    def test_annotations_and_no_retries(self):
        self.assertEqual(parse_hold_starts('0, 12.5'),[0,12.5])
        for invalid in (None,'','nan','-1','0,0','0,10','1,10','11,0','x'):
            with self.subTest(invalid=invalid), self.assertRaises(ValueError): parse_hold_starts(invalid)
        t=ScapulaSettingTracker(); index=0
        state,index=update_annotated_frame(t,[body()],800,800,0,[0],index)
        self.assertEqual(state['phase'],'HOLD'); self.assertEqual(t.pending['start'],0)
        for i in range(1,102): state,index=update_annotated_frame(t,[body()],800,800,i/10,[0],index)
        self.assertEqual(len(t.reps),1)
        t=ScapulaSettingTracker(); index=0
        for i in range(201):
            bodies=[] if 40 <= i < 55 else [body()]
            state,index=update_annotated_frame(t,bodies,800,800,i/10,[0],index)
        self.assertFalse(t.reps); self.assertEqual(index,1)

    def test_voice_dashboard_live_toast_and_summary(self):
        import numpy as np
        from PIL import Image
        t=ScapulaSettingTracker(); t.update([body()],800,800,0); t.request_start(); feed(t,1,103)
        report={'exercise':'scapula-setting','duration_s':15,'people':[{'person':1,'average_score':None,'reps':t.reps,'attempts':t.attempts,'series':[[0,0],[5,5],[10,10]]}]}
        ff=types.ModuleType('imageio_ffmpeg'); ff.get_ffmpeg_exe=lambda:'ffmpeg'
        with patch.dict(sys.modules,{'edge_tts':types.ModuleType('edge_tts'),'imageio_ffmpeg':ff}):
            import step4_voice_coach
            lines=step4_voice_coach.write_lines(report)
            text=' '.join(line['text'] for line in lines).lower()
            self.assertIn('timed hold',text); self.assertNotIn('clean',text); self.assertNotIn('perfect',text); self.assertNotIn('/ 100',text)
        tree=ast.parse(Path('step5_dashboard.py').read_text(encoding='utf8'))
        tree.body=[n for n in tree.body if not (isinstance(n,ast.Import) and any(a.name in ('cv2','imageio_ffmpeg') for a in n.names)) and not (isinstance(n,ast.Assign) and any(isinstance(x,ast.Name) and x.id in ('FFMPEG','FONT_PATHS') for x in n.targets))]
        cv=types.SimpleNamespace(INTER_AREA=0,COLOR_BGR2RGB=1,COLOR_RGB2BGR=2,resize=lambda frame,size,interpolation:np.asarray(Image.fromarray(frame).resize(size)),cvtColor=lambda frame,mode:frame[:,:,::-1])
        ns={'__name__':'dashboard_test','cv2':cv,'FONT_PATHS':{}};exec(compile(tree,'step5_dashboard.py','exec'),ns)
        labels=[]
        original_text=ns['Layer'].text
        def capture(layer, x, y, label, *args, **kwargs):
            labels.append(str(label))
            return original_text(layer, x, y, label, *args, **kwargs)
        ns['Layer'].text=capture
        dashboard=ns['Dashboard'](report,1280,720); frame=np.zeros((720,1280,3),dtype=np.uint8)
        self.assertEqual(dashboard.range_top,10)
        for time, end in ((0,None),(5,None),(10.3,None),(12,1)):
            self.assertEqual(dashboard.render(frame,time,end_progress=end).shape[2],3)
        self.assertIn('GUIDED', labels); self.assertIn('NOT ASSESSED', labels)
        self.assertIn('TIMED', labels); self.assertNotIn('None / 100', labels); self.assertNotIn('avg / 100', labels)

if __name__ == '__main__': unittest.main()
