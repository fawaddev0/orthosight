import { expect, test } from 'vitest'
import { assessmentContext } from './assessmentContext'
import type { DecisionNode } from './types'

test('keeps screening in history and every joint answer in the questionnaire', () => {
  const path: DecisionNode[] = [
    {id:'0200',type:'patient_profile',title:'Profile',fields:[]},
    {id:'1200',type:'screening',title:'Safety',redFlags:[]},
  ]
  const result = assessmentContext([
    {questionId:'0200:age',question:'Age?',answer:'40–60'},
    {questionId:'1200',question:'Safety?',answer:'None of these apply'},
    {questionId:'3100',question:'Can you raise your arm?',answer:'No, pain limits it'},
  ], [{questionId:'2410:1',question:'Activity causes pain?',answer:'0'}], path)
  expect(JSON.parse(result.patient_history)).toHaveLength(2)
  expect(result.questionnaire).toEqual([
    {question_id:'3100',question:'Can you raise your arm?',answer:'No, pain limits it'},
    {question_id:'2410:1',question:'Activity causes pain?',answer:'0'},
  ])
})
