import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import Index from '../../src/app/index';
import { useAssessment } from '../../src/features/assessment/useAssessment';
import type { Node } from '../../src/api/contracts';
import cases from '../fixtures/decision-cases.json';
jest.mock('../../src/features/assessment/useAssessment');
jest.mock('../../src/features/assessment/AssessmentProvider', () => ({ useAssessmentContext: () => jest.requireMock<typeof import('../../src/features/assessment/useAssessment')>('../../src/features/assessment/useAssessment').useAssessment() }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() }, useFocusEffect: (callback: () => void) => { const React = jest.requireActual<typeof import('react')>('react'); React.useEffect(callback, [callback]); } }));
jest.mock('../../src/features/assessment/body-map/BodyFigure', () => ({ BodyFigure: ({ onSelect, sex, view }: { onSelect: (region: string, side: string) => void; sex: string; view: string }) => { const ReactNative = jest.requireActual<typeof import('react-native')>('react-native'); return <><ReactNative.Text>{sex} {view} model</ReactNative.Text><ReactNative.Pressable accessibilityRole="button" accessibilityLabel="right shoulder" onPress={() => onSelect('shoulder', 'right')} /></>; } }));
jest.mock('react-native-safe-area-context', () => { const ReactNative = jest.requireActual<typeof import('react-native')>('react-native'); return {SafeAreaView: ReactNative.View}; });
const profileNode: Node = {id:'0210', type:'patient_profile', title:'History', nextNodeId:'0800', fields:[{key:'healthHistory', label:'Health history', required:true, inputType:'multi_select', options:[{value:'none', label:'None'}, {value:'diabetes', label:'Diabetes'}]}]};
const initial = {step:{node:profileNode, context:{}, answers:[], questionnaires:[]}, history:[], draft:{profile:{},flags:[],ratings:{}}, plan:null, saved:null, hydrating:false, busy:false, error:null, storageError:false, saveError:null, canRetry:false, retry:jest.fn(), retrySave:jest.fn(), start:jest.fn(), recoverStorage:jest.fn(), resume:jest.fn(), advance:jest.fn(), back:jest.fn(), setDraft:jest.fn(), loadPlan:jest.fn()};
test('requires a profile answer and keeps none exclusive', async () => {
  const setDraft = jest.fn();
  jest.mocked(useAssessment).mockReturnValue({...initial, setDraft});
  const view = await render(<Index/>);
  expect(screen.getByRole('button', {name:'Continue'}).props.accessibilityState.disabled).toBe(true);
  await fireEvent.press(screen.getByRole('checkbox', {name:'None'}));
  expect(setDraft).toHaveBeenCalledWith({profile:{healthHistory:['none']}, flags:[], ratings:{}});
  jest.mocked(useAssessment).mockReturnValue({...initial, setDraft, draft:{...initial.draft, profile:{healthHistory:['none']}}});
  await view.rerender(<Index/>);
  await fireEvent.press(screen.getByRole('checkbox', {name:'Diabetes'}));
  expect(setDraft).toHaveBeenLastCalledWith({profile:{healthHistory:['diabetes']}, flags:[], ratings:{}});
});
test('shows loading in the continue button while submitting', async () => {
  jest.mocked(useAssessment).mockReturnValue({...initial, draft:{...initial.draft, profile:{healthHistory:['none']}}});
  const view = await render(<Index/>);
  await fireEvent.press(screen.getByRole('button', {name:'Continue'}));
  jest.mocked(useAssessment).mockReturnValue({...initial, busy:true, draft:{...initial.draft, profile:{healthHistory:['none']}}});
  await view.rerender(<Index/>);
  expect(screen.getByRole('button', {name:'Continue'}).props.accessibilityState.busy).toBe(true);
  expect(screen.getByLabelText('Loading')).toBeTruthy();
});
test('shows loading on the chosen body area', async () => {
  const node = cases.cases[0]!.response.node as Node;
  const step = {...initial.step, node};
  jest.mocked(useAssessment).mockReturnValue({...initial, step});
  const view = await render(<Index/>);
  expect(screen.getByRole('button', {name:'Continue'}).props.accessibilityState.disabled).toBe(true);
  await fireEvent.press(screen.getByRole('radio', {name:'Female'}));
  await fireEvent.press(screen.getByRole('button', {name:'right shoulder'}));
  await fireEvent.press(screen.getByRole('button', {name:'Continue'}));
  expect(initial.setDraft).toHaveBeenCalledWith({profile:{sex:'female', affectedSide:'right'}, flags:[], ratings:{}, bodyMapProfile:true});
  expect(initial.advance).toHaveBeenCalledWith({value:'shoulder'});
  jest.mocked(useAssessment).mockReturnValue({...initial, step, busy:true});
  await view.rerender(<Index/>);
  expect(screen.getByRole('button', {name:'Continue'}).props.accessibilityState.disabled).toBe(true);
});

