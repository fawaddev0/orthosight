import { ThemedText as Text } from '../../components/ui/ThemedText';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { useCameraPermissions } from 'expo-camera';
import { StatusBar } from 'expo-status-bar';
import { type PoseFrame } from 'expo-mediapipe-pose';
import { CoachCamera } from './CoachCamera';
import { Button } from '../../components/ui/Button';
import { Surface } from '../../components/ui/Surface';
import { colors, radii, spacing } from '../../theme/tokens';
import { fonts, typography } from '../../theme/typography';
import { CrossoverTracker, type Arm, type Hold, type Point, type TrackingResult } from './core/tracker';
import { PersonContinuity } from './core/continuity';
import { CoachFeedback } from './core/feedback';
import { landmarkConfidence } from './core/landmarks';
import { CoachDiagnostics } from './core/diagnostics';

type Session = 'ready' | 'requesting' | 'active' | 'interrupted' | 'complete' | 'error';
const initial: TrackingResult = {phase:'POSITION',cue:'Start a session to begin',progress:0,remaining:null,paused:false,reason:null,completed:null,points:null};
export function WorkoutScreen({ onBack }: {onBack:()=>void}) {
  const [permission, requestPermission] = useCameraPermissions();
  const [showSetup, setShowSetup] = useState(false);
  const [arm,setArm] = useState<Arm>('left'); const [facing,setFacing] = useState<'front'|'back'>('front');
  const [state,setState] = useState<Session>('ready'); const [sessionId,setSessionId] = useState(0); const [result,setResult] = useState(initial); const [holds,setHolds] = useState<Hold[]>([]); const [message,setMessage] = useState('');
  const lastPublished=useRef(0); const lastPublishedResult=useRef(initial);
  const diagnostic=useRef(new CoachDiagnostics(process.env.EXPO_PUBLIC_COACH_METRICS==='1'));
  const feedback=useRef(new CoachFeedback()); const tracker=useRef(new CrossoverTracker()); const continuity=useRef(new PersonContinuity()); const generation=useRef(0); const lastFrame=useRef(-1); const lastTime=useRef(0); const active=useRef(false);
  const stop=useCallback((next:Session, failureCode?:string) => { diagnostic.current.stop(next, failureCode); generation.current++; active.current=false; setState(next); setResult(previous=>({...previous,paused:true,points:null})); },[]);
  useFocusEffect(useCallback(()=>()=>stop('interrupted'),[stop]));
  useEffect(()=>{ const sub=AppState.addEventListener('change',value=>{if(value!=='active' && active.current) stop('interrupted');}); return ()=>sub.remove(); },[stop]);
  useEffect(()=>{ if(state!=='active') return; const timer=setInterval(()=>{ if(lastTime.current && Date.now()-lastTime.current>800) setResult(previous=>previous.paused ? previous : {...previous,paused:true,reason:'camera-gap',cue:'Waiting for the next camera frame',points:null}); },250); return ()=>clearInterval(timer); },[state]);
  const reset = () => { diagnostic.current.stop('reset'); generation.current++; active.current=false; tracker.current=new CrossoverTracker(arm); feedback.current=new CoachFeedback(); continuity.current.reset(); lastFrame.current=-1; lastTime.current=0; setHolds([]); lastPublishedResult.current=initial; lastPublished.current=0; setResult(initial); setMessage(''); setState('ready'); };
  const start = async () => { if (active.current || state==='requesting') return; const id=++generation.current; setShowSetup(false); setState('requesting'); try { const access=permission?.granted ? permission : await requestPermission(); if (id!==generation.current) return; if (AppState.currentState !== 'active') { stop('interrupted'); return; } if (!access.granted) { setMessage('Allow camera access in your device settings to start.'); setState('error'); return; } tracker.current=new CrossoverTracker(arm); feedback.current=new CoachFeedback(); continuity.current.reset(); lastFrame.current=-1; lastTime.current=0; setHolds([]); lastPublishedResult.current=initial; lastPublished.current=0; setResult(initial); setMessage(''); diagnostic.current.start(id,arm,facing); active.current=true; setSessionId(id); setState('active'); } catch { if(id===generation.current){setMessage('Camera access is unavailable.');setState('error');} } };
  const onFrame = useCallback((frame:PoseFrame) => {
    if (!active.current || sessionId !== generation.current) return false;
    const started=diagnostic.current.enabled ? performance.now() : 0;
    const meta=frame.additionalData, now=Date.now();
    const rejection=meta.frameNumber<=lastFrame.current ? 'duplicate-frame'
      : meta.receivedAtMs<=lastTime.current ? 'nonmonotonic-time'
      : now-meta.receivedAtMs>800 ? 'stale'
      : meta.receivedAtMs>now+1000 ? 'future' : null;
    if (rejection) { diagnostic.current.reject(frame,rejection,now); return false; }
    lastFrame.current=meta.frameNumber; lastTime.current=meta.receivedAtMs;
    const poses=frame.poses ?? (frame.landmarks.length ? [{landmarks:frame.landmarks,worldLandmarks:frame.worldLandmarks}] : []);
    const bodies:Point[][]=poses.map(pose=>pose.landmarks.map(p=>[(meta.cameraMirrored ? 1-p.x : p.x)*meta.width,p.y*meta.height,landmarkConfidence(p)]));
    const subject=continuity.current.update(bodies[0],meta.width,meta.height,meta.receivedAtMs,meta.poseCount);
    const output=tracker.current.update(bodies,meta.width,meta.height,meta.receivedAtMs/1000,subject);
    const feedbackCue=feedback.current.update(output,meta.receivedAtMs);
    const cue=output.paused ? (output.reason === 'person-discontinuity' ? output.cue : `${output.cue}. Tracking paused.`) : feedbackCue;
    const next={...output,cue}, previous=lastPublishedResult.current;
    if(output.completed || previous.phase!==next.phase || previous.paused!==next.paused || previous.reason!==next.reason || previous.cue!==next.cue || now-lastPublished.current>=150) {
      lastPublished.current=now; lastPublishedResult.current=next; setResult(next);
    }
    if(output.completed) setHolds([...tracker.current.holds]);
    if(diagnostic.current.enabled) diagnostic.current.observe(frame,output,subject,performance.now()-started,now);
    return subject !== 'discontinuity' && meta.poseCount <= 1;
  }, [sessionId]);

  const onInferenceError = useCallback((failureCode?:string) => {
    if (active.current && sessionId === generation.current) {
      stop('error',failureCode);
      setMessage('Camera or pose detection failed. Please try again.');
    }
  }, [sessionId, stop]);
  const back = () => { stop('interrupted'); onBack(); };
  const phase = state === 'active' ? (result.paused ? 'Paused' : result.phase.toLowerCase()) : state;
  const cue = message || (state === 'interrupted' ? 'Session interrupted. Start again when ready.' : state === 'complete' ? 'Set complete.' : result.cue);

  return <SafeAreaView style={styles.safe}>
    <StatusBar style="light" />
    <View style={styles.stage}>
      {state === 'active' ? <CoachCamera facing={facing} arm={arm} onFrame={onFrame} onInferenceError={onInferenceError} /> : <View style={styles.placeholder}><Text style={styles.placeholderText}>Face the camera and bring your selected upper arm across your chest.</Text></View>}
      <View style={styles.overlay} pointerEvents="box-none">
        <View style={styles.navigation} pointerEvents="box-none">
          <Control label="Back to video" action={back} />
          <Control label={showSetup ? 'Close setup' : 'Setup & details'} action={() => setShowSetup(!showSetup)} />
        </View>
        <View style={styles.top} pointerEvents="box-none">
          <View style={styles.statusCard}>
            <Text accessibilityRole="header" style={styles.status}>{phase.toUpperCase()}</Text>
            {state === 'active' && result.remaining !== null && <Text style={styles.timer}>{result.remaining.toFixed(1)}s</Text>}
            {state === 'active' && <View accessibilityRole="progressbar" accessibilityValue={{min:0,max:100,now:Math.round(result.progress)}} style={styles.progress}><View style={[styles.fill,{width:`${result.progress}%`}]} /></View>}
            <Text accessibilityLiveRegion="polite" accessibilityRole={message ? 'alert' : undefined} style={styles.cue}>{cue}</Text>
            {state === 'requesting' && <ActivityIndicator color="#fff" />}
          </View>
        </View>
        {showSetup && <Surface style={styles.setup}>
          <ScrollView contentContainerStyle={styles.setupContent}>
            <Text accessibilityRole="header" style={styles.label}>Setup & details</Text>
            <Text style={styles.body}>Your video stays on this device. Frames are processed locally.</Text>
            <Text style={styles.label}>Moving arm</Text>
            <View style={styles.row}><Control label="Left arm" action={()=>setArm('left')} disabled={state==='active'||state==='requesting'} selected={arm==='left'} light /><Control label="Right arm" action={()=>setArm('right')} disabled={state==='active'||state==='requesting'} selected={arm==='right'} light /></View>
            <Text style={styles.label}>Camera</Text>
            <View style={styles.row}><Control label="Front" action={()=>setFacing('front')} disabled={state==='active'||state==='requesting'} selected={facing==='front'} light /><Control label="Back" action={()=>setFacing('back')} disabled={state==='active'||state==='requesting'} selected={facing==='back'} light /></View>
            <Text style={styles.body}>Choose your own left or right arm, even in the mirrored preview. Hold for 10 seconds, then release and rest for 10 seconds.</Text>
            <Text style={styles.body}>The camera measures visible stability; it cannot verify pressure, pain, passive force, or clinical range of motion.</Text>
            {holds.slice(-4).reverse().map((hold,index)=><Text key={`${hold.time}-${index}`} style={styles.body}>Rep {holds.length-index}: {hold.duration.toFixed(1)} seconds</Text>)}
          </ScrollView>
        </Surface>}
        <View style={styles.bottom} pointerEvents="box-none">
          <View style={styles.repCard}><Text style={styles.repCount}>{holds.length}</Text><Text style={styles.repLabel}>{holds.length === 1 ? 'REP' : 'REPS'}</Text></View>
          <View style={styles.row}>{state==='active' ? <Control label="End set" action={()=>stop('complete')} /> : <Control label="Start set" action={()=>{void start();}} disabled={state==='requesting'} />}<Control label="Reset" action={reset} disabled={state==='requesting'} /></View>
        </View>
      </View>
    </View>
  </SafeAreaView>;
}

