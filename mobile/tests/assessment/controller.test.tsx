import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useAssessment } from '../../src/features/assessment/useAssessment';
import { decision } from '../../src/api/client';
import { deleteSnapshot, loadSnapshot, saveSnapshot } from '../../src/storage/repository';
import cases from '../fixtures/decision-cases.json';
import type { DecisionResponse } from '../../src/api/contracts';
jest.mock('../../src/api/client', () => ({apiBase:'https://orthosight.vercel.app/api', decision:jest.fn(), exercisePlan:jest.fn()}));
jest.mock('../../src/storage/repository', () => ({loadSnapshot:jest.fn(), saveSnapshot:jest.fn(), deleteSnapshot:jest.fn(), discardUnavailableSnapshot:jest.fn(), emptyDraft:() => ({profile:{}, flags:[], ratings:{}})}));
const first = cases.cases[0]!.response as DecisionResponse;
beforeEach(() => {jest.clearAllMocks(); jest.mocked(loadSnapshot).mockResolvedValue(null); jest.mocked(saveSnapshot).mockResolvedValue(); jest.mocked(deleteSnapshot).mockResolvedValue(); jest.mocked(decision).mockResolvedValue(first);});
test('loads root after storage hydration and saves it', async () => {
  const {result} = await renderHook(() => useAssessment());
  await waitFor(() => expect(result.current.step?.node.id).toBe('0100'));
  expect(decision).toHaveBeenCalledWith({});
  expect(saveSnapshot).toHaveBeenCalled();
});
test('logs the underlying error when assessment startup fails', async () => {
  const error = new Error('network unavailable');
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.mocked(decision).mockRejectedValueOnce(error);
  const {result} = await renderHook(() => useAssessment());
  await waitFor(() => expect(result.current.error).toBeTruthy());
  expect(log).toHaveBeenCalledWith('Could not start assessment:', error);
  log.mockRestore();
});
test('keeps current step and draft after failed submission', async () => {
  const {result} = await renderHook(() => useAssessment());
  await waitFor(() => expect(result.current.step?.node.id).toBe('0100'));
  await act(() => result.current.setDraft({profile:{}, flags:['draft'], ratings:{}}));
  jest.mocked(decision).mockRejectedValueOnce(new Error('offline'));
  await act(async () => {await result.current.advance({value:'shoulder'});});
  expect(result.current.step?.node.id).toBe('0100');
  expect(result.current.draft.flags).toEqual(['draft']);
  expect(result.current.error).toBeTruthy();
});
test('restores saved drafts offline and validates before advancing', async () => {
  const saved = {version:1 as const, origin:'https://orthosight.vercel.app/api', step:{node:first.node, context:first.patientContext, answers:[], questionnaires:[]}, history:[], draft:{profile:{}, flags:['draft'], ratings:{}}, plan:null};
  jest.mocked(loadSnapshot).mockResolvedValue(saved);
  const {result} = await renderHook(() => useAssessment());
  await waitFor(() => expect(result.current.saved).not.toBeNull());
  await act(async () => {await result.current.resume();});
  expect(result.current.step?.node.id).toBe('0100');
  expect(result.current.draft.flags).toEqual(['draft']);
  expect(decision).not.toHaveBeenCalled();
  jest.mocked(decision).mockRejectedValueOnce(new Error('offline'));
  await act(async () => {await result.current.advance({value:'shoulder'});});
  expect(decision).toHaveBeenCalledTimes(1);
  expect(decision).toHaveBeenCalledWith({});
  expect(result.current.step?.node.id).toBe('0100');
  expect(result.current.draft.flags).toEqual(['draft']);
});
test('offers explicit recovery when saved storage cannot be read', async () => {
  jest.mocked(loadSnapshot).mockRejectedValueOnce(new Error('lost key'));
  const {result} = await renderHook(() => useAssessment());
  await waitFor(() => expect(result.current.storageError).toBe(true));
  expect(decision).not.toHaveBeenCalled();
});
test('blocks advancement when the saved path changed', async () => {
  const saved = {version:1 as const, origin:'https://orthosight.vercel.app/api', step:{node:first.node, context:first.patientContext, answers:[], questionnaires:[]}, history:[], draft:{profile:{}, flags:[], ratings:{}}, plan:null};
  jest.mocked(loadSnapshot).mockResolvedValue(saved);
  jest.mocked(decision).mockResolvedValue({...first, node:{...first.node, title:'Changed assessment'}});
  const {result} = await renderHook(() => useAssessment());
  await waitFor(() => expect(result.current.saved).not.toBeNull());
  await act(async () => {await result.current.resume();});
  await act(async () => {await result.current.advance({value:'shoulder'});});
  expect(decision).toHaveBeenCalledTimes(1);
  expect(result.current.step?.node.id).toBe('0100');
  expect(result.current.error).toMatch(/verify saved progress/);
});
test('ignores a decision response that arrives after restart', async () => {
  const {result} = await renderHook(() => useAssessment());
  await waitFor(() => expect(result.current.step?.node.id).toBe('0100'));
  let resolveRequest: (value: DecisionResponse) => void = () => {};
  jest.mocked(decision).mockImplementationOnce(() => new Promise(resolve => {resolveRequest = resolve;})).mockResolvedValueOnce(first);
  let pending: Promise<void> = Promise.resolve();
  await act(() => {pending = result.current.advance({value:'shoulder'});});
  await act(async () => {await result.current.start();});
  await act(async () => {resolveRequest({...first, nextNode:{...first.node, id:'old'}}); await pending;});
  expect(result.current.step?.node.id).toBe('0100');
  expect(result.current.history).toHaveLength(0);
});
test('ignores a saved assessment loaded after starting over', async () => {
  const saved = {version:1 as const, origin:'https://orthosight.vercel.app/api', step:{node:first.node, context:first.patientContext, answers:[], questionnaires:[]}, history:[], draft:{profile:{}, flags:[], ratings:{}}, plan:null};
  let resolveLoad: (value: typeof saved) => void = () => {};
  jest.mocked(loadSnapshot).mockImplementationOnce(() => new Promise(resolve => {resolveLoad = resolve;}));
  const {result} = await renderHook(() => useAssessment());
  await act(async () => {await result.current.start();});
  await act(async () => {resolveLoad(saved);});
  expect(result.current.step?.node.id).toBe('0100');
  expect(result.current.saved).toBeNull();
});
test('carries figure sex and side through both body-map steps without sending them early', async () => {
  const rootResponse = cases.cases[1]!.response as DecisionResponse;
  if (!rootResponse.nextNode) throw new Error('Missing detail fixture');
  const profile = {id:'0200', type:'patient_profile' as const, title:'About You', nextNodeId:'0210', fields:[]};
  const detailResponse: DecisionResponse = {...rootResponse, node:rootResponse.nextNode, nextNode:profile, patientContext:{primaryRegion:'shoulder', painSubRegion:'front_shoulder'}};
  const {result} = await renderHook(() => useAssessment());
  await waitFor(() => expect(result.current.step?.node.id).toBe('0100'));
  await act(() => result.current.setDraft({profile:{sex:'female', affectedSide:'left'}, flags:[], ratings:{}, bodyMapProfile:true}));
  jest.mocked(decision).mockResolvedValueOnce(rootResponse).mockResolvedValueOnce(detailResponse);
  await act(async () => {await result.current.advance({value:'shoulder'});});
  expect(result.current.draft.profile).toEqual({sex:'female', affectedSide:'left'});
  await act(async () => {await result.current.advance({value:'front_shoulder'});});
  expect(result.current.step?.node.id).toBe('0200');
  expect(result.current.draft.profile).toEqual({sex:'female', affectedSide:'left'});
  expect(decision).toHaveBeenLastCalledWith(expect.objectContaining({patientContext:{primaryRegion:'shoulder'}}));
});

