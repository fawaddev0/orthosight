import { ThemedText as Text } from './ThemedText';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radii } from '../../theme/tokens';
import { fonts } from '../../theme/typography';
type Props = { label: string; role: 'radio' | 'checkbox'; selected: boolean; disabled?: boolean; onPress: () => void };
export function ChoiceControl({ label, role, selected, disabled, onPress }: Props) {
 return <Pressable accessibilityRole={role} accessibilityLabel={label} accessibilityState={{checked:selected,disabled:!!disabled}} disabled={disabled} onPress={onPress} style={({pressed}) => [styles.control, selected && styles.selected, (pressed || disabled) && styles.dim]}><View style={[styles.indicator, role === 'checkbox' && styles.square, selected && styles.checked]}>{selected && <Text style={styles.check}>✓</Text>}</View><Text style={styles.label}>{label}</Text></Pressable>;
}
const styles=StyleSheet.create({control:{minHeight:54,flexDirection:'row',alignItems:'center',gap:12,padding:16,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.divider,borderRadius:radii.card},selected:{backgroundColor:colors.selected,borderColor:colors.primary},dim:{opacity:0.5},indicator:{width:20,height:20,borderRadius:10,borderWidth:1,borderColor:colors.muted,alignItems:'center',justifyContent:'center'},square:{borderRadius:4},checked:{backgroundColor:colors.primary,borderColor:colors.primary},check:{color:colors.inverse,fontSize:14,lineHeight:18},label:{fontFamily:fonts.regular,fontSize:16,lineHeight:24,color:colors.secondary,flexShrink:1}});
