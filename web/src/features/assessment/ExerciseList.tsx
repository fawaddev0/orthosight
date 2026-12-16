import type { Plan } from "../../api/contracts";
export function ExerciseList({ exercises, onPlay }: { exercises: Plan["exercises"]; onPlay?: () => void }) {
  return <ol className="exercise-list">{exercises.map((exercise, index) => <li className="exercise-row" key={`${exercise}-${index}`}>
    <div className="exercise-row-content"><h3>{exercise}</h3></div>
    {exercise.trim().toLowerCase() === "crossover arm stretch" && <button type="button" onClick={onPlay}>Play {exercise}</button>}
  </li>)}</ol>;
}
