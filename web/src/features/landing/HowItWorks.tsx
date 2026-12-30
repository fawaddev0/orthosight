import { useLayoutEffect, useRef } from 'react'
import { Play } from 'lucide-react'
import { Assessment, DecisionTree, Exercise, Monitoring, WorkoutReport } from './FlowArtwork'
import { bindFlow, strands } from './flow'
import './how-it-works.css'

const steps = [
  {
    id: 'decision-tree', title: 'Decision tree', Art: DecisionTree,
    text: 'Start with where it hurts. Each answer guides the next question, so you only follow the branch that fits your symptoms.',
  },
  {
    id: 'complete-assessment', title: 'Complete your assessment', Art: Assessment,
    text: 'Tell us when the pain started. Follow the illustrated movements and describe how each one feels.',
  },
  {
    id: 'exercise-recommendations', title: 'Exercise recommendations', Art: Exercise,
    text: 'Review the exercises suggested for you, along with instructions and precautions. Save your routine to your dashboard.',
  },
  {
    id: 'motion-tracking', title: 'Workout monitoring', Art: Monitoring,
    text: 'Turn on your camera during supported exercises. OrthoSight tracks your movement, counts each hold and gives you tips to adjust your posture.',
  },
  {
    id: 'workout-report', title: 'Your workout report', Art: WorkoutReport,
    text: 'Finish your session to see how many holds you completed. Review each one in your workout summary.',
  },
]

function Thread() {
  return <svg className="os-thread" aria-hidden="true" fill="none" stroke="currentColor">
    {strands.map(n => <path key={n} pathLength="1" className={n === 0 ? 'os-thread-core' : undefined} />)}
    <path className="os-thread-tip" pathLength="1" />
  </svg>
}

export function HowItWorks({ onDemo }: { onDemo: () => void }) {
  const section = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (!section.current || !window.matchMedia || !window.ResizeObserver) return
    return bindFlow(section.current)
  }, [])

  return <section ref={section} id="how-it-works" className="os-how" aria-labelledby="os-how-title">
    <h2 id="os-how-title"><span>How it <em>works<span aria-hidden="true">.</span></em></span></h2>
    <ol>
      {steps.map(({ id, title, text, Art }, index) => (
        <li key={id} id={id}>
          <Thread />
          <div className="os-flow-art" aria-hidden="true">
            <Art />
          </div>
          <div className="os-flow-copy">
            <div>
              <span className="os-kicker">Step 0{index + 1}</span>
              <h3>{title}<em aria-hidden="true">.</em></h3>
              <p>{text}</p>
              {id === 'motion-tracking' && (
                <button type="button" className="os-play" onClick={onDemo} aria-haspopup="dialog">
                  <span><Play size={15} strokeWidth={1.5} fill="currentColor" aria-hidden /></span>
                  Watch demo
                </button>
              )}
            </div>
          </div>
        </li>
      ))}
    </ol>
  </section>
}
