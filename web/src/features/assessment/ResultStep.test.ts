import { expect, test } from 'vitest'
import { conciseResultTitle, diagnosisTitle } from './ResultStep'
import type { Node } from '../../api/contracts'

test('uses the agreed name for posterior shoulder instability', () => {
  const node: Extract<Node, {type: 'diagnosis'}> = {
    id: '4870_posterior', type: 'diagnosis', title: 'Back-of-Shoulder Looseness',
    patientTitle: 'Back-of-Shoulder Looseness', primaryDiagnosis: 'Build shoulder control.',
    clinicalName: 'Conservative Home Program - Posterior Glenohumeral Instability',
    differentials: [], confidenceScore: 75,
  }
  expect(diagnosisTitle(node)).toBe('Posterior Shoulder Instability')
})

test.each([
  ['4820', 'Your Plan: Gradual Strengthening for Shoulder Tendon Strain', 'Shoulder Tendon Strain'],
  ['4835', 'Your Plan: Relieving Desk & Posture Shoulder Tension', 'Shoulder Muscle Tension'],
  ['4860', 'Your Plan: Control & Flexibility for Deep Shoulder (SLAP) Irritation', 'Possible Shoulder Labral Irritation'],
  ['4910', 'Recommended Next Step: Doctor or Physio Exam for Possible Tear', 'Possible Shoulder Tendon Tear: Get an In-Person Check'],
  ['4920', 'Recommended Next Step: In-Person Physiotherapy or Doctor Evaluation', 'Get an In-Person Check'],
  ['E4920', 'In-Person Physiotherapy Assessment Needed', 'Get an In-Person Check'],
  ['W4920', 'In-Person Wrist Physiotherapy Assessment Needed', 'Get an In-Person Check'],
])('simplifies result title for %s', (id, patientTitle, expected) => {
  const node: Extract<Node, {type: 'diagnosis'}> = {
    id, type: 'diagnosis', title: patientTitle, patientTitle, primaryDiagnosis: 'Guidance',
    differentials: [], confidenceScore: 75,
  }
  expect(diagnosisTitle(node)).toBe(expected)
})

test('keeps urgent referral wording', () => {
  const node: Extract<Node, {type: 'diagnosis'}> = {
    id: 'E999', type: 'diagnosis', title: 'Urgent Medical Care',
    patientTitle: 'Get Urgent Medical Care Today', primaryDiagnosis: 'Seek care today.',
    differentials: [], confidenceScore: 75,
  }
  expect(diagnosisTitle(node)).toBe('Get Urgent Medical Care Today')
})

test('simplifies condition handoffs in both languages', () => {
  const node: Extract<Node, {type: 'diagnosis'}> = {
    id: '3910', type: 'diagnosis', title: 'Frozen Shoulder',
    patientTitle: 'Likely Frozen Shoulder (Stiff Shoulder Joint)', primaryDiagnosis: 'Continue.',
    handoff: {nextLayer: 'layer4', nextNodeId: '4100'}, differentials: [], confidenceScore: 75,
  }
  expect(conciseResultTitle(node, 'en')).toBe('Possible Frozen Shoulder')
  expect(conciseResultTitle(node, 'ur')).toBe('فروزن شولڈر ہو سکتا ہے')
})

test('simplifies referral headings without changing urgency', () => {
  const node: Extract<Node, {type: 'diagnosis'}> = {
    id: 'W315', type: 'diagnosis', title: 'Finger Symptoms Need an In-Person Check',
    primaryDiagnosis: 'Arrange an assessment.', differentials: [], confidenceScore: 75,
  }
  expect(conciseResultTitle(node, 'en')).toBe('Get an In-Person Check')
  expect(conciseResultTitle(node, 'ur')).toBe('بالمشافہ معائنہ کروائیں')
  expect(conciseResultTitle({...node, id: 'W310'}, 'en')).toBeUndefined()
})
