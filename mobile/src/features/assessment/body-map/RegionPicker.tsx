import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Node } from '../../../api/contracts';
import { BodyFigure } from './BodyFigure';
import { Button } from '../../../components/ui/Button';
import { AppText } from '../../../components/ui/AppText';
import { ChoiceControl } from '../../../components/ui/ChoiceControl';

type BodyMapNode = Extract<Node, { type: 'body_map' }>;
type Sex = 'male' | 'female';
type Side = 'left' | 'right';
type Props = { node: BodyMapNode; disabled: boolean; onSelect: (value: string, sex: Sex, side?: Side) => void };

export function RegionPicker({ node, disabled, onSelect }: Props) {
  const [sex, setSex] = useState<Sex>('male');
  const [selected, setSelected] = useState<{region: string; side?: Side}>();
  const options = node.hotspots.filter(option => option.enabled !== false);
  const selectedLabel = options.find(option => option.value === selected?.region)?.label;
  return <View style={styles.container}>
    <View style={styles.toggle}>{(['male', 'female'] as const).map(item => <View key={item} style={styles.toggleItem}><ChoiceControl role="radio" label={item === 'female' ? 'Female' : 'Male'} selected={sex === item} disabled={disabled} onPress={() => setSex(item)} /></View>)}</View>
    <BodyFigure sex={sex} view="front" selected={selected} enabled={options.map(option => option.value)} disabled={disabled} onSelect={(region, side) => setSelected({region, side})} />
    <AppText accessibilityLiveRegion="polite">{selectedLabel && selected ? `${selected.side === 'left' ? 'Left' : 'Right'} ${selectedLabel} selected.` : 'Tap a circle where it hurts.'}</AppText>
    <Button label="Continue" variant="primary" disabled={disabled || !selected} onPress={() => { if (selected) onSelect(selected.region, sex, selected.side); }} />
  </View>;
}
const styles = StyleSheet.create({container:{gap:12},toggle:{flexDirection:'row',gap:8},toggleItem:{flex:1}});
