import type { Plan } from "../../api/contracts";
export function ExerciseList({ exercises, onPlay }: { exercises: Plan["phases"][number]["exercises"]; onPlay?: () => void }) {
  return <ol className="exercise-list">{exercises.map((exercise, index) => <li className="exercise-row" key={`${exercise.source_section_id}-${index}`}>
    <div className="exercise-row-content"><h3>{exercise.name}</h3>
      <p>{[exercise.sets == null ? null : `${exercise.sets} sets`, exercise.reps == null ? null : `${exercise.reps} reps`, exercise.dosage].filter(Boolean).join(" · ")}</p>
      {exercise.precautions?.map((item) => <p key={item}>{item}</p>)}
    </div>
    {exercise.name.trim().toLowerCase() === "crossover arm stretch" && <button type="button" onClick={onPlay}>Play {exercise.name}</button>}
  </li>)}</ol>;
}