test('preserves shoulder side when returning to the shoulder detail and advancing again', async () => {
  const rootResponse = cases.cases[1]!.response as DecisionResponse;
  if (!rootResponse.nextNode) throw new Error('Missing detail fixture');
  const profile = {id:'0200_shoulder', type:'patient_profile' as const, title:'Your Shoulder Symptoms', nextNodeId:'0300', fields:[]};
  const detailResponse: DecisionResponse = {...rootResponse, node:rootResponse.nextNode, nextNode:profile};
  const {result} = await renderHook(() => useAssessment());
  await waitFor(() => expect(result.current.step?.node.id).toBe('0100'));
  await act(() => result.current.setDraft({profile:{sex:'female', affectedSide:'left'}, flags:[], ratings:{}, bodyMapProfile:true}));
  jest.mocked(decision).mockResolvedValueOnce(rootResponse).mockResolvedValue(detailResponse);
  await act(async () => {await result.current.advance({value:'shoulder'});});
  await act(async () => {await result.current.advance({value:'front_shoulder'});});
  expect(result.current.draft.profile.affectedSide).toBe('left');
  await act(() => result.current.back());
  await act(async () => {await result.current.advance({value:'front_shoulder'});});
  expect(result.current.draft.profile.affectedSide).toBe('left');
  expect(result.current.draft.bodyMapProfile).toBe(true);
});

test.each(['3000', '3500', '3700'])('advances directly to shoulder track %s', async (target) => {
  const entry = {id:'400', type:'diagnosis' as const, title:'Continue', primaryDiagnosis:'Continue', differentials:[], confidenceScore:100, handoff:{nextLayer:'2', nextNodeId:'2000'}};
  const track = {id:target, type: target === '3700' ? 'question' as const : 'self_test' as const, title:'Shoulder check', questionText:'How does this feel?', options:[]};
  const initial = {...first, node:entry, nextNode:track};
  jest.mocked(decision).mockResolvedValueOnce(initial).mockResolvedValueOnce(initial);
  const {result} = await renderHook(() => useAssessment());
  await waitFor(() => expect(result.current.step?.node.id).toBe('400'));
  await act(async () => {await result.current.advance({});});
  expect(result.current.step?.node.id).toBe(target);
});

test.each([['E220', '1', 'E3000'], ['E240', '2', 'E3500'], ['W240', '2', 'W3500'], ['W212', '2', 'W3814']])(
  'opens the self-test directly from %s',
  async (triageId, answer, testId) => {
    const triage: DecisionResponse['node'] = {
      id: triageId, type: 'question', title: 'Symptom check', questionText: 'What symptoms do you notice?',
      options: [{value: answer, label: 'Continue to movement check', nextNodeId: testId}],
    };
    const selfTest: DecisionResponse['node'] = {
      id: testId, type: 'self_test', title: 'Movement check', questionText: 'Does this cause pain?',
      options: [],
    };
    jest.mocked(decision).mockResolvedValueOnce({...first, node: triage})
      .mockResolvedValueOnce({...first, node: triage, nextNode: selfTest});
    const {result} = await renderHook(() => useAssessment());
    await waitFor(() => expect(result.current.step?.node.id).toBe(triageId));
    await act(async () => { await result.current.advance({value: answer}); });
    expect(result.current.step?.node).toEqual(selfTest);
    expect(decision).toHaveBeenCalledTimes(2);
    await act(() => result.current.back());
    expect(result.current.step?.node.id).toBe(triageId);
  },
);
