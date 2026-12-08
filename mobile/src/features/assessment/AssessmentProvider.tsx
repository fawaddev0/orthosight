import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import { useAssessment } from './useAssessment';
const AssessmentContext = createContext<ReturnType<typeof useAssessment> | null>(null);
export function AssessmentProvider({ children }: { children: ReactNode }) {
  const assessment = useAssessment();
  return <AssessmentContext.Provider value={assessment}>{children}</AssessmentContext.Provider>;
}
export function useAssessmentContext() {
  const assessment = useContext(AssessmentContext);
  if (!assessment) throw new Error('Assessment provider is missing.');
  return assessment;
}
