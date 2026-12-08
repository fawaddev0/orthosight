import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AssessmentProvider } from '../features/assessment/AssessmentProvider';

export default function Layout() {
  return <SafeAreaProvider><AssessmentProvider><StatusBar style="dark" /><Stack screenOptions={{ headerShown: false }} /></AssessmentProvider></SafeAreaProvider>;
}
