import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { Button } from '../../src/components/ui/Button';
import { AppText } from '../../src/components/ui/AppText';
import { FontFallbackContext } from '../../src/theme/FontContext';

test('busy button retains its label, dimensions and accessible state', async () => {
  const view = await render(<Button label="Continue" variant="primary" onPress={() => undefined} />);
  const initialStyle = StyleSheet.flatten(screen.getByRole('button', {name:'Continue'}).props.style);
  await view.rerender(<Button label="Continue" variant="primary" busy onPress={() => undefined} />);
  const button = screen.getByRole('button', {name:'Continue'});
  expect(button.props.accessibilityState).toEqual(expect.objectContaining({busy:true, disabled:true}));
  expect(screen.getByText('Continue')).toBeTruthy();
  expect(screen.getByLabelText('Loading')).toBeTruthy();
  expect(StyleSheet.flatten(button.props.style).minHeight).toBe(initialStyle.minHeight);
});

test('font fallback removes the bundled font family', async () => {
  const view = await render(<FontFallbackContext.Provider value={false}><AppText>Example</AppText></FontFallbackContext.Provider>);
  expect(StyleSheet.flatten(screen.getByText('Example').props.style).fontFamily).toBe('Inter-Regular');
  await view.rerender(<FontFallbackContext.Provider value><AppText>Example</AppText></FontFallbackContext.Provider>);
  expect(StyleSheet.flatten(screen.getByText('Example').props.style).fontFamily).toBeUndefined();
});
