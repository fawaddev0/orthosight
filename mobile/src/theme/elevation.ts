import { StyleSheet } from 'react-native';
import { colors } from './tokens';
export const elevation = StyleSheet.create({
  flat: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.divider },
  soft: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.divider, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  elevated: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.divider, shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 5 },
});
