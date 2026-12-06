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
