import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { crossoverVideo } from '../../../api/client';
import { useAssessmentContext } from '../../../features/assessment/AssessmentProvider';

function Player({ url, onRetry, onReady }: { url: string; onRetry: () => void; onReady: (ready: boolean) => void }) {
  const player = useVideoPlayer(url, (instance) => { instance.play(); });
  const status = useEvent(player, 'statusChange', { status: player.status });
  useFocusEffect(useCallback(() => () => player.pause(), [player]));
  useEffect(() => { const subscription = player.addListener('statusChange', ({ status }) => onReady(status === 'readyToPlay')); return () => subscription.remove(); }, [player, onReady]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => { if (state !== 'active') player.pause(); });
    return () => subscription.remove();
  }, [player]);
  return <><VideoView player={player} style={styles.video} contentFit="contain" nativeControls />{status.status === 'loading' && <ActivityIndicator accessibilityLabel="Loading video" />}{status.status === 'error' && <><Text accessibilityRole="alert" style={styles.message}>Video playback failed.</Text><Pressable accessibilityRole="button" onPress={onRetry} style={styles.button}><Text>Retry</Text></Pressable></>}</>;
}

export default function ExerciseVideo() {
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  const assessment = useAssessmentContext();
  const node = assessment.step?.node;
  const valid = exerciseId === 'crossover-arm-stretch' && node?.type === 'diagnosis' && node.id === '4860' && !!assessment.plan?.exercises.some((exercise) => exercise.name.trim().toLowerCase() === 'crossover arm stretch');
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [ready, setReady] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!valid) return;
    const controller = new AbortController();
    void crossoverVideo(controller.signal).then((value) => { if (!controller.signal.aborted) setUrl(value); }).catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [valid, attempt]);
  useEffect(() => { if (!valid && !assessment.hydrating) router.replace('/'); }, [valid, assessment.hydrating]);
  const retry = () => { setReady(false); setUrl(null); setError(false); setAttempt((value) => value + 1); };
  if (!valid) return null;
  return <SafeAreaView style={styles.safe}><View style={styles.container}><Text accessibilityRole="header" style={styles.title}>Crossover Arm Stretch</Text><View style={styles.center}>{url ? <Player key={url} url={url} onRetry={retry} onReady={setReady} /> : error ? <><Text accessibilityRole="alert" style={styles.message}>Could not load the exercise video.</Text><Pressable accessibilityRole="button" onPress={retry} style={styles.button}><Text>Retry</Text></Pressable></> : <ActivityIndicator accessibilityLabel="Loading video" />}</View><View style={styles.actions}><Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.button}><Text>Back</Text></Pressable><Pressable accessibilityRole="button" accessibilityState={{disabled:!ready}} disabled={!ready} onPress={() => router.push('/exercises/crossover-arm-stretch/coach')} style={[styles.button, !ready && styles.disabled]}><Text>Continue</Text></Pressable></View></View></SafeAreaView>;
}
const styles = StyleSheet.create({safe:{flex:1,backgroundColor:'#fff'},container:{flex:1,paddingHorizontal:24,paddingVertical:20,gap:20},title:{fontFamily:'PlayfairDisplay-Variable',fontSize:26,textAlign:'center',color:'#203e2e'},center:{flex:1,justifyContent:'center',gap:12},video:{width:'100%',aspectRatio:16/9,maxHeight:'65%',backgroundColor:'#000',borderRadius:12,overflow:'hidden'},message:{fontFamily:'NotoSans-Regular',color:'#26382c',textAlign:'center'},actions:{flexDirection:'row',justifyContent:'space-between',gap:12,flexWrap:'wrap'},button:{minHeight:54,borderWidth:1,borderColor:'#203e2e',borderRadius:20,paddingHorizontal:22,justifyContent:'center',alignItems:'center'},disabled:{opacity:0.5}});
