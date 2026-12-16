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
