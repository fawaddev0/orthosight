import type { TextStyle } from 'react-native';
import { colors } from './tokens';
export const fonts = { regular: 'Inter-Regular', medium: 'Inter-Medium', semibold: 'Inter-SemiBold', bold: 'Inter-Bold' } as const;
export const typography = {
  display1: { fontFamily: fonts.bold, fontSize: 64, lineHeight: 64, letterSpacing: -2.125, color: colors.ink },
  display2: { fontFamily: fonts.bold, fontSize: 54, lineHeight: 56, letterSpacing: -1.875, color: colors.ink },
  heading1: { fontFamily: fonts.bold, fontSize: 40, lineHeight: 44, letterSpacing: -1, color: colors.ink },
  heading: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 32, letterSpacing: -0.625, color: colors.ink },
  section: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 28, letterSpacing: -0.25, color: colors.ink },
  title: { fontFamily: fonts.semibold, fontSize: 20, lineHeight: 28, letterSpacing: -0.125, color: colors.ink },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24, color: colors.secondary },
  compact: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 20, color: colors.secondary },
  caption: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.muted },
  eyebrow: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16, letterSpacing: 0.125, color: colors.muted },
} satisfies Record<string, TextStyle>;
