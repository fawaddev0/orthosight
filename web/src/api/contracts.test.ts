import {test,expect} from 'vitest';
import { parseDecisionResponse, parsePlan } from './validation';
import cases from '../test/fixtures/decision-cases.json';

test('accepts real root and rejects malformed responses', () => {
  expect(parseDecisionResponse(cases.cases[0]?.response).node.id).toBe('0100');
  expect(() => parseDecisionResponse({ node: { id: '1', type: 'unknown', title: '' } })).toThrow();
  expect(() => parseDecisionResponse(null)).toThrow();
});
test('rejects malformed display and result fields at the boundary', () => {
  const root = cases.cases[0]!.response;
  expect(() => parseDecisionResponse({...root, node:{...root.node, patientText:42}})).toThrow();
  expect(() => parseDecisionResponse({...root, node:{id:'4810', type:'diagnosis', title:'Result', primaryDiagnosis:'x', differentials:[], confidenceScore:1, nextSteps:'invalid'}})).toThrow();
  expect(() => parseDecisionResponse({...root, route:{sourceNodeId:3}})).toThrow();
});

test('validates exercise plan lists', () => {
  const plan = { exercises: ['Pendulum'], precautions: ['Avoid pain'], instructions: [] };
  expect(parsePlan(plan).precautions).toEqual(['Avoid pain']);
  expect(() => parsePlan({...plan, precautions: [3]})).toThrow();
});

test('accepts boolean risk flags in patient context', () => {
  const root = cases.cases[0]!.response;
  expect(parseDecisionResponse({...root, patientContext:{highFABQ:true, acuteOverload:false}}).patientContext.highFABQ).toBe(true);
});

test.each(['0200_shoulder'])('accepts shoulder intake node %s', (id) => {
  const fixture = cases.cases.find(item => item.response.node.id === id);
  expect(fixture).toBeDefined();
  const node = parseDecisionResponse(fixture!.response).node;
  expect(node.type).toBe('patient_profile');
  if (node.type !== 'patient_profile') throw new Error('Expected shoulder profile');
  expect(node.fields.every(field => field.required)).toBe(true);
  expect(node.fields.some(field => field.key === 'dominantHand' || field.key === 'sex')).toBe(false);
});

test.each(['4810_high', '4810_mod_low', '4840', '4850', '4870_anterior', '4870_posterior'])('offers exercise plans for shoulder outcome %s', async (id) => {
  const { canGeneratePlan } = await import('../features/assessment/ResultStep');
  expect(canGeneratePlan({ id, type: 'diagnosis', title: 'Plan', primaryDiagnosis: 'Plan', differentials: [], confidenceScore: 75, clinicalName: 'Conservative Home Program - Shoulder' })).toBe(true);
});
