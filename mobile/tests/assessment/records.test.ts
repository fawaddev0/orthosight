import { contextForPath, recordsFor } from '../../src/features/assessment/records';
import cases from '../fixtures/decision-cases.json';
import type { Node } from '../../src/api/contracts';

test('records selected profile labels and omits optional fields', () => {
  const node: Node = { id: '0200', type: 'patient_profile', title: 'Profile', nextNodeId: '0210', fields: [{ key: 'age', label: 'Age', required: true, inputType: 'single_select', options: [{value: 'a', label: 'Adult'}] }] };
  expect(recordsFor(node, {profile: {age: 'a'}}).answers[0]?.answer).toBe('Adult');
});
test('records questionnaire zero answers as strings', () => {
  const node: Node = {id:'2410', type:'questionnaire_eval', title:'FABQ', questionnaireId:'FABQ'};
  expect(recordsFor(node, {fabqAnswers:{1:0}}).questionnaires[0]?.answer).toBe('0');
});
test('records body region in initial history', () => {
  expect(recordsFor(cases.cases[0]!.response.node as Node, {value:'shoulder'}).answers[0]?.answer).toBe('Shoulder');
});

test('joint questions and self-tests remain complete questionnaire records', () => {
  for (const type of ['question', 'self_test'] as const) {
    const node: Node = {id:'3100', type, title:'Movement', questionText:'Can you raise your arm?', options:[{value:'no',label:'No, because of pain',nextNodeId:'3200'}]};
    const result = recordsFor(node, {value:'no'});
    expect(result.answers).toEqual([]);
    expect(result.questionnaires).toEqual([{question_id:'3100',question:'Can you raise your arm?',answer:'No, because of pain'}]);
  }
});

test('rebuilds complete context from saved requests, without duplicating history', () => {
  const profile: Node = {id:'0200',type:'patient_profile',title:'Profile',nextNodeId:'0210',fields:[{key:'age',label:'Age',required:true,inputType:'single_select',options:[{value:'adult',label:'Adult'}]}]};
  const question: Node = {id:'3100',type:'question',title:'Motion',questionText:'Can you raise your arm?',options:[{value:'no',label:'No',nextNodeId:'3200'}]};
  const context = contextForPath([{node:profile,request:{profile:{age:'adult'}}},{node:question,request:{value:'no'}}]);
  expect(JSON.parse(context.patient_history)).toEqual([{question_id:'0200:age',question:'Age',answer:'Adult'}]);
  expect(context.questionnaire).toEqual([{question_id:'3100',question:'Can you raise your arm?',answer:'No'}]);
  expect(() => contextForPath([{node:question}])).toThrow('Missing assessment answer');
});
