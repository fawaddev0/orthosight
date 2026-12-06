import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Node } from '../../../api/contracts';
import { BodyFigure } from './BodyFigure';

type BodyMapNode = Extract<Node, { type: 'body_map' }>;
type Sex = 'male' | 'female';
type Side = 'left' | 'right';
type Props = { node: BodyMapNode; disabled: boolean; onSelect: (value: string, sex: Sex, side: Side) => void };

export function RegionPicker({ node, disabled, onSelect }: Props) {
  const [sex, setSex] = useState<Sex>('male');
  const [selected, setSelected] = useState<{region: string; side: Side}>();
  const options = node.hotspots.filter(option => option.enabled !== false);
  const selectedLabel = options.find(option => option.value === selected?.region)?.label;
  return <View style={styles.container}>
    <View style={styles.toggle}>{(['male', 'female'] as const).map(item => <Pressable key={item} accessibilityRole="radio" accessibilityLabel={item === 'female' ? 'Female' : 'Male'} accessibilityState={{checked: sex === item, disabled}} disabled={disabled} onPress={() => setSex(item)} style={[styles.toggleButton, sex === item && styles.active]}><Text>{item === 'female' ? 'Female' : 'Male'}</Text></Pressable>)}</View>
    <BodyFigure sex={sex} view="front" selected={selected} enabled={options.map(option => option.value)} disabled={disabled} onSelect={(region, side) => setSelected({region, side})} />
    <Text accessibilityLiveRegion="polite">{selectedLabel && selected ? `${selected.side === 'left' ? 'Left' : 'Right'} ${selectedLabel} selected.` : 'Tap a circle where it hurts.'}</Text>
    <Pressable accessibilityRole="button" accessibilityState={{disabled: disabled || !selected}} disabled={disabled || !selected} onPress={() => { if (selected) onSelect(selected.region, sex, selected.side); }} style={[styles.continue, (disabled || !selected) && styles.disabled]}><Text style={styles.continueText}>Continue</Text></Pressable>
  </View>;
}
const styles = StyleSheet.create({container:{gap:12},toggle:{flexDirection:'row',gap:8},toggleButton:{minWidth:90,minHeight:44,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'#dce2dd',borderRadius:20},active:{backgroundColor:'#edf5ef',borderColor:'#43765b'},continue:{minHeight:54,alignItems:'center',justifyContent:'center',borderRadius:20,backgroundColor:'#203e2e'},continueText:{color:'#fff',fontSize:16},disabled:{opacity:0.5}});
