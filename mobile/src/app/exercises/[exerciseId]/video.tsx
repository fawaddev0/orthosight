import { ThemedText as Text } from '../../../components/ui/ThemedText';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { crossoverVideo } from '../../../api/client';
import { useAssessmentContext } from '../../../features/assessment/AssessmentProvider';
import { Button } from '../../../components/ui/Button';
import { AppText } from '../../../components/ui/AppText';
import { colors, layout, radii, spacing } from '../../../theme/tokens';
import { typography } from '../../../theme/typography';

function Player({ url, onRetry, onReady }: { url: string; onRetry: () => void; onReady: (ready: boolean) => void }) {
  const player = useVideoPlayer(url, (instance) => { instance.play(); });
  const status = useEvent(player, 'statusChange', { status: player.status });
  useFocusEffect(useCallback(() => () => player.pause(), [player]));
  useEffect(() => { const subscription = player.addListener('statusChange', ({ status }) => onReady(status === 'readyToPlay')); return () => subscription.remove(); }, [player, onReady]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => { if (state !== 'active') player.pause(); });
    return () => subscription.remove();
  }, [player]);
  return <><VideoView player={player} style={styles.video} contentFit="contain" nativeControls />{status.status === 'loading' && <ActivityIndicator accessibilityLabel="Loading video" />}{status.status === 'error' && <><Text accessibilityRole="alert" style={styles.message}>Video playback failed.</Text><Button label="Retry" onPress={onRetry} /></>}</>;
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
  return <SafeAreaView style={styles.safe}><View style={styles.container}><AppText variant="heading" accessibilityRole="header" style={styles.title}>Crossover Arm Stretch</AppText><View style={styles.center}>{url ? <Player key={url} url={url} onRetry={retry} onReady={setReady} /> : error ? <><Text accessibilityRole="alert" style={styles.message}>Could not load the exercise video.</Text><Button label="Retry" onPress={retry} /></> : <ActivityIndicator accessibilityLabel="Loading video" />}</View><View style={styles.actions}><Button label="Back" onPress={() => router.back()} /><Button label="Continue" variant="primary" disabled={!ready} onPress={() => router.push('/exercises/crossover-arm-stretch/coach')} /></View></View></SafeAreaView>;
}
const styles = StyleSheet.create({
  safe:{flex:1,backgroundColor:colors.canvas},container:{flex:1,width:'100%',maxWidth:layout.maxWidth,alignSelf:'center',paddingHorizontal:spacing.lg,paddingVertical:spacing.base,gap:spacing.base},
  title:{textAlign:'center'},center:{flex:1,justifyContent:'center',gap:spacing.md},video:{width:'100%',aspectRatio:16/9,maxHeight:'65%',backgroundColor:colors.ink,borderRadius:radii.card,overflow:'hidden'},
  message:{...typography.body,color:colors.error,textAlign:'center'},actions:{flexDirection:'row',justifyContent:'space-between',gap:spacing.md,flexWrap:'wrap'},
});
