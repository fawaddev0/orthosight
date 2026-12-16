import { View, type ViewProps } from 'react-native';
import { elevation } from '../../theme/elevation';
import { colors, radii } from '../../theme/tokens';
export function Surface({ depth = 'flat', style, ...props }: ViewProps & { depth?: keyof typeof elevation }) {
  return <View {...props} style={[{ backgroundColor: colors.surface, borderRadius: radii.card }, elevation[depth], style]} />;
}
