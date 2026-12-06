import { useEffect, useRef, useState } from 'react'
import { Activity, ArrowLeft } from 'lucide-react'
import { BodyMapStep } from './components/BodyMapStep'
import { PatientProfileStep } from './components/PatientProfileStep'
import { SelfTestStep } from './components/SelfTestStep'
import { QuickDashQuestionnaire } from './components/QuickDashQuestionnaire'
import type { DecisionNode, DiagnosisNode, PatientContext } from './types'
import './App.css'

interface QuestionnaireItem {
  id: number
  text: string
}

const FABQ_ITEMS: QuestionnaireItem[] = [
  { id: 1, text: 'My pain was caused by physical activity.' },
  { id: 2, text: 'Physical activity makes my pain worse.' },
  { id: 3, text: 'Physical activity might harm my shoulder.' },
  { id: 4, text: 'I should not do physical activities which might make my pain worse.' },
  { id: 5, text: 'I cannot do physical activities which might make my pain worse.' },
  { id: 6, text: 'My pain was caused by my work or by an accident at work.' },
  { id: 7, text: 'My work makes my pain worse.' },
  { id: 8, text: 'I have a claim for compensation for my pain.' },
  { id: 9, text: 'My work is too heavy for me.' },
  { id: 10, text: 'My work makes or would make my pain worse.' },
  { id: 11, text: 'My work might harm my shoulder.' },
  { id: 12, text: 'I should not do my normal work with my present pain.' },
  { id: 13, text: 'I cannot do my normal work with my present pain.' },
  { id: 14, text: 'I cannot do my normal work until my pain is treated.' },
  { id: 15, text: 'I do not think that I will be able to go back to my normal work within 3 months.' },
  { id: 16, text: 'I do not think that I will ever be able to go back to my work.' },
]

const QUICKDASH_ITEMS: QuestionnaireItem[] = [
  { id: 1, text: 'Open a tight or new jar.' },
  { id: 2, text: 'Do heavy household chores (e.g., wash walls, floors).' },
  { id: 3, text: 'Carry a shopping bag or briefcase.' },
  { id: 4, text: 'Wash your back.' },
  { id: 5, text: 'Use a knife to cut food.' },
  { id: 6, text: 'Recreational activities in which you take some force or impact through your arm, shoulder or hand.' },
  { id: 7, text: 'Extent arm, shoulder or hand problem interfered with normal social activities.' },
  { id: 8, text: 'Limitation in work or other regular daily activities.' },
  { id: 9, text: 'Arm, shoulder or hand pain severity.' },
  { id: 10, text: 'Tingling (pins and needles) in arm, shoulder or hand.' },
  { id: 11, text: 'Difficulty sleeping because of pain in arm, shoulder or hand.' },
]

interface AnswerRecord {
  questionId: string
  question: string
  answer: string
}

interface ExercisePlanExercise {
  name: string
  sets: number | null
  reps: number | null
  instructions: string
  source_section_id: string
  source_book: string
  source_page_start: number
  source_page_end: number
  evidence_quote: string
}

type RehabPhase = 'protection' | 'controlled_motion' | 'return_to_function'

interface ExercisePlanPrecaution {
  text: string
  source_section_id: string
  source_book: string
  source_page_start: number
  source_page_end: number
  evidence_quote: string
}

interface ExercisePlanResponse {
  condition_id: string
  status: 'ready' | 'insufficient_evidence'
  exercises: ExercisePlanExercise[]
  precautions?: ExercisePlanPrecaution[]
}

