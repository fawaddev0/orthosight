import { render } from '@testing-library/react-native';
import { ExerciseList } from '../../src/features/assessment/ExerciseList';
import type { Plan } from '../../src/api/contracts';

test('shows numbered exercises and only available dosage', async () => {
  const exercises: Plan['exercises'] = [
    {name:'Pendulum', sets:2, reps:10, instructions:'Move gently', source_book:'Source', source_section_id:'one', source_page_start:2, source_page_end:2, evidence_quote:'Evidence'},
    {name:'Stretch', sets:null, reps:null, instructions:'Hold', source_book:'Source', source_section_id:'two', source_page_start:3, source_page_end:3, evidence_quote:'Quote'},
    {name:'Rotation', sets:null, reps:5, instructions:'Turn', source_book:'Source', source_section_id:'three', source_page_start:4, source_page_end:4, evidence_quote:'Quote'},
  ];
  const screen = await render(<ExerciseList exercises={exercises} />);
  expect(screen.getByText('1. Pendulum — 2 sets of 10 reps')).toBeTruthy();
  expect(screen.getByText('2. Stretch')).toBeTruthy();
  expect(screen.getByText('3. Rotation — 5 reps')).toBeTruthy();
  expect(screen.queryByText('Move gently')).toBeNull();
  expect(screen.queryByText('Evidence')).toBeNull();
});
