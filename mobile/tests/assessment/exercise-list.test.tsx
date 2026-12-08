import { fireEvent, render, screen } from '@testing-library/react-native';
import { ExerciseList } from '../../src/features/assessment/ExerciseList';
import type { Plan } from '../../src/api/contracts';

const exercise: Plan['exercises'][number] = {name:'Pendulum', sets:2, reps:10, instructions:'Move gently', source_book:'Source', source_section_id:'one', source_page_start:2, source_page_end:2, evidence_quote:'Evidence'};
test('shows the website dosage and disables unavailable exercises', async () => {
  const play = jest.fn();
  await render(<ExerciseList exercises={[exercise, {...exercise, name:' Crossover Arm Stretch ', sets:null, reps:null}]} onPlay={play} />);
  expect(screen.getByText('10 reps · 2 sets')).toBeTruthy();
  expect(screen.getByText('Reps not specified · Sets not specified')).toBeTruthy();
  expect(screen.getByRole('button', {name:'Play Pendulum'}).props.accessibilityState.disabled).toBe(true);
  await fireEvent.press(screen.getByRole('button', {name:'Play Crossover Arm Stretch'}));
  expect(play).toHaveBeenCalledTimes(1);
});
test('uses singular dosage and disables crossover without a handler', async () => {
  await render(<ExerciseList exercises={[{...exercise, name:'Crossover Arm Stretch', sets:1, reps:1}]} />);
  expect(screen.getByText('1 rep · 1 set')).toBeTruthy();
  expect(screen.getByRole('button', {name:'Play Crossover Arm Stretch'}).props.accessibilityState.disabled).toBe(true);
});
