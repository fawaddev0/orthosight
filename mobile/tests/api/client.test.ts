import { crossoverVideo, decision, exercisePlan } from '../../src/api/client';
import cases from '../fixtures/decision-cases.json';

afterEach(() => jest.restoreAllMocks());
test('posts to the configured decision endpoint', async () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({ok: true, json: async () => cases.cases[0]?.response} as Response);
  const result = await decision({});
  expect(result.node.id).toBe('0100');
  expect(fetchMock).toHaveBeenCalledWith('http://10.0.2.2:8000/api/decision-tree?includeNeck=true', expect.objectContaining({method: 'POST', body: '{}'}));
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
  expect(fetchMock).toHaveBeenCalledWith('http://10.0.2.2:8000/api/exercise-plan', expect.objectContaining({body:JSON.stringify(body)}));
});
test('rejects incompatible exercise recommendations', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({ok:true, json:async () => ({status:'ready', exercises:[{}]})} as Response);
  await expect(exercisePlan({diagnosis:{id:'4810', type:'diagnosis', title:'Result', primaryDiagnosis:'Result', differentials:[], confidenceScore:1}, patient_history:'', questionnaire:[]})).rejects.toThrow();
});

test('fetches a fresh mobile video URL and rejects unsafe responses', async () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce({ok:true, json:async () => ({url:'https://storage.example.com/video?token=abc'})} as Response).mockResolvedValueOnce({ok:true, json:async () => ({url:'http://example.com/video'})} as Response);
  await expect(crossoverVideo()).resolves.toBe('https://storage.example.com/video?token=abc');
  expect(fetchMock).toHaveBeenCalledWith('http://10.0.2.2:8000/api/v1/mobile/exercises/crossover-arm-stretch/video', expect.objectContaining({signal:expect.anything()}));
  await expect(crossoverVideo()).rejects.toThrow();
});
test('aborts video request when cancelled', async () => {
  const controller = new AbortController();
  jest.spyOn(globalThis, 'fetch').mockImplementation((_url, options) => new Promise((_resolve, reject) => {
    options?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
  }));
  const request = crossoverVideo(controller.signal);
  controller.abort();
  await expect(request).rejects.toThrow('aborted');
});