interface DecisionTreeResponse { node: DecisionNode; nextNode: DecisionNode | null; patientContext: PatientContext }
interface DecisionTreeRequest { nodeId?: string; value?: string; profile?: PatientContext; selectedRedFlags?: string[]; fabqAnswers?: Record<number, number>; quickdashAnswers?: Record<number, number>; patientContext?: PatientContext }
interface Snapshot { node: DecisionNode; context: PatientContext; answers: AnswerRecord[]; questionnaires: AnswerRecord[] }
const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')
async function requestDecisionTree(payload: DecisionTreeRequest = {}): Promise<DecisionTreeResponse> {
  const response = await fetch(`${apiBaseUrl}/api/decision-tree`, { signal: AbortSignal.timeout(35000), method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
  if (!response.ok) throw new Error('We could not load this step. Please try again.')
  return await response.json() as DecisionTreeResponse
}

async function requestExercisePlan(
  diagnosis: DiagnosisNode,
  patientHistory: string,
  questionnaire: AnswerRecord[],
  rehabPhase?: RehabPhase | null,
): Promise<ExercisePlanResponse> {
  const endpoint = `${apiBaseUrl}/api/exercise-plan`
  const response = await fetch(endpoint, {
    signal: AbortSignal.timeout(35000),
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      diagnosis,
      patient_history: patientHistory,
      rehab_phase: rehabPhase,
      questionnaire: questionnaire.map((item) => ({
        question_id: item.questionId,
        question: item.question,
        answer: item.answer,
      })),
    }),
  }).catch((requestError: unknown) => {
    console.error('Workout recommendation request failed before receiving a response', requestError)
    throw requestError
  })

  const responseText = await response.text()
  let responseBody: unknown = responseText
  if (responseText.length > 0) {
    try {
      responseBody = JSON.parse(responseText) as unknown
    } catch {
      // Keep non-JSON response text in the diagnostic details.
    }
  }

  if (!response.ok) {
    const errorDetails = {
      name: 'WorkoutRecommendationRequestError',
      method: 'POST',
      endpoint,
      status: response.status,
      statusText: response.statusText,
      body: responseBody,
    }
    console.error('Workout recommendation request returned an error', errorDetails)

    const detail =
      typeof responseBody === 'object' && responseBody !== null && 'detail' in responseBody
        ? responseBody.detail
        : responseBody
    const detailText = typeof detail === 'string' ? detail : JSON.stringify(detail)
    throw new Error(`Workout recommendation failed (${response.status}): ${detailText}`)
  }

  return responseBody as ExercisePlanResponse
}

