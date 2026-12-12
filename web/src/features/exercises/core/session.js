export function summarizeReps(reps) {
  const total = reps.length
  const bad = reps.filter(rep => rep.category === 'Bad').length
  const rated = reps.filter(rep => typeof rep.score === 'number' && Number.isFinite(rep.score))
  const good = rated.length - bad
  return { total, good, bad, goodPercent: rated.length ? good * 100 / rated.length : 0,
    badPercent: rated.length ? bad * 100 / rated.length : 0,
    score: rated.length ? Math.round(rated.reduce((sum, rep) => sum + rep.score, 0) / rated.length) : '—' }
}

// The body tracker governs the overlay; the exercise tracker checks the
// landmarks required for the selected exercise independently.
export function countingBodies(bodies, subjectChanged, continuity = 'same') {
  return (subjectChanged || continuity === 'uncertain') && bodies.length === 1 ? [] : bodies
}
