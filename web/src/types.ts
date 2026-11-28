export type PatientContext = Record<string, string | string[]>
export interface Option { value: string; label: string; nextNodeId: string }
interface BaseNode { id: string; title: string; patientText?: string | null }
export interface BodyMapNode extends BaseNode { type: 'body_map'; saveTo: string; hotspots: { value: string; label: string; svgRegionId: string; enabled?: boolean | null }[] }
export interface ProfileField { key: string; label: string; helperText?: string | null; inputType: 'single_select' | 'multi_select'; required: boolean; options: { value: string; label: string }[] }
export interface PatientProfileNode extends BaseNode { type: 'patient_profile'; fields: ProfileField[] }
export interface ScreeningNode extends BaseNode { type: 'screening'; redFlags: { id: string; text: string }[] }
export interface QuestionNode extends BaseNode { type: 'question'; questionText: string; safetyCue?: string | null; options: Option[] }
export interface SelfTestNode extends BaseNode { type: 'self_test'; questionText: string; safetyCue?: string | null; media?: { asset: string; alt?: string | null } | null; options: Option[] }
export interface RouterNode extends BaseNode { type: 'router' | 'context_eval'; questionText?: string | null; options?: Option[] | null }
export interface QuestionnaireNode extends BaseNode { type: 'questionnaire_eval'; questionnaireId?: string | null; questionText?: string | null; options?: Option[] | null }
export interface DiagnosisNode extends BaseNode { type: 'diagnosis'; patientTitle?: string | null; primaryDiagnosis: string; clinicalName?: string | null; clinicalDifferentials?: string[] | null; nextSteps?: string[] | null; handoff?: { nextLayer: string; nextNodeId: string } | null }
export interface InfoNode extends BaseNode { type: 'info'; patientTitle?: string | null }
export type DecisionNode = BodyMapNode | PatientProfileNode | ScreeningNode | QuestionNode | SelfTestNode | RouterNode | QuestionnaireNode | DiagnosisNode | InfoNode
