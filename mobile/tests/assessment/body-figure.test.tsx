import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { BodyFigure } from '../../src/features/assessment/body-map/BodyFigure';

test('markers report anatomical side on both views', async () => {
  const onSelect = jest.fn();
  const props = {sex:'female' as const, enabled:['shoulder', 'elbow', 'wrist'], disabled:false, onSelect};
  const component = await render(<BodyFigure {...props} view="front" />);
  await fireEvent.press(screen.getByLabelText('right shoulder'));
  expect(onSelect).toHaveBeenLastCalledWith('shoulder', 'right');
  await component.rerender(<BodyFigure {...props} view="back" />);
  await fireEvent.press(screen.getByLabelText('left shoulder'));
  expect(onSelect).toHaveBeenLastCalledWith('shoulder', 'left');
});


test('hotspot touch diameter stays at least 44 units on a narrow figure', async () => {
  await render(<BodyFigure sex="male" view="front" enabled={['shoulder']} disabled={false} onSelect={() => undefined} />);
  await fireEvent(screen.getByLabelText('male body, front view'), 'layout', {nativeEvent:{layout:{width:200,height:310}}});
  const marker = screen.getByLabelText('right shoulder');
  const scale = 200 / 460;
  expect(Number(marker.props.r) * 2 * scale).toBeGreaterThanOrEqual(44);
});

test('the neck marker selects the neck without assigning an anatomical side', async () => {
  const onSelect = jest.fn();
  await render(<BodyFigure sex="male" view="front" enabled={['neck']} disabled={false} onSelect={onSelect} />);
  await fireEvent.press(screen.getByLabelText('neck'));
  expect(onSelect).toHaveBeenCalledWith('neck', undefined);
});