function App() {
  const [node, setNode] = useState<DecisionNode | null>(null)
  const [context, setContext] = useState<PatientContext>({})
  const [history, setHistory] = useState<Snapshot[]>([])
  const [answers, setAnswers] = useState<AnswerRecord[]>([])
  const [questionnaires, setQuestionnaires] = useState<AnswerRecord[]>([])
  const [flags, setFlags] = useState<string[]>([])
  const [ratings, setRatings] = useState<Record<number, number>>({})
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [plan, setPlan] = useState<ExercisePlanResponse | null>(null)
  const [planError, setPlanError] = useState<string | null>(null)
  const focusRef = useRef<HTMLDivElement>(null)

  useEffect(() => { let active = true; requestDecisionTree().then((result) => { if (active) { setNode(result.node); setContext(result.patientContext) } }).catch(() => { if (active) setError('We could not start the assessment. Please try again.') }).finally(() => { if (active) setLoading(false) }); return () => { active = false } }, [])
  useEffect(() => { if (node) focusRef.current?.focus() }, [node])

  async function advance(payload: DecisionTreeRequest = {}) {
    if (!node || busy) return
    setBusy(true); setError(null)
    try {
      const result = await requestDecisionTree({ ...payload, nodeId: node.id, patientContext: context })
      if (!result.nextNode) throw new Error('We could not find the next step. Please try again.')
      setHistory((steps) => [...steps, { node, context, answers, questionnaires }])
      if (node.type === 'patient_profile' && payload.profile) {
        setAnswers((items) => [...items, ...node.fields.flatMap((field) => {
          const value = payload.profile?.[field.key]
          return value === undefined ? [] : [{ questionId: `${node.id}:${field.key}`, question: field.label, answer: (Array.isArray(value) ? value : [value]).map((choice) => field.options.find((option) => option.value === choice)?.label ?? choice).join(', ') }]
        })])
      } else if (node.type === 'screening') {
        setAnswers((items) => [...items, { questionId: node.id, question: node.title, answer: node.redFlags.filter((flag) => flags.includes(flag.id)).map((flag) => flag.text).join('; ') || 'None of these apply' }])
      } else if ((node.type === 'question' || node.type === 'self_test') && payload.value) {
        setAnswers((items) => [...items, { questionId: node.id, question: node.questionText, answer: node.options.find((option) => option.value === payload.value)?.label ?? payload.value ?? '' }])
      } else if (node.type === 'questionnaire_eval') {
        const items = isFabq(node) ? FABQ_ITEMS : QUICKDASH_ITEMS
        const records = items.map((item) => ({ questionId: `${node.id}:${item.id}`, question: item.text, answer: String(ratings[item.id]) }))
        setQuestionnaires((current) => [...current, ...records])
      }
      setContext(result.patientContext); setNode(result.nextNode); setFlags([]); setRatings({}); setPlan(null); setPlanError(null)
    } catch (requestError: unknown) { setError(requestError instanceof Error ? requestError.message : 'Please try again.') }
    finally { setBusy(false) }
  }
  function goBack() {
    const previous = history.at(-1); if (!previous) return
    setNode(previous.node); setContext(previous.context); setAnswers(previous.answers); setQuestionnaires(previous.questionnaires); setHistory((steps) => steps.slice(0, -1)); setFlags([]); setRatings({}); setError(null); setPlan(null); setPlanError(null)
  }
  async function restart() {
    setLoading(true); setError(null); setHistory([]); setContext({}); setAnswers([]); setQuestionnaires([]); setFlags([]); setRatings({}); setPlan(null); setPlanError(null)
    try { const result = await requestDecisionTree(); setNode(result.node); setContext(result.patientContext) } catch { setNode(null); setError('We could not start the assessment. Please try again.') } finally { setLoading(false) }
  }
  async function loadPlan(diagnosis: DiagnosisNode) {
    setBusy(true); setPlanError(null)
    try { setPlan(await requestExercisePlan(diagnosis, answers.map((item) => `${item.question}: ${item.answer}`).join('\n'), questionnaires)) }
    catch { setPlanError('We could not load exercise recommendations. Please try again.') }
    finally { setBusy(false) }
  }
  function isFabq(current: DecisionNode) { return current.type === 'questionnaire_eval' && (current.questionnaireId?.toUpperCase() === 'FABQ' || Number(current.id) < 4000) }
  const phase = !node || node.id.startsWith('0') ? 'Getting started' : Number(node.id) < 1000 ? 'Safety check' : Number(node.id) < 3000 ? 'Your history' : Number(node.id) < 4000 ? 'Movement check' : 'Your next steps'
  return <main className="assessment-shell">
    <header className="site-header"><a className="brand" href="/" aria-label="OrthoSight home"><span className="brand-mark"><Activity size={19} /></span><span>OrthoSight</span></a><span className="header-note">Your shoulder assessment</span></header>
    <section className="assessment-content" aria-busy={loading || busy}>
      {loading ? <div className="state-message"><span className="loading-mark" /><p>Getting your assessment ready…</p></div> : node ? <>
        <div className="progress-meta">{history.length > 0 && <button className="back-link" type="button" onClick={goBack} disabled={busy}><ArrowLeft size={16} /> Back</button>}<span className="layer-count">{phase}</span></div>
        <div className="question-area" ref={focusRef} tabIndex={-1} key={node.id}>
          {node.type === 'body_map' && <BodyMapStep node={node} disabled={busy} onSelect={(value) => void advance({ value })} />}
          {node.type === 'patient_profile' && <PatientProfileStep key={node.id} node={node} disabled={busy} onSubmit={(profile) => void advance({ profile })} />}
          {node.type === 'screening' && <><p className="eyebrow">A quick safety check</p><h1>{node.title}</h1><p className="step-intro">{node.patientText}</p><div className="red-flag-list">{node.redFlags.map((flag) => <label key={flag.id} className={`check-card${flags.includes(flag.id) ? ' is-selected' : ''}`}><input type="checkbox" checked={flags.includes(flag.id)} disabled={busy} onChange={() => setFlags((selected) => selected.includes(flag.id) ? selected.filter((item) => item !== flag.id) : [...selected, flag.id])} /><span>{flag.text}</span></label>)}</div><button className="primary-action" type="button" disabled={busy} onClick={() => void advance({ selectedRedFlags: flags })}>{flags.length ? 'Continue' : 'None of these apply — Continue'} <span aria-hidden="true">→</span></button></>}
          {node.type === 'self_test' && <SelfTestStep key={node.id} node={node} disabled={busy} onSelect={(value) => void advance({ value })} />}
          {node.type === 'question' && <><h1>{node.title}</h1>{node.patientText && <p className="step-intro">{node.patientText}</p>}{node.safetyCue && <div className="safety-cue"><strong>Move gently</strong><p>{node.safetyCue}</p></div>}<h2 className="step-question">{node.questionText}</h2><div className="answer-list">{node.options.map((option) => <button className="answer-card" key={option.value} type="button" disabled={busy} onClick={() => void advance({ value: option.value })}>{option.label}<span aria-hidden="true">→</span></button>)}</div></>}
          {(node.type === 'router' || node.type === 'context_eval') && <><h1>{node.title}</h1><p className="step-intro">{node.questionText}</p><div className="answer-list">{node.options?.map((option) => <button className="answer-card" key={option.value} type="button" disabled={busy} onClick={() => void advance({ value: option.value })}>{option.label}<span aria-hidden="true">→</span></button>)}</div></>}
          {node.type === 'questionnaire_eval' && <><p className="eyebrow">A little more about you</p><h1>{isFabq(node) ? 'How do you feel about movement?' : 'How is your shoulder affecting daily life?'}</h1><p className="step-intro">{isFabq(node) ? 'Choose how much you agree with each statement, from 0 (completely disagree) to 6 (completely agree). 3 means unsure.' : 'Think about your symptoms and activities over the past week.'}</p><div className="questionnaire-list">{isFabq(node) ? FABQ_ITEMS.map((item) => <fieldset className="questionnaire-item" key={item.id}><legend>{item.id}. {item.text}</legend><div className="rating-row">{Array.from({ length: 7 }, (_, rating) => <button type="button" className={`rating-button${ratings[item.id] === rating ? ' is-selected' : ''}`} key={rating} aria-pressed={ratings[item.id] === rating} aria-label={`${item.text}: ${rating}${rating === 0 ? ', completely disagree' : rating === 3 ? ', unsure' : rating === 6 ? ', completely agree' : ''}`} disabled={busy} onClick={() => setRatings((current) => ({ ...current, [item.id]: rating }))}>{rating}</button>)}</div></fieldset>) : <QuickDashQuestionnaire answers={ratings} disabled={busy} onAnswerChange={(id, value) => setRatings((current) => ({ ...current, [id]: value }))} />}</div><button className="primary-action" type="button" disabled={busy || !(isFabq(node) ? FABQ_ITEMS : QUICKDASH_ITEMS).every((item) => ratings[item.id] !== undefined)} onClick={() => void advance(isFabq(node) ? { fabqAnswers: ratings } : { quickdashAnswers: ratings })}>Continue <span aria-hidden="true">→</span></button></>}
          {node.type === 'diagnosis' && <div className="result-view"><p className="eyebrow">{node.handoff ? 'Your assessment' : 'Your next step'}</p><h1>{node.patientTitle || node.title}</h1><p className="result-copy">{node.primaryDiagnosis}</p>{node.nextSteps && node.nextSteps.length > 0 && <><h2 className="step-question">What you can do next</h2><ul className="next-steps">{node.nextSteps.map((step) => <li key={step}><span aria-hidden="true">✓</span>{step}</li>)}</ul></>}{(node.clinicalName || node.clinicalDifferentials?.length) && <details className="clinical-details"><summary>Clinical details (for your doctor or physio)</summary>{node.clinicalName && <p>{node.clinicalName}</p>}{node.clinicalDifferentials && <ul>{node.clinicalDifferentials.map((item) => <li key={item}>{item}</li>)}</ul>}</details>}{node.handoff ? <button className="primary-action" type="button" disabled={busy} onClick={() => void advance()}>Continue Assessment <span aria-hidden="true">→</span></button> : <>{['4810', '4820', '4910'].includes(node.id) && <section className="exercise-plan"><h2>Exercise recommendations</h2>{plan?.status === 'ready' ? <ol className="exercise-list">{plan.exercises.map((exercise, index) => {
            const dose = exercise.sets != null && exercise.reps != null
              ? `${exercise.sets} ${exercise.sets === 1 ? 'set' : 'sets'} of ${exercise.reps} ${exercise.reps === 1 ? 'rep' : 'reps'}`
              : exercise.sets != null ? `${exercise.sets} ${exercise.sets === 1 ? 'set' : 'sets'}`
              : exercise.reps != null ? `${exercise.reps} ${exercise.reps === 1 ? 'rep' : 'reps'}` : ''
            return <li className="exercise-item" key={`${exercise.source_section_id}:${index}`}>{exercise.name}{dose && ` — ${dose}`}</li>
          })}</ol> : plan?.status === 'insufficient_evidence' ? <p>We could not find enough evidence to recommend exercises.</p> : <button className="secondary-action" type="button" disabled={busy} onClick={() => void loadPlan(node)}>{busy ? 'Finding recommendations…' : 'Find exercise recommendations'}</button>}{planError && <p role="alert">{planError}</p>}</section>}<button className="secondary-action" type="button" disabled={busy} onClick={() => void restart()}>Start Over</button></>}</div>}
          {node.type === 'info' && <div className="result-view"><p className="eyebrow">Coming soon</p><h1>{node.patientTitle || node.title}</h1><p className="result-copy">{node.patientText}</p><button className="primary-action" type="button" onClick={() => void restart()}>Start Over <span aria-hidden="true">→</span></button></div>}
          {error && <div className="error-state" role="alert">{error}</div>}
        </div>
      </> : <div className="state-message" role="alert"><p>{error}</p><button className="secondary-action" type="button" onClick={() => void restart()}>Try again</button></div>}
    </section>
  </main>
}
export default App
