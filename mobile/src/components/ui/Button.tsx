import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type PressableProps, type StyleProp, type TextStyle } from 'react-native';
import { ThemedText as Text } from './ThemedText';
import { colors, layout, radii, spacing } from '../../theme/tokens';
import { fonts } from '../../theme/typography';
type Props = Omit<PressableProps, 'children'> & { label: string; variant?: 'primary' | 'secondary' | 'utility' | 'icon'; busy?: boolean; icon?: ReactNode; textStyle?: StyleProp<TextStyle> };
export function Button({ label, variant = 'secondary', busy = false, icon, textStyle, disabled, style, accessibilityState, ...props }: Props) {
  const primary = variant === 'primary';
  return <Pressable {...props} accessibilityRole="button" accessibilityLabel={props.accessibilityLabel ?? label} accessibilityState={{...accessibilityState, disabled: !!disabled || busy, busy}} disabled={disabled || busy} style={state => [styles.base, primary ? styles.primary : styles.secondary, variant === 'utility' && styles.utility, variant === 'icon' && styles.icon, state.pressed && (primary ? styles.primaryPressed : styles.pressed), (disabled || busy) && styles.disabled, typeof style === 'function' ? style(state) : style]}>
    {icon ?? <Text style={[styles.label, primary && styles.inverse, textStyle]}>{label}</Text>}
    {busy && <View style={styles.spinner}><ActivityIndicator accessibilityLabel="Loading" color={primary ? colors.inverse : colors.primary} /></View>}
  </Pressable>;
}
const styles = StyleSheet.create({
  base:{minHeight:layout.primaryTarget,paddingHorizontal:spacing.xxl,paddingVertical:spacing.md,borderRadius:radii.pill,alignItems:'center',justifyContent:'center',flexDirection:'row',borderWidth:StyleSheet.hairlineWidth},
  primary:{backgroundColor:colors.primary,borderColor:colors.primary}, secondary:{backgroundColor:colors.surface,borderColor:colors.divider},
  utility:{minHeight:layout.target,borderRadius:radii.utility}, icon:{width:layout.target,height:layout.target,minHeight:layout.target,padding:0,borderRadius:radii.pill},
  label:{fontFamily:fonts.medium,fontSize:16,lineHeight:24,color:colors.ink,textAlign:'center',flexShrink:1}, inverse:{color:colors.inverse},
  spinner:{position:'absolute',right:spacing.sm}, primaryPressed:{backgroundColor:colors.primaryPressed}, pressed:{opacity:0.7}, disabled:{opacity:0.5},
});
