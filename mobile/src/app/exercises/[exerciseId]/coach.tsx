import { useEffect } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useAssessmentContext } from '../../../features/assessment/AssessmentProvider';
import { WorkoutScreen } from '../../../features/exercises/WorkoutScreen';
export default function CoachRoute() {
  const {exerciseId}=useLocalSearchParams<{exerciseId:string}>(); const assessment=useAssessmentContext(); const node=assessment.step?.node;
  const valid=exerciseId==='crossover-arm-stretch' && node?.type==='diagnosis' && node.id==='4860' && !!assessment.plan?.exercises.some(exercise=>exercise.name.trim().toLowerCase()==='crossover arm stretch');
  useEffect(()=>{if(!valid && !assessment.hydrating) router.replace('/');},[valid,assessment.hydrating]);
  return valid ? <WorkoutScreen onBack={()=>router.back()} /> : null;
}
