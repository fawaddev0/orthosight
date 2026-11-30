import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import type { Node } from '../../api/contracts';
const regions: Record<string, {x:number; y:number; rx:number; ry:number}> = {
  region_shoulder:{x:81,y:77,rx:15,ry:13}, region_neck:{x:100,y:54,rx:12,ry:10}, region_lower_back:{x:100,y:133,rx:19,ry:12}, region_knee:{x:87,y:210,rx:12,ry:11},
  shoulder_outer:{x:69,y:116,rx:17,ry:26}, shoulder_front:{x:101,y:111,rx:19,ry:18}, shoulder_top:{x:88,y:81,rx:21,ry:11}, shoulder_back:{x:143,y:165,rx:15,ry:20}, shoulder_deep:{x:123,y:125,rx:16,ry:23}, shoulder_neck_arm:{x:119,y:67,rx:13,ry:15},
};
export function BodyMap({node, disabled, onSelect}: {node: Extract<Node,{type:'body_map'}>; disabled:boolean; onSelect:(value:string)=>void}) {
  const shoulder = node.id === '0110';
  return <View style={styles.card}><Text>{shoulder ? 'Shoulder detail' : 'Front view'} · Choose an area</Text><Svg viewBox="0 0 200 300" width="100%" height={300} accessibilityLabel={shoulder ? 'Shoulder pain map' : 'Body pain map'}>
    <G fill="#dce4dc" stroke="#9cafa0" strokeWidth={2}>{shoulder ? <><Path d="M116 25 C112 46 118 58 139 69 C161 81 167 106 165 143 L164 272 L80 272 L76 177 C72 156 58 147 56 127 C52 107 63 80 86 70 C99 65 102 50 101 25 Z" /><Path d="M65 102 C80 83 105 82 129 96 M87 70 C93 87 104 100 118 104" fill="none" /></> : <><Circle cx={100} cy={31} r={18}/><Path d="M88 50 L83 60 C65 62 57 70 52 84 L37 139 Q34 151 42 153 Q49 154 53 144 L68 106 L70 153 L76 175 L72 233 L68 277 Q68 288 77 288 Q85 288 87 278 L98 212 L102 212 L113 278 Q115 288 123 288 Q132 288 132 277 L128 233 L124 175 L130 153 L132 106 L147 144 Q151 154 158 153 Q166 151 163 139 L148 84 C143 70 135 62 117 60 L112 50 Z" /></>}</G>
    {node.hotspots.map(spot => {const region = regions[spot.svgRegionId]; return region ? <Ellipse key={spot.value} cx={region.x} cy={region.y} rx={region.rx} ry={region.ry} fill={spot.enabled === false ? '#9caaa0' : '#568873'} fillOpacity={0.65} stroke="#568873" strokeDasharray={spot.enabled === false ? '3 3' : undefined} accessibilityLabel={spot.label} onPress={() => {if (!disabled) onSelect(spot.value);}} /> : null;})}
  </Svg></View>;
}
export function Movement({alt}: {alt:string}) { return <View style={styles.movement}><Svg viewBox="0 0 160 110" width={160} height={110} accessible={false}><Circle cx={70} cy={21} r={12} fill="none" stroke="#568873" strokeWidth={3}/><Path d="M70 35v45M70 46l-27 25M70 46l31-21M70 80l-19 24M70 80l23 24M100 48 Q117 40 116 18 M110 23l6-6 5 7" fill="none" stroke="#568873" strokeWidth={3}/></Svg><Text>{alt}</Text></View>; }
const styles = StyleSheet.create({card:{backgroundColor:'#f5f7f4',borderWidth:1,borderColor:'#e5e8e5',borderRadius:18,padding:16},movement:{backgroundColor:'#f2f6f2',padding:20,alignItems:'center',gap:12}});
