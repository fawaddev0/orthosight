import { useId } from "react";
import type { Plan } from "../../api/contracts";
export function ExerciseList({ exercises, onPlay }: { exercises: Plan["exercises"]; onPlay?: () => void }) {
  const id = useId();
  return (
    <ol className="exercise-list" aria-label="Recommended exercises" role="list">
      {exercises.map((exercise, index) => {
        const titleId = `${id}-exercise-${index}`;
        const reps = exercise.reps == null
          ? "Reps not specified"
          : `${exercise.reps} ${exercise.reps === 1 ? "rep" : "reps"}`;
        const sets = exercise.sets == null
          ? "Sets not specified"
          : `${exercise.sets} ${exercise.sets === 1 ? "set" : "sets"}`;
        return (
          <li
            className="exercise-row"
            aria-labelledby={titleId}
            key={`${exercise.source_section_id}-${index}`}
          >
            <span className="exercise-row-number" aria-hidden="true">{index + 1}</span>
            <div className="exercise-row-content">
              <h3 className="exercise-row-title" id={titleId}>{exercise.name}</h3>
              <p className="exercise-row-dose">{reps} · {sets}</p>
            </div>
            <button
              type="button"
              className="exercise-row-play"
              onClick={exercise.name.trim().toLowerCase() === "crossover arm stretch" ? onPlay : undefined}
              aria-label={`Play ${exercise.name}`}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
                <path d="M8 5.5a1 1 0 0 1 1.5-.87l10 6.5a1 1 0 0 1 0 1.74l-10 6.5A1 1 0 0 1 8 18.5z" />
              </svg>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
