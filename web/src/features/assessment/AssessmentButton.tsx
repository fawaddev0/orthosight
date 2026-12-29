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
  option?: boolean;
  lang?: "en" | "ur";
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
  option = false,
  lang,
}: Props) {
  const choice = role !== "button" || option;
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
      lang={lang}
      role={role}
      aria-checked={role !== "button" ? selected : undefined}
      aria-busy={busy || undefined}
      disabled={disabled}
      onClick={onClick}
    >
      {busy ? <><span className="spinner" aria-hidden="true" /><span className="sr-only">{children}</span></> : <>
          {back && (
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          )}
          {choice && <span className="choice-indicator" aria-hidden="true">{selected && <svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" /></svg>}</span>}
          <span>{children}</span>
          {(children === "جاری رکھیں" || children === "Continue" || children === "Continue Assessment" || children === "Resume" || children === "View results") && <svg className="continue-arrow" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-7-7 7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
      </>}
    </button>
  );
}