function Control({label, action, disabled=false, selected=false, light=false}: {label:string; action:()=>void; disabled?:boolean; selected?:boolean; light?:boolean}) {
  return <Button label={label} variant={light ? 'utility' : 'primary'} accessibilityState={{selected}} disabled={disabled} onPress={action} style={[styles.control, light && styles.lightControl, selected && styles.selected]} textStyle={light ? styles.lightControlText : undefined} />;
}
const styles=StyleSheet.create({
  safe:{flex:1,backgroundColor:colors.ink},stage:{flex:1,backgroundColor:colors.ink},
  placeholder:{position:'absolute',top:0,right:0,bottom:0,left:0,justifyContent:'center',alignItems:'center',paddingHorizontal:spacing.xxl},placeholderText:{...typography.body,color:colors.inverse,textAlign:'center'},
  overlay:{position:'absolute',top:0,right:0,bottom:0,left:0,padding:spacing.md},navigation:{flexDirection:'row',justifyContent:'space-between',gap:spacing.sm,flexWrap:'wrap'},top:{alignItems:'center',marginTop:spacing.sm},
  statusCard:{backgroundColor:colors.overlay,borderRadius:radii.panel,paddingHorizontal:spacing.base,paddingVertical:spacing.sm,alignItems:'center',maxWidth:360,width:'100%',gap:spacing.xs},
  status:{...typography.eyebrow,color:colors.inverse},timer:{fontFamily:fonts.bold,fontSize:30,lineHeight:38,color:colors.inverse,fontVariant:['tabular-nums']},cue:{...typography.caption,color:colors.inverse,textAlign:'center'},
  progress:{height:6,backgroundColor:colors.muted,borderRadius:3,overflow:'hidden',width:'100%'},fill:{height:'100%',backgroundColor:colors.primary},
  bottom:{position:'absolute',left:spacing.md,right:spacing.md,bottom:spacing.md,gap:spacing.sm},repCard:{alignSelf:'flex-start',backgroundColor:colors.overlay,borderRadius:radii.panel,paddingHorizontal:spacing.base,paddingVertical:spacing.sm,alignItems:'center',minWidth:72},repCount:{fontFamily:fonts.semibold,fontSize:28,lineHeight:34,color:colors.inverse},repLabel:{...typography.eyebrow,color:colors.inverse},
  row:{flexDirection:'row',gap:spacing.sm,flexWrap:'wrap'},control:{minHeight:48,paddingHorizontal:spacing.base,paddingVertical:spacing.sm},lightControl:{backgroundColor:colors.surface,borderColor:colors.primary},lightControlText:{color:colors.ink},selected:{backgroundColor:colors.selected,borderColor:colors.primary},
  setup:{position:'absolute',top:72,bottom:122,left:spacing.md,right:spacing.md,borderRadius:radii.panel,overflow:'hidden'},setupContent:{padding:spacing.base,gap:spacing.md},label:{...typography.body,fontFamily:fonts.semibold},body:typography.caption,
});
