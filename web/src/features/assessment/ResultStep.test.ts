import { expect, test } from 'vitest'
import { diagnosisTitle } from './ResultStep'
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
