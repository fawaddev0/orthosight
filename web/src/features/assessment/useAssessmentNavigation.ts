import { useCallback, useEffect, useRef, useState } from "react";
type Presentation = "assessment" | "video" | "workout";
function marker(value: unknown): { assessment: string; depth: number; presentation: Presentation } | null {
  if (
    typeof value !== "object" ||
    value === null ||
    !("assessment" in value) ||
    typeof value.assessment !== "string" ||
    !("depth" in value) ||
    typeof value.depth !== "number"
  )
    return null;
  return { assessment: value.assessment, depth: value.depth, presentation: "presentation" in value && (value.presentation === "video" || value.presentation === "workout") ? value.presentation : "assessment" };
}
/** Assessment entries share a session marker, including after a browser reload. */
export function useAssessmentNavigation(
  depth: number,
  busy: boolean,
  back: () => void,
) {
  const [initial] = useState(() => marker(window.history.state));
  const session = useRef(initial?.assessment ?? crypto.randomUUID());
  const [presentation, setPresentation] = useState<Presentation>("assessment");
  const presentationRef = useRef<Presentation>("assessment");
  useEffect(() => {
    if (initial && initial.presentation !== "assessment") window.history.replaceState({ assessment: initial.assessment, depth: initial.depth }, "");
  }, [initial]);
  const tracked = useRef(initial?.depth ?? 0);
  const resetting = useRef<(() => void) | null>(null);
  const restoring = useRef(false);
  const latest = useRef({ depth, busy, back });
  useEffect(() => {
    latest.current = { depth, busy, back };
  }, [depth, busy, back]);
  useEffect(() => {
    if (depth > tracked.current && tracked.current === 0)
      window.history.replaceState(
        { assessment: session.current, depth: 0 },
        "",
      );
    while (tracked.current < depth) {
      tracked.current++;
      window.history.pushState(
        { assessment: session.current, depth: tracked.current },
        "",
      );
    }
  }, [depth]);
  useEffect(() => {
    const onPop = (event: PopStateEvent) => {
      if (resetting.current) {
        const resolve = resetting.current;
        resetting.current = null;
        tracked.current = 0;
        presentationRef.current = "assessment";
        setPresentation("assessment");
        session.current = crypto.randomUUID();
        window.history.replaceState(null, "");
        resolve();
        return;
      }
      if (restoring.current) {
        restoring.current = false;
        return;
      }
      const current = latest.current;
      if ((!current.depth || !tracked.current) && presentationRef.current === "assessment") return;
      if (current.busy) {
        restoring.current = true;
        window.history.forward();
        return;
      }
      const targetMarker = marker(event.state);
      const target =
        targetMarker?.assessment === session.current ? targetMarker.depth : 0;
      const nextPresentation = targetMarker?.assessment === session.current && target === tracked.current ? targetMarker.presentation : "assessment";
      presentationRef.current = nextPresentation;
      setPresentation(nextPresentation);
      const count = Math.max(0, tracked.current - target);
      tracked.current = target;
      for (let index = 0; index < count; index++) current.back();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const normalizePresentation = useCallback(() => {
    window.history.replaceState({ assessment: session.current, depth: tracked.current }, "");
    presentationRef.current = "assessment";
    setPresentation("assessment");
  }, []);
  return {
    presentation,
    openPresentation: (next: "video" | "workout") => {
      if (latest.current.busy || presentationRef.current === next) return;
      window.history.pushState({ assessment: session.current, depth: tracked.current, presentation: next }, "");
      presentationRef.current = next;
      setPresentation(next);
    },
    normalizePresentation,
    back: () => {
      if (latest.current.busy) return;
      if (tracked.current > 0 || presentationRef.current !== "assessment") window.history.back();
      else latest.current.back();
    },
    reset: () =>
      new Promise<void>((resolve) => {
        if (tracked.current > 0) {
          resetting.current = resolve;
          window.history.go(-tracked.current - (presentationRef.current === "workout" ? 2 : presentationRef.current === "video" ? 1 : 0));
        } else {
          session.current = crypto.randomUUID();
          window.history.replaceState(null, "");
          resolve();
        }
      }),
  };
}
