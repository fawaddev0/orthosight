import { ThemedText as Text } from '../components/ui/ThemedText';
import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, Alert, BackHandler, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { DecisionRequest } from '../api/contracts';
import { useAssessmentContext } from '../features/assessment/AssessmentProvider';
import { Movement } from '../features/assessment/Illustrations';
import { formatMovementInstructions } from '../features/assessment/movement-instructions';
import { ExerciseList } from '../features/assessment/ExerciseList';
import { RegionPicker } from '../features/assessment/body-map/RegionPicker';
import { ShoulderPicker } from '../features/assessment/ShoulderPicker';
import { Button } from '../components/ui/Button';
import { ChoiceControl } from '../components/ui/ChoiceControl';
import { Surface } from '../components/ui/Surface';
import { colors, layout, radii, spacing } from '../theme/tokens';
import { fonts, typography } from '../theme/typography';
import { FABQ_ITEMS, QUICKDASH_ITEMS } from '../features/assessment/questionnaires';

export default function Index() {
  const { width } = useWindowDimensions();
  const assessment = useAssessmentContext();
  const loading = assessment.busy || assessment.hydrating;
  const [pendingButton, setPendingButton] = useState<{label: string; nodeId: string | undefined} | null>(null);
  const { profile, flags, ratings } = assessment.draft;
  const setProfile = (profile: Record<string, string | string[]>) => assessment.setDraft({...assessment.draft, profile});
  const setFlags = (flags: string[]) => assessment.setDraft({...assessment.draft, flags});
  const setRatings = (ratings: Record<number, number>) => assessment.setDraft({...assessment.draft, ratings});
  const node = assessment.step?.node;
  useFocusEffect(useCallback(() => { const subscription = BackHandler.addEventListener('hardwareBackPress', () => { if (loading) return true; if (!assessment.history.length) return false; assessment.back(); return true; }); return () => subscription.remove(); }, [assessment, loading]));
  const submit = (payload: DecisionRequest) => { void assessment.advance(payload); };
  const restart = () => Alert.alert('Start over?', 'Your current assessment will be discarded.', [{text: 'Cancel', style: 'cancel'}, {text: 'Start over', style: 'destructive', onPress: () => { void assessment.start(); }}]);
  const recover = () => Alert.alert('Discard saved assessment?', 'The unreadable assessment will be permanently removed.', [{text:'Cancel', style:'cancel'}, {text:'Discard and start new', style:'destructive', onPress: () => { void assessment.recoverStorage(); }}]);
  const button = (label: string, onPress: () => void, selected = false, disabled = false, role: 'button' | 'radio' | 'checkbox' = 'button', primary = false, back = false) => role !== 'button' ? <ChoiceControl label={label} role={role} selected={selected} disabled={disabled || loading} onPress={onPress} /> : <Button label={label} variant={primary ? 'primary' : back || label === 'Start Over' ? 'utility' : 'secondary'} disabled={disabled || (loading && !(assessment.busy && pendingButton?.label === label && pendingButton.nodeId === node?.id))} busy={assessment.busy && pendingButton?.label === label && pendingButton.nodeId === node?.id} onPress={() => { setPendingButton({label, nodeId:node?.id}); onPress(); }} />;
  const actions = (action: ReactNode) => <View style={styles.actions}>{assessment.history.length > 0 && <View>{button('Back', assessment.back, false, false, 'button', false, true)}</View>}<View style={styles.actionMain}>{action}</View></View>;
  return <View style={styles.safe}><View style={styles.safe}><SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={[styles.content, {paddingHorizontal: width >= 400 ? 24 : 16}]}>
    <Text style={styles.brand}>✳ OrthoSight</Text>
    {node && node.type !== 'diagnosis' && node.type !== 'info' && <View style={styles.navigation}>{button('Start Over', restart)}</View>}
    {assessment.error && <><Text accessibilityRole="alert" style={styles.error}>{assessment.error}</Text>{assessment.canRetry && button('Retry', assessment.retry)}</>}
    {assessment.saveError && <><Text accessibilityRole="alert" style={styles.error}>{assessment.saveError}</Text>{button('Retry saving', assessment.retrySave)}</>}
    {assessment.saved && !node && <Surface style={[styles.section, {padding: 16}]}><Text style={styles.title}>Your saved assessment</Text><Text style={styles.body}>Continue where you left off, or start a new assessment.</Text>{button(assessment.saved.step.node.type === 'diagnosis' && !assessment.saved.step.node.handoff ? 'View results' : 'Resume', () => { void assessment.resume(); })}{button('Start new', restart)}</Surface>}
    {assessment.storageError && <Surface style={styles.recovery}>{button('Discard saved assessment', recover)}</Surface>}
    {!node && !assessment.saved && !assessment.storageError && !assessment.busy && !assessment.hydrating && button('Try again', () => { void assessment.start(); })}
    {node && <View style={styles.section}>
      <Text style={styles.eyebrow}>{node.type === 'info' ? (node.id.startsWith('N') ? 'Your next steps' : 'Coming soon') : node.id.startsWith('0') ? 'Getting started' : Number(node.id) < 1000 ? 'Safety check' : Number(node.id) < 3000 ? 'Your history' : Number(node.id) < 4000 ? 'Movement check' : 'Your next steps'}</Text>
      <Text accessibilityRole="header" style={styles.title}>{node.id === '4870_posterior' ? 'Posterior Shoulder Instability' : node.type === 'questionnaire_eval' ? (node.questionnaireId?.toUpperCase() === 'FABQ' || (!node.questionnaireId && Number(node.id) < 4000) ? 'How do you feel about movement?' : 'How is your shoulder affecting daily life?') : 'patientTitle' in node && node.patientTitle ? node.patientTitle : node.title}</Text>
      {node.type === 'body_map' && (node.id === '0100' ? <RegionPicker node={node} disabled={loading} onSelect={(value, sex, side) => { assessment.setDraft({...assessment.draft, profile: side ? {...profile, sex, affectedSide:side} : {}, bodyMapProfile:Boolean(side)}); submit({value}); }} /> : node.id === '0110' ? <ShoulderPicker node={node} disabled={loading} onSelect={(value) => submit({value})} /> : <>{node.hotspots.filter((option) => option.enabled !== false).map((option) => <View key={option.value}>{button(option.label, () => submit({value: option.value}))}</View>)}</>)}
      {node.type === 'patient_profile' && <>{node.patientText && <Text style={styles.body}>{node.patientText}</Text>}{node.fields.filter((field) => !(profile.irritabilityLevel === 'severe_unable' && (field.key === 'pacingTrack' || field.key === 'escalation')) && !(assessment.draft.bodyMapProfile && (field.key === 'sex' || field.key === 'affectedSide') && typeof profile[field.key] === 'string' && field.options.some(option => option.value === profile[field.key]))).map((field) => <View key={field.key} style={[styles.section, styles.questionSection]}><Text style={styles.label}>{field.label}{field.required ? ' *' : ''}</Text>{field.key !== 'healthHistory' && field.helperText && <Text style={styles.body}>{field.helperText}</Text>}{field.options.filter((option) => field.key !== 'dominantHand' || option.value !== 'one_of_them').map((option) => {
        const old = profile[field.key]; const active = Array.isArray(old) ? old.includes(option.value) : old === option.value;
        return <View key={option.value}>{button(option.label, () => { if (field.inputType === 'single_select') setProfile({...profile, [field.key]: option.value}); else { const current = Array.isArray(old) ? old : []; const next = active ? current.filter((v) => v !== option.value) : option.value === 'none' ? ['none'] : [...current.filter((v) => v !== 'none'), option.value]; setProfile({...profile, [field.key]: next}); } }, active, false, field.inputType === 'single_select' ? 'radio' : 'checkbox')}</View>;
      })}</View>)}{actions(button('Continue', () => submit({profile}), false, (node.fields.some((f) => f.key === 'irritabilityLevel') && profile.irritabilityLevel !== 'severe_unable' && (!profile.pacingTrack || !profile.escalation)) || node.fields.some((f) => f.required && (!profile[f.key] || (Array.isArray(profile[f.key]) && profile[f.key]?.length === 0))), 'button', true))}</>}
      {node.type === 'screening' && <>{node.redFlags.map((flag) => <View key={flag.id}>{button(flag.text, () => setFlags(flags.includes(flag.id) ? flags.filter((id) => id !== flag.id) : [...flags, flag.id]), flags.includes(flag.id), false, 'checkbox')}</View>)}{!['E100', 'E110', 'E120'].includes(node.id) && node.patientText && <Text style={styles.body}>{node.patientText}</Text>}{actions(button(flags.length ? 'Continue' : 'None of these', () => submit({selectedRedFlags: flags}), false, false, 'button', true))}</>}
      {(node.type === 'question' || node.type === 'self_test') && <><Text style={[styles.label, styles.questionLabel]}>{node.questionText}</Text>{node.patientText && <Text style={styles.body}>{node.type === 'self_test' ? formatMovementInstructions(node.patientText) : node.patientText}</Text>}{node.safetyCue && <Text style={styles.body}>{node.safetyCue}</Text>}{node.type === 'self_test' && <Movement alt={node.media?.alt ?? 'Follow the movement instructions above.'}/> }{node.options.map((option) => <View key={option.value}>{button(option.label, () => submit({value: option.value}))}</View>)}</>}
      {(node.type === 'router' || node.type === 'context_eval') && <>{node.questionText && <Text style={[styles.label, styles.questionLabel]}>{node.questionText}</Text>}{node.options?.map((option) => <View key={option.value}>{button(option.label, () => submit({value: option.value}))}</View>)}{!node.options?.length && <><Text style={styles.body}>This step is unavailable. Please restart.</Text>{button('Start Over', restart)}</>}</>}
      {node.type === 'questionnaire_eval' && (() => {
        const fabq = node.questionnaireId?.toUpperCase() === 'FABQ' || (!node.questionnaireId && Number(node.id) < 4000);
        const items = fabq ? FABQ_ITEMS : QUICKDASH_ITEMS;
        const labels = (id: number) => id <= 6 ? ['No difficulty', 'Mild difficulty', 'Moderate difficulty', 'Severe difficulty', 'Unable to do'] : id <= 8 || id === 11 ? ['Not at all', 'Slightly', 'Moderately', 'Quite a bit', 'Extremely / Unable'] : ['None', 'Mild', 'Moderate', 'Severe', 'Extreme'];
        return <><Text style={styles.body}>{fabq ? 'Choose how much you agree, from 0 (completely disagree) to 6 (completely agree). 3 means unsure.' : 'Think about your symptoms and activities over the past week.'}</Text>{items.map((item) => <View key={item.id} style={[styles.section, styles.questionSection]}><Text style={styles.label}>{item.id}. {item.text}</Text><View style={styles.ratings}>{(fabq ? ['0', '1', '2', '3', '4', '5', '6'] : labels(item.id)).map((label, index) => { const value = fabq ? index : index + 1; const selected = ratings[item.id] === value; const accessibleLabel = fabq ? `${item.text}: ${value}${value === 0 ? ', completely disagree' : value === 3 ? ', unsure' : value === 6 ? ', completely agree' : ''}` : `${value} — ${label}`; return <Pressable key={value} accessibilityRole="radio" accessibilityLabel={accessibleLabel} accessibilityState={{checked:selected, disabled:assessment.busy}} disabled={assessment.busy} onPress={() => setRatings({...ratings, [item.id]:value})} style={({pressed}) => [styles.rating, !fabq && styles.quickRating, selected && (fabq ? styles.ratingSelected : styles.quickSelected), pressed && styles.pressed]}><Text style={[styles.ratingText, selected && styles.ratingSelectedText]}>{fabq ? label : `${value} — ${label}`}</Text></Pressable>; })}</View></View>)}{actions(button('Continue', () => submit(fabq ? {fabqAnswers: ratings} : {quickdashAnswers: ratings}), false, items.some((item) => ratings[item.id] === undefined), 'button', true))}</>;
      })()}
      {node.type === 'diagnosis' && <><Text style={styles.body}>{node.primaryDiagnosis}</Text>{!['4820', '4860'].includes(node.id) && node.nextSteps?.map((item) => <Text key={item} style={styles.body}>✓ {item}</Text>)}{!node.handoff && ['4810', '4820', '4860', '4910', '4810_high', '4810_mod_low', '4840', '4850', '4870_anterior', '4870_posterior'].includes(node.id) && <View style={styles.section}>{!assessment.plan && button(assessment.error ? 'Retry recommendations' : 'Find exercise recommendations', () => { void assessment.loadPlan(); })}{assessment.plan && <><Text style={styles.label}>Exercise recommendations</Text>{assessment.plan.status === 'insufficient_evidence' ? <Text style={styles.body}>There is not enough evidence to recommend exercises at this time.</Text> : <ExerciseList exercises={assessment.plan.exercises} onPlay={node.id === '4860' ? () => router.push('/exercises/crossover-arm-stretch/video') : undefined} /> }</>}</View>}{actions(node.handoff ? button('Continue Assessment', () => submit({}), false, false, 'button', true) : button('Start Over', restart))}</>}
      {node.type === 'info' && <>{node.patientText && <Text style={styles.body}>{node.patientText}</Text>}{actions(button('Start Over', restart))}</>}
      {assessment.history.length > 0 && (node.type === 'body_map' || node.type === 'question' || node.type === 'self_test' || node.type === 'router' || node.type === 'context_eval') && <View style={styles.actions}>{button('Back', assessment.back, false, false, 'button', false, true)}</View>}
    </View>}
  </ScrollView></SafeAreaView></View>{loading && !node && <View style={styles.loadingInitial} accessible accessibilityRole="progressbar" accessibilityLabel="Loading assessment" accessibilityLiveRegion="polite"><ActivityIndicator size="large" color={colors.primary} /></View>}</View>;
}
const styles = StyleSheet.create({
  safe:{flex:1,backgroundColor:colors.canvas}, loadingInitial:{position:'absolute',top:0,right:0,bottom:0,left:0,alignItems:'center',justifyContent:'center'},
  content:{padding:spacing.base,gap:spacing.base,maxWidth:layout.maxWidth,width:'100%',alignSelf:'center'},
  brand:{...typography.title,marginBottom:spacing.base}, section:{gap:spacing.md}, recovery:{padding:spacing.base},
  navigation:{flexDirection:'row',justifyContent:'flex-end'}, actions:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:spacing.md}, actionMain:{flexGrow:1,flexShrink:1,minWidth:160},
  questionSection:{marginTop:spacing.base}, questionLabel:{marginTop:spacing.base}, eyebrow:typography.eyebrow, title:typography.heading, body:typography.body,
  label:{...typography.body,fontFamily:fonts.semibold}, error:{...typography.body,color:colors.error},
  pressed:{opacity:0.7}, ratings:{flexDirection:'row',flexWrap:'wrap',gap:spacing.sm},
  rating:{minWidth:layout.target,minHeight:layout.target,padding:spacing.sm,paddingHorizontal:spacing.base,backgroundColor:colors.surface,borderWidth:StyleSheet.hairlineWidth,borderColor:colors.divider,borderRadius:radii.card,alignItems:'center',justifyContent:'center'},
  quickRating:{flexGrow:1,flexBasis:'30%'},ratingSelected:{backgroundColor:colors.primary,borderColor:colors.primary},quickSelected:{backgroundColor:colors.primary,borderColor:colors.primary},
  ratingText:{...typography.compact,textAlign:'center'},ratingSelectedText:{color:colors.inverse},
});
