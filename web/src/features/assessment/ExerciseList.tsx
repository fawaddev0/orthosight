import type { Plan } from "../../api/contracts";
export function ExerciseList({ exercises }: { exercises: Plan["exercises"] }) {
  return (
    <div className="exercise-list">
      {exercises.map((exercise, index) => {
        const dose =
          exercise.sets != null && exercise.reps != null
            ? `${exercise.sets} ${exercise.sets === 1 ? "set" : "sets"} of ${exercise.reps} ${exercise.reps === 1 ? "rep" : "reps"}`
            : exercise.sets != null
              ? `${exercise.sets} ${exercise.sets === 1 ? "set" : "sets"}`
              : exercise.reps != null
                ? `${exercise.reps} ${exercise.reps === 1 ? "rep" : "reps"}`
                : "";
        return (
          <p className="body" key={`${exercise.source_section_id}-${index}`}>
            {index + 1}. {exercise.name}
            {dose ? ` — ${dose}` : ""}
          </p>
        );
      })}
    </div>
  );
}
