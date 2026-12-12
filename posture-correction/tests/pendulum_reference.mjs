// Test-only bridge: run identical landmark frames through the browser tracker.
import { PendulumTracker } from '../website/src/core/pendulum-tracker.js'
let input = ''
for await (const chunk of process.stdin) input += chunk
const cases = JSON.parse(input)
process.stdout.write(JSON.stringify(cases.map(({ arm, mode, frames }) => {
  const tracker = new PendulumTracker({ arm, mode })
  for (const { bodies, time } of frames) tracker.update(bodies, 1000, 720, time)
  return { reps: tracker.coach.reps, attempts: tracker.coach.attempts }
})))
