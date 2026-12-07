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

test('validates precaution records while retaining legacy plan responses', () => {
  const plan = { condition_id: '4810', status: 'ready', exercises: [] };
  const precaution = { text: 'Avoid weights.', source_section_id: 's1', source_book: 'book', source_page_start: 1, source_page_end: 1, evidence_quote: 'Avoid weights.' };
  expect(parsePlan(plan).condition_id).toBe('4810');
  expect(parsePlan({ ...plan, precautions: [precaution] }).precautions).toHaveLength(1);
  expect(() => parsePlan({ ...plan, precautions: [{ ...precaution, evidence_quote: 3 }] })).toThrow();
  expect(() => parsePlan({ ...plan, precautions: 'invalid' })).toThrow();
});

test('accepts boolean risk flags in patient context', () => {
  const root = cases.cases[0]!.response;
  expect(parseDecisionResponse({...root, patientContext:{highFABQ:true, acuteOverload:false}}).patientContext.highFABQ).toBe(true);
});
