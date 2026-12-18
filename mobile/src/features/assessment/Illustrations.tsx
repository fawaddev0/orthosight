import { ThemedText as Text } from '../../components/ui/ThemedText';
import { Image, StyleSheet, View } from 'react-native';
import type { ImageSourcePropType } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import type { Node } from '../../api/contracts';
import { colors, radii, spacing } from '../../theme/tokens';
const regions: Record<string, {x:number; y:number; rx:number; ry:number}> = {
  region_shoulder:{x:81,y:77,rx:15,ry:13}, region_neck:{x:100,y:54,rx:12,ry:10}, region_lower_back:{x:100,y:133,rx:19,ry:12}, region_knee:{x:87,y:210,rx:12,ry:11},
  shoulder_outer:{x:69,y:116,rx:17,ry:26}, shoulder_front:{x:101,y:111,rx:19,ry:18}, shoulder_top:{x:88,y:81,rx:21,ry:11}, shoulder_back:{x:143,y:165,rx:15,ry:20}, shoulder_deep:{x:123,y:125,rx:16,ry:23}, shoulder_neck_arm:{x:119,y:67,rx:13,ry:15},
};
export function BodyMap({node, disabled, onSelect}: {node: Extract<Node,{type:'body_map'}>; disabled:boolean; onSelect:(value:string)=>void}) {
  const shoulder = node.id === '0110';
  return <View style={styles.card}><Text>{shoulder ? 'Shoulder detail' : 'Front view'} · Choose an area</Text><Svg viewBox="0 0 200 300" width="100%" height={300} accessibilityLabel={shoulder ? 'Shoulder pain map' : 'Body pain map'}>
    <G fill="#dce4dc" stroke="#9cafa0" strokeWidth={2}>{shoulder ? <><Path d="M116 25 C112 46 118 58 139 69 C161 81 167 106 165 143 L164 272 L80 272 L76 177 C72 156 58 147 56 127 C52 107 63 80 86 70 C99 65 102 50 101 25 Z" /><Path d="M65 102 C80 83 105 82 129 96 M87 70 C93 87 104 100 118 104" fill="none" /></> : <><Circle cx={100} cy={31} r={18}/><Path d="M88 50 L83 60 C65 62 57 70 52 84 L37 139 Q34 151 42 153 Q49 154 53 144 L68 106 L70 153 L76 175 L72 233 L68 277 Q68 288 77 288 Q85 288 87 278 L98 212 L102 212 L113 278 Q115 288 123 288 Q132 288 132 277 L128 233 L124 175 L130 153 L132 106 L147 144 Q151 154 158 153 Q166 151 163 139 L148 84 C143 70 135 62 117 60 L112 50 Z" /></>}</G>
    {node.hotspots.map(spot => {const region = regions[spot.svgRegionId]; return region ? <Ellipse key={spot.value} cx={region.x} cy={region.y} rx={region.rx} ry={region.ry} fill={spot.enabled === false ? colors.muted : colors.primary} fillOpacity={0.65} stroke={colors.primary} strokeDasharray={spot.enabled === false ? '3 3' : undefined} accessibilityLabel={spot.label} onPress={() => {if (!disabled) onSelect(spot.value);}} /> : null;})}
  </Svg></View>;
}
const movementImages = new Map<string, ImageSourcePropType>([
  ['Overhead Lift Check (Alone vs. Helped)', require('../../../assets/shoulder/assisted-overhead-check.jpg')],
  ['Outward Turn Check (Stick at Your Side)', require('../../../assets/shoulder/outward-turn-check.jpg')],
  ['Cross-Body Hug & Top-Bump Press', require('../../../assets/shoulder/cross-body-top-bump-check.jpg')],
  ['Quick Outward Turn Check', require('../../../assets/shoulder/outward-turn-check.jpg')],
  ['Person lifting a water bottle straight forward with palm facing up', require('../../../assets/shoulder/palm-up-bottle-lift.jpeg')],
  ['Person holding a stick with elbows tucked, pushing forearm outward', require('../../../assets/shoulder/stick-assisted-outward-rotation.jpeg')],
  ['Person walking fingers up a wall to gently lift sore arm', require('../../../assets/shoulder/wall-finger-walk.jpeg')],
  ['Person raising arm out to the side from waist to overhead', require('../../../assets/shoulder/side-arm-raise.jpeg')],
  ['Person lowering arm slowly from shoulder height to their side', require('../../../assets/shoulder/slow-arm-lowering.jpeg')],
  ['Person holding a water bottle straight out at chest height with thumb up', require('../../../assets/shoulder/thumb-up-bottle-hold.jpeg')],
  ['Person raising one arm straight up overhead', require('../../../assets/shoulder/overhead-arm-raise.jpeg')],
  ['Person resting hand on opposite shoulder and lifting elbow gently', require('../../../assets/shoulder/opposite-shoulder-elbow-lift.jpeg')],
  ['Person pulling one arm horizontally across their chest', require('../../../assets/shoulder/cross-chest-arm-stretch.jpeg')],
  ['Person holding arm angled across chest comparing thumb down versus palm up', require('../../../assets/shoulder/thumb-down-palm-up-comparison.jpeg')],
  ['Person doing a gentle wall push-up and holding a light bag at their side', require('../../../assets/shoulder/wall-push-up-bag-hold.jpeg')],
  ['Person holding a smartphone with elbow straight, wrist flexed slightly down, and thumb pressing the screen', require('../../../assets/elbow/phone-hold.jpg')],
  ['Person resting forearm on a table and lifting a light water bottle upward with palm facing down', require('../../../assets/elbow/palm-down-bottle-lift.jpg')],
  ['Person pressing their middle finger upward against light resistance from their opposite hand', require('../../../assets/elbow/middle-finger-press.jpg')],
  ['Person holding arm straight and gently bending wrist downward with opposite hand', require('../../../assets/elbow/wrist-down-stretch.jpg')],
  ['Person holding elbow bent at 90 degrees and resisting gentle downward pressure on the back of the wrist', require('../../../assets/elbow/wrist-hold-strength.jpg')],
  ['Person resting forearm on a table palm-up and curling a light water bottle upward', require('../../../assets/elbow/palm-up-bottle-curl.jpg')],
  ['Gentle Self-Resisted Wrist and Forearm Check', require('../../../assets/elbow/self-resisted-wrist-forearm.jpg')],
  ['Person holding arm straight palm-up and gently pulling fingers downward with opposite hand', require('../../../assets/elbow/palm-up-wrist-stretch.jpg')],
  ['Sustained Elbow Flexion Nerve Check', require('../../../assets/elbow/elbow-flexion-nerve.jpg')],
  ['Person gently pressing the inner elbow and resisting a wrist curl with the opposite hand', require('../../../assets/elbow/inner-elbow-wrist-curl.jpg')],
  ['Gentle Medial Wrist Strength Check', require('../../../assets/elbow/medial-wrist-strength.jpg')],
  ['Person resting back of hand on a table palm-up and lifting thumb straight toward the ceiling against light opposite-finger resistance', require('../../../assets/wrist/thumb-lift-strength.jpg')],
  ['Person holding both hands raised overhead above head level for up to 60 seconds', require('../../../assets/wrist/hands-overhead.jpg')],
  ['Person pressing the backs of both hands together in front of chest with wrists flexed downward', require('../../../assets/wrist/reverse-prayer.jpg')],
  ['Person pressing gently with one fingertip on the thumb-side bony edge of the wrist', require('../../../assets/wrist/thumb-side-wrist-press.jpg')],
  ['Person with wrist straight and thumb pointing up resisting light fingertip pressure on the thumb', require('../../../assets/wrist/neutral-thumb-hold.jpg')],
  ['Person pressing opposite thumb steadily over the center of the palm-side wrist crease', require('../../../assets/wrist/palm-crease-press.jpg')],
  ['Person resisting outward abduction of the little finger in forearm pronation and supination', require('../../../assets/wrist/pinky-push-out.jpg')],
  ['Person with wrist flexed downward actively abducting the thumb against light fingertip resistance', require('../../../assets/wrist/bent-wrist-thumb-lift.jpg')],
  ['Person resting forearm on a table with thumb facing up and gently tilting the wrist downward toward the pinky side', require('../../../assets/wrist/wrist-tilt.jpg')],
  ['Person resisting outward abduction of the little finger in forearm pronation and supination to activate first dorsal compartment tendons', require('../../../assets/wrist/pinky-push-out-forearm-positions.jpg')],
]);

export function Movement({alt}: {alt:string}) {
  const image = movementImages.get(alt);
  if (image === undefined) return null;
  return <View style={styles.movement} accessible accessibilityRole="image" accessibilityLabel={alt}>
    <Image testID="movement-image" source={image} style={styles.movementImage} resizeMode="contain" accessible={false} />
  </View>;
}
const styles = StyleSheet.create({card:{backgroundColor:colors.surface,borderWidth:StyleSheet.hairlineWidth,borderColor:colors.divider,borderRadius:radii.card,padding:spacing.base},movement:{alignItems:'center',backgroundColor:colors.surface,borderRadius:radii.card,overflow:'hidden'},movementImage:{width:'100%',maxWidth:560,height:340}});
