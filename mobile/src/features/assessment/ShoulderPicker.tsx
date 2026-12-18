import { Image, Pressable, StyleSheet, View } from 'react-native';
import type { ImageSourcePropType } from 'react-native';
import { ThemedText as Text } from '../../components/ui/ThemedText';
import type { Node } from '../../api/contracts';
import { colors, radii, spacing } from '../../theme/tokens';
import { typography } from '../../theme/typography';

const images: Record<string, ImageSourcePropType> = {
  outer_arm: require('../../../assets/shoulder-areas/outer-arm.jpg'),
  front_shoulder: require('../../../assets/shoulder-areas/front.jpg'),
  top_shoulder: require('../../../assets/shoulder-areas/top.jpg'),
  back_shoulder: require('../../../assets/shoulder-areas/back.jpg'),
  deep_all_around: require('../../../assets/shoulder-areas/deep.jpg'),
  neck_to_arm: require('../../../assets/shoulder-areas/neck-arm.jpg'),
};

export function ShoulderPicker({node, disabled, onSelect}: {node: Extract<Node, {type:'body_map'}>; disabled: boolean; onSelect: (value: string) => void}) {
  return <View style={styles.container}>
    <Text style={typography.body}>Choose the area that bothers you most.</Text>
    <View style={styles.grid}>{node.hotspots.map((spot) => <Pressable key={spot.value} accessibilityRole="button" accessibilityLabel={spot.label} accessibilityState={{disabled}} disabled={disabled} onPress={() => onSelect(spot.value)} style={({pressed}) => [styles.card, (pressed || disabled) && styles.dimmed]}>
      {images[spot.value] && <Image source={images[spot.value]} style={styles.image} accessible={false} />}
      <Text style={styles.label}>{spot.label}</Text>
    </Pressable>)}</View>
  </View>;
}
const styles = StyleSheet.create({
  container:{gap:spacing.base}, grid:{flexDirection:'row',flexWrap:'wrap',gap:spacing.md},
  card:{width:'48%',flexGrow:1,backgroundColor:colors.surface,borderColor:colors.divider,borderWidth:1,borderRadius:radii.card,overflow:'hidden'},
  image:{width:'100%',aspectRatio:1}, label:{...typography.body,padding:spacing.md}, dimmed:{opacity:0.6},
});