test('shows yes and no for dominant arm without the one-of-them option', async () => {
  const node: Node = {id:'0200', type:'patient_profile', title:'About You', nextNodeId:'0210', fields:[{key:'dominantHand', label:'Is this your dominant arm?', required:false, inputType:'single_select', options:[{value:'yes', label:'Yes'}, {value:'no', label:'No'}, {value:'one_of_them', label:'One of them is'}]}]};
  jest.mocked(useAssessment).mockReturnValue({...initial, step:{...initial.step, node}});
  await render(<Index/>);
  expect(screen.getByRole('radio', {name:'Yes'})).toBeTruthy();
  expect(screen.getByRole('radio', {name:'No'})).toBeTruthy();
  expect(screen.queryByRole('radio', {name:'One of them is'})).toBeNull();
});
test('does not ask again for sex and side selected on the figure', async () => {
  const node: Node = {id:'0200', type:'patient_profile', title:'About You', nextNodeId:'0210', fields:[
    {key:'sex', label:'Biological sex', required:true, inputType:'single_select', options:[{value:'female', label:'Female'}, {value:'male', label:'Male'}]},
    {key:'affectedSide', label:'Which side hurts?', required:true, inputType:'single_select', options:[{value:'left', label:'Left'}, {value:'right', label:'Right'}, {value:'both', label:'Both sides'}]},
    {key:'ageGroup', label:'Age group', required:true, inputType:'single_select', options:[{value:'30_to_39', label:'30 to 39'}]},
  ]};
  const advance = jest.fn();
  jest.mocked(useAssessment).mockReturnValue({...initial, advance, step:{...initial.step, node}, draft:{...initial.draft, profile:{sex:'female', affectedSide:'right'}, bodyMapProfile:true}});
  const view = await render(<Index />);
  expect(screen.queryByText('Biological sex')).toBeNull();
  expect(screen.queryByText('Which side hurts?')).toBeNull();
  await fireEvent.press(screen.getByRole('radio', {name:'30 to 39'}));
  expect(initial.setDraft).toHaveBeenCalledWith(expect.objectContaining({profile:{sex:'female', affectedSide:'right', ageGroup:'30_to_39'}}));
  await view.unmount();
});

test('shows male front model by default and switches to female', async () => {
  const node = cases.cases[0]!.response.node as Node;
  jest.mocked(useAssessment).mockReturnValue({...initial, step:{...initial.step, node}});
  await render(<Index />);
  expect(screen.getByRole('radio', {name:'Male'}).props.accessibilityState.checked).toBe(true);
  expect(screen.getByText('male front model')).toBeTruthy();
  expect(screen.queryByRole('button', {name:'Front'})).toBeNull();
  expect(screen.queryByRole('button', {name:'Back'})).toBeNull();
  expect(screen.queryByText('Biological sex')).toBeNull();
  expect(screen.queryByText('This helps tailor the assessment.')).toBeNull();
  await fireEvent.press(screen.getByRole('button', {name:'right shoulder'}));
  await fireEvent.press(screen.getByRole('button', {name:'Continue'}));
  expect(initial.setDraft).toHaveBeenLastCalledWith({profile:{sex:'male', affectedSide:'right'}, flags:[], ratings:{}, bodyMapProfile:true});
  await fireEvent.press(screen.getByRole('radio', {name:'Female'}));
  expect(screen.getByText('female front model')).toBeTruthy();
});
test('shows movement instructions and safety cue after the question', async () => {
  const node: Node = {id:'E3250', type:'self_test', title:'Movement check', questionText:'Does this hurt?', patientText:'1. Raise your arm.\n2. Stop if needed.', safetyCue:'Stop for sharp pain.', options:[{value:'1', label:'Yes', nextNodeId:'E3950'}, {value:'2', label:'No', nextNodeId:'E3400'}]};
  jest.mocked(useAssessment).mockReturnValue({...initial, step:{...initial.step, node}});
  await render(<Index />);
  expect(screen.getByText('1. Raise your arm.\n2. Stop if needed.')).toBeTruthy();
  expect(screen.getByText('Stop for sharp pain.')).toBeTruthy();
});

test.each([
  ['E4810', 'Outer Elbow Tendon Strain (Tennis Elbow)'],
  ['E4820', "Inner Elbow Tendon Strain (Golfer's Elbow)"],
  ['E4830', 'Mild General Elbow Strain'],
  ['E4920', 'In-Person Physiotherapy Assessment Needed'],
  ['W4820', "Thumb-Side Wrist Tendon Strain (De Quervain's)"],
  ['W4854', 'Carpal Tunnel Syndrome (Mild Intermittent)'],
  ['W4920', 'In-Person Wrist Physiotherapy Assessment Needed'],
])('shows the written guidance for %s', async (id, title) => {
  const node: Node = {
    id, title, type: 'diagnosis', patientTitle: title, primaryDiagnosis: 'Your elbow assessment is complete.',
    differentials: [], confidenceScore: 80, nextSteps: ['Follow these next steps.'],
  };
  jest.mocked(useAssessment).mockReturnValue({...initial, step:{...initial.step, node}});
  await render(<Index />);
  expect(screen.getByRole('header', {name: title})).toBeTruthy();
  expect(screen.getByText('✓ Follow these next steps.')).toBeTruthy();
});
