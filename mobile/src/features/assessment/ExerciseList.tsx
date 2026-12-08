import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Plan } from '../../api/contracts';

export function ExerciseList({ exercises, onPlay }: { exercises: Plan['exercises']; onPlay?: () => void }) {
  return <View accessibilityLabel="Recommended exercises" style={styles.list}>{exercises.map((exercise, index) => {
    const reps = exercise.reps == null ? 'Reps not specified' : `${exercise.reps} ${exercise.reps === 1 ? 'rep' : 'reps'}`;
    const sets = exercise.sets == null ? 'Sets not specified' : `${exercise.sets} ${exercise.sets === 1 ? 'set' : 'sets'}`;
    const available = exercise.name.trim().toLowerCase() === 'crossover arm stretch' && !!onPlay;
    return <View key={`${exercise.source_section_id}-${index}`} style={[styles.row, index === exercises.length - 1 && styles.last]}>
      <Text style={styles.number}>{index + 1}</Text>
      <View style={styles.content}><Text accessibilityRole="header" style={styles.title}>{exercise.name}</Text><Text style={styles.dose}>{reps} · {sets}</Text></View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Play ${exercise.name.trim()}`} accessibilityState={{disabled: !available}} disabled={!available} onPress={onPlay} style={[styles.play, !available && styles.unavailable]}>
        <Svg width={18} height={18} viewBox="0 0 24 24" accessible={false}><Path fill="#fff" d="M8 5.5a1 1 0 0 1 1.5-.87l10 6.5a1 1 0 0 1 0 1.74l-10 6.5A1 1 0 0 1 8 18.5z" /></Svg>
      </Pressable>
    </View>;
  })}</View>;
}

const styles = StyleSheet.create({
  list: {width: '100%'}, row: {flexDirection:'row', alignItems:'center', gap:14, paddingVertical:16, paddingHorizontal:12, borderBottomWidth:1, borderBottomColor:'#e5e9e6'}, last: {borderBottomWidth:0},
  number: {width:24, fontFamily:'NotoSans-Regular', fontSize:16, color:'#68756c'}, content: {flex:1},
  title: {fontFamily:'NotoSans-SemiBold', fontSize:16, lineHeight:24, color:'#26382c'}, dose: {fontFamily:'NotoSans-Regular', fontSize:14, lineHeight:21, marginTop:4, color:'#68756c'},
  play: {width:44, height:44, borderRadius:22, backgroundColor:'#203e2e', alignItems:'center', justifyContent:'center'}, unavailable: {backgroundColor:'#9ba9a0'},
});
