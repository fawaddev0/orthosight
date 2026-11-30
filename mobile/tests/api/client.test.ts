import { decision, exercisePlan } from '../../src/api/client';
import cases from '../fixtures/decision-cases.json';

afterEach(() => jest.restoreAllMocks());
test('posts to the configured decision endpoint', async () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({ok: true, json: async () => cases.cases[0]?.response} as Response);
  const result = await decision({});
  expect(result.node.id).toBe('0100');
  expect(fetchMock).toHaveBeenCalledWith('https://orthosight.vercel.app/api/decision-tree', expect.objectContaining({method: 'POST', body: '{}'}));
});
test('rejects server errors and invalid responses', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce({ok: false} as Response).mockResolvedValueOnce({ok: true, json: async () => ({})} as Response);
  await expect(decision({})).rejects.toThrow();
  await expect(decision({})).rejects.toThrow();
});
test('posts full diagnosis and history to exercise endpoint', async () => {
  const response = {condition_id:'shoulder', status:'ready', exercises:[]};
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({ok:true, json:async () => response} as Response);
  const diagnosis = {id:'4810', type:'diagnosis' as const, title:'Result', primaryDiagnosis:'Result', differentials:['other'], confidenceScore:0.8};
  const body = {diagnosis, patient_history:'Age: Adult', questionnaire:[{question_id:'1', question:'Pain?', answer:'0'}]};
  await expect(exercisePlan(body)).resolves.toEqual(response);
  expect(fetchMock).toHaveBeenCalledWith('https://orthosight.vercel.app/api/exercise-plan', expect.objectContaining({body:JSON.stringify(body)}));
});
test('rejects incompatible exercise recommendations', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({ok:true, json:async () => ({status:'ready', exercises:[{}]})} as Response);
  await expect(exercisePlan({diagnosis:{id:'4810', type:'diagnosis', title:'Result', primaryDiagnosis:'Result', differentials:[], confidenceScore:1}, patient_history:'', questionnaire:[]})).rejects.toThrow();
});
