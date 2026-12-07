import type { DecisionNode } from './types'

export interface AnswerRecord { questionId: string; question: string; answer: string }

/** Preserve exact answers on the active path; never synthesize a patient summary. */
export function assessmentContext(answers: AnswerRecord[], questionnaires: AnswerRecord[], path: DecisionNode[]) {
  const historyNodes = new Set(path.filter(node => ['patient_profile', 'body_map', 'screening'].includes(node.type)).map(node => node.id))
  const history = answers.filter(item => historyNodes.has(item.questionId.split(':')[0]!))
  const joint = answers.filter(item => !historyNodes.has(item.questionId.split(':')[0]!))
  const record = (item: AnswerRecord) => ({question_id:item.questionId, question:item.question, answer:item.answer})
  return {patient_history:JSON.stringify(history.map(record)), questionnaire:[...joint, ...questionnaires].map(record)}
}
