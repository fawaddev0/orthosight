import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { loadAsync } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AssessmentProvider } from '../features/assessment/AssessmentProvider';
import { Button } from '../components/ui/Button';
import { colors } from '../theme/tokens';
import { FontFallbackContext } from '../theme/FontContext';

const fontMap = {
  'Inter-Regular': require('../../assets/fonts/Inter-Regular.ttf'),
  'Inter-Medium': require('../../assets/fonts/Inter-Medium.ttf'),
  'Inter-SemiBold': require('../../assets/fonts/Inter-SemiBold.ttf'),
  'Inter-Bold': require('../../assets/fonts/Inter-Bold.ttf'),
};
export default function Layout() {
  const [state, setState] = useState<'loading' | 'ready' | 'error' | 'fallback'>('loading');
  const load = useCallback(() => { setState('loading'); void loadAsync(fontMap).then(() => setState('ready')).catch(() => setState('error')); }, []);
  useEffect(() => { void loadAsync(fontMap).then(() => setState('ready')).catch(() => setState('error')); }, []);
  return <SafeAreaProvider><AssessmentProvider><FontFallbackContext.Provider value={state !== 'ready'}><StatusBar style="dark" />{state === 'ready' || state === 'fallback' ? <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }} /> : <View style={{flex:1, justifyContent:'center', padding:24, gap:16, backgroundColor:colors.canvas}}>{state === 'loading' ? <ActivityIndicator accessibilityLabel="Loading app" color={colors.primary} /> : <><Text accessibilityRole="alert">Fonts could not be loaded. Retry or continue with system fonts.</Text><Button label="Retry" onPress={load} /><Button label="Continue" onPress={() => setState('fallback')} /></>}</View>}</FontFallbackContext.Provider></AssessmentProvider></SafeAreaProvider>;
}
