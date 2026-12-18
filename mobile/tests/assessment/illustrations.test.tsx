import { render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { Movement } from '../../src/features/assessment/Illustrations';

test.each([
  'Overhead Lift Check (Alone vs. Helped)',
  'Outward Turn Check (Stick at Your Side)',
  'Cross-Body Hug & Top-Bump Press',
  'Quick Outward Turn Check',
])('renders current shoulder movement %s', async (description) => {
  const screen = await render(<Movement alt={description} />);
  expect(screen.getByRole('image', {name: description})).toBeTruthy();
});

test('self-test image has a bounded height and preserves its proportions', async () => {
  const screen = await render(<Movement alt="Person raising one arm straight up overhead" />);
  const image = screen.getByTestId('movement-image');
  const style = StyleSheet.flatten(image.props.style);
  expect(style.width).toBe('100%');
  expect(style.height).toBeGreaterThan(0);
  expect(style.height).toBeLessThanOrEqual(340);
  expect(image.props.resizeMode).toBe('contain');
});


test('image description remains accessible without a visible caption', async () => {
  const description = 'Person raising one arm straight up overhead';
  const screen = await render(<Movement alt={description} />);
  expect(screen.getByRole('image', {name: description})).toBeTruthy();
  expect(screen.queryByText(description)).toBeNull();
});

jest.mock('../../assets/shoulder/thumb-up-bottle-hold.jpeg', () => 101);
jest.mock('../../assets/shoulder/palm-up-bottle-lift.jpeg', () => 106);
jest.mock('../../assets/shoulder/cross-chest-arm-stretch.jpeg', () => 109);
jest.mock('../../assets/shoulder/thumb-down-palm-up-comparison.jpeg', () => 110);
jest.mock('../../assets/shoulder/wall-push-up-bag-hold.jpeg', () => 111);

test.each([
  ['Person holding a water bottle straight out at chest height with thumb up', 101],
  ['Person lifting a water bottle straight forward with palm facing up', 106],
  ['Person pulling one arm horizontally across their chest', 109],
  ['Person holding arm angled across chest comparing thumb down versus palm up', 110],
  ['Person doing a gentle wall push-up and holding a light bag at their side', 111],
])('uses the correct illustration for %s', async (description, expectedImage) => {
  const screen = await render(<Movement alt={description} />);
  expect(screen.getByTestId('movement-image').props.source).toBe(expectedImage);
});

test('shows no illustration when no matching image exists', async () => {
  const screen = await render(<Movement alt="Unmapped self-test" />);
  expect(screen.queryByRole('image')).toBeNull();
});


test.each([
  'Person holding a smartphone with elbow straight, wrist flexed slightly down, and thumb pressing the screen',
  'Person resting forearm on a table and lifting a light water bottle upward with palm facing down',
  'Person pressing their middle finger upward against light resistance from their opposite hand',
  'Person holding arm straight and gently bending wrist downward with opposite hand',
  'Person holding elbow bent at 90 degrees and resisting gentle downward pressure on the back of the wrist',
  'Person resting forearm on a table palm-up and curling a light water bottle upward',
  'Gentle Self-Resisted Wrist and Forearm Check',
  'Person holding arm straight palm-up and gently pulling fingers downward with opposite hand',
  'Sustained Elbow Flexion Nerve Check',
  'Person gently pressing the inner elbow and resisting a wrist curl with the opposite hand',
  'Gentle Medial Wrist Strength Check',
])('renders an accessible elbow illustration for %s', async (description) => {
  const screen = await render(<Movement alt={description} />);
  expect(screen.getByRole('image', {name: description})).toBeTruthy();
  expect(screen.getByTestId('movement-image').props.source).toBeTruthy();
});

jest.mock('../../assets/wrist/thumb-lift-strength.jpg', () => 201);
jest.mock('../../assets/wrist/hands-overhead.jpg', () => 202);
jest.mock('../../assets/wrist/reverse-prayer.jpg', () => 203);
jest.mock('../../assets/wrist/thumb-side-wrist-press.jpg', () => 204);
jest.mock('../../assets/wrist/neutral-thumb-hold.jpg', () => 205);
jest.mock('../../assets/wrist/palm-crease-press.jpg', () => 206);
jest.mock('../../assets/wrist/pinky-push-out.jpg', () => 207);
jest.mock('../../assets/wrist/bent-wrist-thumb-lift.jpg', () => 208);
jest.mock('../../assets/wrist/wrist-tilt.jpg', () => 209);
jest.mock('../../assets/wrist/pinky-push-out-forearm-positions.jpg', () => 210);

test.each([
  ['Person resting back of hand on a table palm-up and lifting thumb straight toward the ceiling against light opposite-finger resistance', 201],
  ['Person holding both hands raised overhead above head level for up to 60 seconds', 202],
  ['Person pressing the backs of both hands together in front of chest with wrists flexed downward', 203],
  ['Person pressing gently with one fingertip on the thumb-side bony edge of the wrist', 204],
  ['Person with wrist straight and thumb pointing up resisting light fingertip pressure on the thumb', 205],
  ['Person pressing opposite thumb steadily over the center of the palm-side wrist crease', 206],
  ['Person resisting outward abduction of the little finger in forearm pronation and supination', 207],
  ['Person with wrist flexed downward actively abducting the thumb against light fingertip resistance', 208],
  ['Person resting forearm on a table with thumb facing up and gently tilting the wrist downward toward the pinky side', 209],
  ['Person resisting outward abduction of the little finger in forearm pronation and supination to activate first dorsal compartment tendons', 210],
])('renders the matching wrist illustration for %s', async (description, expectedImage) => {
  const screen = await render(<Movement alt={description} />);
  expect(screen.getByRole('image', {name: description})).toBeTruthy();
  expect(screen.getByTestId('movement-image').props.source).toBe(expectedImage);
});
