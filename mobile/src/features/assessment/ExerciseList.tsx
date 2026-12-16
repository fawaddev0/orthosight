import { ThemedText as Text } from '../../components/ui/ThemedText';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Button } from '../../components/ui/Button';
import { colors, radii, spacing } from '../../theme/tokens';
import { typography } from '../../theme/typography';
import type { Plan } from '../../api/contracts';

export function ExerciseList({ exercises, onPlay }: { exercises: Plan['exercises']; onPlay?: () => void }) {
  return <View accessibilityLabel="Recommended exercises" style={styles.list}>{exercises.length === 0 && <Text style={styles.dose}>No exercises available at this time.</Text>}{exercises.map((exercise, index) => {
    const reps = exercise.reps == null ? 'Reps not specified' : `${exercise.reps} ${exercise.reps === 1 ? 'rep' : 'reps'}`;
    const sets = exercise.sets == null ? 'Sets not specified' : `${exercise.sets} ${exercise.sets === 1 ? 'set' : 'sets'}`;
    const available = exercise.name.trim().toLowerCase() === 'crossover arm stretch' && !!onPlay;
    return <View key={`${exercise.source_section_id}-${index}`} style={[styles.row, index === exercises.length - 1 && styles.last]}>
      <Text style={styles.number}>{index + 1}</Text>
      <View style={styles.content}><Text accessibilityRole="header" style={styles.title}>{exercise.name}</Text><Text style={styles.dose}>{reps} · {sets}</Text></View>
      <Button variant="icon" label={`Play ${exercise.name.trim()}`} disabled={!available} onPress={onPlay} style={[styles.play, !available && styles.unavailable]} icon={<Svg width={18} height={18} viewBox="0 0 24 24" accessible={false}><Path fill="#fff" d="M8 5.5a1 1 0 0 1 1.5-.87l10 6.5a1 1 0 0 1 0 1.74l-10 6.5A1 1 0 0 1 8 18.5z" /></Svg>} />
    </View>;
  })}</View>;
}

const styles = StyleSheet.create({
  list:{width:'100%'}, row:{flexDirection:'row',alignItems:'center',gap:spacing.md,paddingVertical:spacing.base,paddingHorizontal:spacing.md,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:colors.divider}, last:{borderBottomWidth:0},
  number:{...typography.body,width:24,color:colors.muted}, content:{flex:1}, title:{...typography.body,fontFamily:'Inter-SemiBold'}, dose:{...typography.caption,marginTop:spacing.xs},
  play:{backgroundColor:colors.primary,borderColor:colors.primary,borderRadius:radii.pill}, unavailable:{backgroundColor:colors.muted,borderColor:colors.muted},
});
