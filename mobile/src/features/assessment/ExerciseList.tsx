import { StyleSheet, Text, View } from 'react-native';
import type { Plan } from '../../api/contracts';

export function ExerciseList({exercises}: {exercises: Plan['exercises']}) {
  return <View style={styles.list}>{exercises.map((exercise, index) => {
    const dose = exercise.sets != null && exercise.reps != null
      ? `${exercise.sets} ${exercise.sets === 1 ? 'set' : 'sets'} of ${exercise.reps} ${exercise.reps === 1 ? 'rep' : 'reps'}`
      : exercise.sets != null ? `${exercise.sets} ${exercise.sets === 1 ? 'set' : 'sets'}`
      : exercise.reps != null ? `${exercise.reps} ${exercise.reps === 1 ? 'rep' : 'reps'}` : '';
    return <Text key={`${exercise.source_section_id}-${index}`} style={styles.exercise}>
      {index + 1}. {exercise.name}{dose ? ` — ${dose}` : ''}
    </Text>;
  })}</View>;
}

const styles = StyleSheet.create({
  list: {gap: 12},
  exercise: {fontFamily: 'NotoSans-Regular', fontSize: 16, lineHeight: 24, color: '#26382c'},
});
