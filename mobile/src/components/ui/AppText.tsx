import type { TextProps } from 'react-native';
import { ThemedText as Text } from './ThemedText';
import { typography } from '../../theme/typography';
export function AppText({ variant = 'body', style, ...props }: TextProps & { variant?: keyof typeof typography }) {
  return <Text {...props} style={[typography[variant], style]} />;
}
