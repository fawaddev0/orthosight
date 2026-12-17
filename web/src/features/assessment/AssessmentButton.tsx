import type { ReactNode } from "react";
type Props = {
  children: ReactNode;
  onClick: () => void;
  selected?: boolean;
  disabled?: boolean;
  busy?: boolean;
  role?: "button" | "radio" | "checkbox";
  primary?: boolean;
  back?: boolean;
};
export function AssessmentButton({
  children,
  onClick,
  selected = false,
  disabled = false,
  busy = false,
  role = "button",
  primary = false,
  back = false,
}: Props) {
  const choice = role !== "button";
  const subtle = children === "Start Over" && !primary;
  const classes = [
    "assessment-button",
    choice ? "choice" : "",
    primary ? "primary" : "",
    back ? "back" : "",
    subtle ? "subtle" : "",
    selected ? "selected" : "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <button
      type="button"
      className={classes}
      role={role}
      aria-checked={choice ? selected : undefined}
      aria-busy={busy || undefined}
      disabled={disabled}
      onClick={onClick}
    >
      {busy ? <><span className="spinner" aria-hidden="true" /><span className="sr-only">{children}</span></> : <>
          {back && (
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          )}
          {choice && <span className="choice-indicator" aria-hidden="true" />}
          <span>{children}</span>
          {(children === "Continue" || children === "Continue Assessment" || children === "Resume" || children === "View results") && <svg className="continue-arrow" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-7-7 7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
      </>}
    </button>
  );
}
