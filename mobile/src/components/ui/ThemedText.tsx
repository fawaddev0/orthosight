import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';
import { useFontFallback } from '../../theme/FontContext';
import { fonts } from '../../theme/typography';

export function ThemedText({ style, ...props }: TextProps) {
  const fallback = useFontFallback();
  const flattened = fallback ? StyleSheet.flatten(style) : undefined;
  const weights: Record<string, TextStyle['fontWeight']> = {
    [fonts.regular]:'400', [fonts.medium]:'500', [fonts.semibold]:'600', [fonts.bold]:'700',
  };
  const fallbackStyle: TextStyle = {fontFamily:undefined, fontWeight: flattened?.fontWeight ?? (flattened?.fontFamily ? weights[flattened.fontFamily] : undefined)};
  return <Text {...props} style={fallback ? [style, fallbackStyle] : style} />;
}
