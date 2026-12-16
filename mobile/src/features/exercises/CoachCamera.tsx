import { colors } from '../../theme/tokens';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { PoseCameraView, type PoseFrame, type PosePerformanceMetrics } from 'expo-mediapipe-pose';
import { useAssets } from 'expo-asset';
import litePoseModel from '../../../assets/models/pose_landmarker_lite.task';
import type { Arm } from './core/tracker';
import { landmarkConfidence } from './core/landmarks';
import { anatomicalFrame } from './core/anatomy';

type CachedPoint = { x: number; y: number; at: number };
type CameraProps = { facing:'front'|'back'; arm:Arm; onFrame:(frame:PoseFrame)=>boolean; onInferenceError:(code?:string)=>void };
const logMetrics = process.env.EXPO_PUBLIC_COACH_METRICS === '1' ? (metrics:PosePerformanceMetrics) => { console.log('Coach performance', metrics); } : undefined;

export const CoachCamera = memo(function CoachCamera({ facing, arm, onFrame, onInferenceError }:CameraProps) {
  const [models, modelError] = useAssets(litePoseModel);
  const modelPath = models?.[0]?.localUri;
  const points = useRef<(CachedPoint | null)[]>(Array(33).fill(null));
  const dimensions = useRef<{width:number; height:number} | null>(null);
  const [snapshot, setSnapshot] = useState<{points:(CachedPoint | null)[]; width:number; height:number; now:number} | null>(null);
  const [size, setSize] = useState({width:0,height:0});
  const indexes = arm === 'left' ? [11,12,23,24,13,15] : [11,12,23,24,14,16];
  const links = arm === 'left' ? [[11,12],[11,23],[12,24],[23,24],[11,13],[13,15]] : [[11,12],[11,23],[12,24],[23,24],[12,14],[14,16]];
  const reset = useCallback(() => { points.current=Array(33).fill(null); dimensions.current=null; setSnapshot(null); }, []);
  useEffect(() => { reset(); }, [arm, facing, reset]);
  useEffect(() => {
    const timer=setInterval(() => {
      const now=performance.now();
      if (!points.current.some(p=>p && now-p.at>200)) return;
      points.current=points.current.map(p=>p && now-p.at<400 ? p : null);
      const dim=dimensions.current;
      setSnapshot(dim && points.current.some(Boolean) ? {points:[...points.current],...dim,now} : null);
    }, 50);
    return () => clearInterval(timer);
  }, []);
  const onLayout=useCallback((event:LayoutChangeEvent) => { const {width,height}=event.nativeEvent.layout; setSize({width,height}); }, []);
  const handleFrame=useCallback((rawFrame:PoseFrame) => {
    const frame=anatomicalFrame(rawFrame);
    const accepted=onFrame(frame);
    const {width,height,poseCount}=frame.additionalData;
    if (!accepted || poseCount!==1) { reset(); return; }
    const dim=dimensions.current;
    if (dim && (dim.width!==width || dim.height!==height)) points.current=Array(33).fill(null);
    dimensions.current={width,height};
    const now=performance.now();
    const landmarks=frame.poses?.[0]?.landmarks ?? frame.landmarks;
    const selected=arm === 'left' ? [11,12,23,24,13,15] : [11,12,23,24,14,16];
    const valid=(i:number) => { const p=landmarks[i]; return !!p && Number.isFinite(p.x) && Number.isFinite(p.y) && landmarkConfidence(p)>=.4 && p.x>=0 && p.x<=1 && p.y>=0 && p.y<=1; };
    const connections=arm==='left' ? [[11,12],[11,23],[12,24],[23,24],[11,13],[13,15]] : [[11,12],[11,23],[12,24],[23,24],[12,14],[14,16]];
    const drawable=poseCount===1 && [11,12,23,24].some(valid) && connections.some(([a,b])=>valid(a!) && valid(b!));
    for (const i of selected) {
      const p=landmarks[i], old=points.current[i];
      if (!drawable || !p || !valid(i)) { points.current[i]=null; continue; }
      const age=old ? now-old.at : Infinity;
      const alpha=old && age<400 ? 1-Math.exp(-age/60) : 1;
      points.current[i]={x:old ? old.x+alpha*(p.x-old.x) : p.x,y:old ? old.y+alpha*(p.y-old.y) : p.y,at:now};
    }
    setSnapshot({points:[...points.current],width,height,now});
  }, [arm,onFrame,reset]);
  const failure=useCallback((error?:{code:string}) => { reset(); onInferenceError(error?.code ?? 'modelAsset'); }, [onInferenceError,reset]);
  useEffect(() => {
    if (modelError || (models && !modelPath)) failure();
  }, [modelError, models, modelPath, failure]);
  const project=(p:CachedPoint) => { const scale=Math.max(size.width/snapshot!.width,size.height/snapshot!.height); return {x:p.x*snapshot!.width*scale+(size.width-snapshot!.width*scale)/2,y:p.y*snapshot!.height*scale+(size.height-snapshot!.height*scale)/2}; };
  const opacity=(p:CachedPoint) => Math.max(0,Math.min(1,(400-(snapshot!.now-p.at))/200));
  return <View style={styles.camera} onLayout={onLayout}>
    {modelPath && !modelError && <PoseCameraView style={styles.camera} isActive cameraFacing={facing} maxPoses={1} poseModelVariant="lite" poseModelDelegate="GPU" poseModelAssetPath={modelPath} minPoseDetectionConfidence={.55} minPosePresenceConfidence={.55} minTrackingConfidence={.55} previewFps={30} frameLimit={15} callbackFps={15} skeleton={false} onLandmark={handleFrame} onInferenceError={failure} onPerformanceMetrics={logMetrics} />}
    {snapshot && size.width>0 && size.height>0 && <Svg style={styles.camera} width={size.width} height={size.height} pointerEvents="none" accessible={false}>
      {links.map(([a,b]) => { const p=snapshot.points[a!], q=snapshot.points[b!]; if (!p || !q) return null; const x=project(p), y=project(q); return <Line key={`${a}-${b}`} x1={x.x} y1={x.y} x2={y.x} y2={y.y} stroke={colors.landmark} strokeWidth={3} strokeLinecap="round" opacity={Math.min(opacity(p),opacity(q))} />; })}
      {indexes.map(i => { const p=snapshot.points[i]; if(!p) return null; const v=project(p); return <Circle key={i} cx={v.x} cy={v.y} r={4} fill={colors.landmark} opacity={opacity(p)} />; })}
    </Svg>}
  </View>;
});
const styles=StyleSheet.create({camera:{position:'absolute',top:0,right:0,bottom:0,left:0}});
