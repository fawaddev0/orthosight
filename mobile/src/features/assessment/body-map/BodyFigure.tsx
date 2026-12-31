import { Fragment, useState } from 'react';
import { colors } from '../../../theme/tokens';
import Svg, { Circle, Image as SvgImage } from 'react-native-svg';

type Sex = 'male' | 'female';
type Side = 'left' | 'right';
type Region = 'shoulder' | 'elbow' | 'wrist' | 'neck';
type Props = { sex: Sex; view: 'front' | 'back'; selected?: { region: string; side?: Side }; enabled: string[]; disabled: boolean; onSelect: (region: Region, side?: Side) => void };
const figures = {
  male: {
    front: { image: require('../../../../assets/body-map/male_front.jpg'), width: 460, points: [[145,210],[315,210],[132,315],[328,315],[130,400],[325,400],[230,165]] },
    back: { image: require('../../../../assets/body-map/male_back.jpg'), width: 382, points: [[116,216],[276,216],[99,315],[300,315],[99,400],[296,400]] },
  },
  female: {
    front: { image: require('../../../../assets/body-map/female_front.jpg'), width: 412, points: [[137,208],[279,208],[126,310],[289,310],[118,400],[297,400]] },
    back: { image: require('../../../../assets/body-map/female_back.jpg'), width: 378, points: [[112,210],[266,210],[104,310],[274,310],[100,400],[278,400]] },
  },
} as const;
const regions: Region[] = ['shoulder', 'shoulder', 'elbow', 'elbow', 'wrist', 'wrist', 'neck'];

export function BodyFigure({ sex, view, selected, enabled, disabled, onSelect }: Props) {
  const figure = figures[sex][view];
  const [width, setWidth] = useState(0);
  const scale = Math.min(width / figure.width, 310 / 475);
  const hitRadius = scale > 0 ? Math.max(35, 22 / scale) : 35;
  return <Svg onLayout={event => setWidth(event.nativeEvent.layout.width)} width="100%" height={310} viewBox={`0 0 ${figure.width} 475`} accessibilityLabel={`${sex} body, ${view} view`}>
    <SvgImage href={figure.image} x={0} y={0} width={figure.width} height={768} />
    {figure.points.map(([x, y], index) => {
      const region = regions[index];
      if (!region || !enabled.includes(region)) return null;
      const side: Side | undefined = region === 'neck' ? undefined : (index % 2 === 0) === (view === 'back') ? 'left' : 'right';
      const active = selected?.region === region && selected.side === side;
      return <Fragment key={`${region}-${side}`}><Circle cx={x} cy={y} r={hitRadius} fill="transparent" accessible accessibilityLabel={`${side ? side + " " : ""}${region}${active ? ", selected" : ""}`} onPress={disabled ? undefined : () => onSelect(region, side)} /><Circle cx={x} cy={y} r={15} fill={active ? colors.primary : colors.surface} fillOpacity={active ? 0.9 : 0.5} stroke={colors.primary} strokeWidth={4} pointerEvents="none" /></Fragment>;
    })}
  </Svg>;
}
