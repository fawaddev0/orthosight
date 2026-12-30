import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { gsap } from "gsap";
import { useAssessment } from "./features/assessment/useAssessment";
import { assessmentProgress } from "./features/assessment/progress";
import { AssessmentButton } from "./features/assessment/AssessmentButton";
import { NodeScreen } from "./features/assessment/NodeScreen";
import type { Button } from "./features/assessment/NodeScreen";
import { ConfirmationDialog } from "./features/assessment/ConfirmationDialog";
import { useAssessmentNavigation } from "./features/assessment/useAssessmentNavigation";
import { LandingPage } from "./features/landing/LandingPage";
import { supabase } from "./features/auth/client";
import { AuthScreen } from "./features/auth/AuthScreen";
import { Dashboard } from "./features/dashboard/Dashboard";
import { savePlaylist } from "./features/dashboard/playlist";
import { apiBase } from "./api/client";
import { AppNavigation } from "./components/AppNavigation";
import { ToastQueue } from "./components/ToastQueue";
import { isShoulderNode, localizeShoulderNode, shoulderUiText, type ShoulderLocale } from "./features/assessment/shoulder-copy";
import "./App.css";

const WorkoutScreen = lazy(async () => ({
  default: (await import("./features/exercises/WorkoutScreen")).WorkoutScreen,
}));

export default function App() {
  const [userId, setUserId] = useState<string | null>(null);
  const [fullName, setFullName] = useState("");
  const [notice, setNotice] = useState("");
  const [authLoading, setAuthLoading] = useState(true);
  const verifiedUser = useRef<string | null>(null);
  const [path, setPath] = useState(() => window.location.pathname);
  const page = path === "/assessment" ? "assessment" : "dashboard";
  const authInitialized = useRef(false);
  function navigate(next: "dashboard" | "assessment") {
    const path = next === "assessment" ? "/assessment" : "/dashboard";
    if (window.location.pathname !== path) window.history.pushState(null, "", path);
    setPath(path);
  }
  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => {
    let active = true;
    let revision = 0;
    async function verify() {
      const current = ++revision;
      if (!supabase) { if (active) setAuthLoading(false); return; }
      const { data, error } = await supabase.auth.getUser();
      if (active && current === revision) {
        verifiedUser.current = error ? null : data.user?.id ?? null;
        setUserId(verifiedUser.current);
        const name: unknown = data.user?.user_metadata?.full_name;
        setFullName(!error && typeof name === "string" ? name.trim() : "");
        authInitialized.current = true;
        setAuthLoading(false);
      }
    }
    void verify();
    const subscription = supabase?.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") { revision++; verifiedUser.current = null; setUserId(null); setFullName(""); setNotice(""); window.history.replaceState(null, "", "/login"); setPath("/login"); authInitialized.current = true; setAuthLoading(false); }
      else if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
        if (session?.user.id !== verifiedUser.current) {
          revision++; verifiedUser.current = null; setUserId(null); setFullName(""); setNotice("");
          if (authInitialized.current) { window.history.replaceState(null, "", "/dashboard"); setPath("/dashboard"); }
          setAuthLoading(true);
        }
        queueMicrotask(() => { void verify(); });
      }
    });
    return () => { active = false; subscription?.data.subscription.unsubscribe(); };
  }, []);
  const authPath = path === "/login" || path === "/signup";
  useEffect(() => {
    if (authLoading) return;
    const destination = !userId && !authPath && path !== "/" ? "/login" : userId && (authPath || (path !== "/dashboard" && path !== "/assessment")) ? "/dashboard" : null;
    if (destination) { window.history.replaceState(null, "", destination); setPath(destination); }
  }, [authLoading, userId, authPath, path]);
  function navigateAuth(destination: "/login" | "/signup") {
    if (window.location.pathname !== destination) window.history.pushState(null, "", destination);
    setPath(destination);
  }
  if (path === "/" && !userId) return <LandingPage onNavigate={navigateAuth} />;
  if (authLoading) return <main className="auth-page"><p role="status" className="loading-label"><span className="spinner" aria-hidden="true" />Loading session…</p></main>;
  if (!userId) return <AuthScreen signup={path === "/signup"} onNavigate={navigateAuth} />;
  return <><AppNavigation page={page} onNavigate={navigate} onLogout={() => { void supabase?.auth.signOut({ scope: "local" }); }} />{page === "dashboard" ? <Dashboard key={userId} userId={userId} fullName={fullName} notice={notice} dismissNotice={() => setNotice("")} onStart={() => navigate("assessment")} /> : <Assessment key={userId} userId={userId} onSaved={() => { setNotice("Exercises saved to your dashboard."); navigate("dashboard"); }} />}</>;
}

export function Assessment({ userId, onSaved }: { userId: string; onSaved: () => void }) {
  const assessment = useAssessment(userId);
  const [locale, setLocale] = useState<ShoulderLocale>("en");
  const [savingExercises, setSavingExercises] = useState(false);
  const [exerciseSaveError, setExerciseSaveError] = useState<string | null>(null);
  const savingRef = useRef(false);
  async function saveExercises() {
    if (!assessment.plan || !assessment.plan.exercises.length || savingRef.current) return;
    savingRef.current = true; setSavingExercises(true); setExerciseSaveError(null);
    try { await savePlaylist(userId, { exercises: assessment.plan.exercises, precautions: assessment.plan.precautions }); onSaved(); }
    catch { setExerciseSaveError("Could not save exercises. Please try again."); }
    finally { savingRef.current = false; setSavingExercises(false); }
  }
  const loading = assessment.busy || assessment.hydrating;
  const node = assessment.step?.node;
  const shoulderStep = !!node && isShoulderNode(node.id);
  const activeLocale: ShoulderLocale = shoulderStep ? locale : "en";
  const displayNode = node ? localizeShoulderNode(node, activeLocale) : null;
  const progress = node ? assessmentProgress(node, assessment.history, assessment.draft.ratings) : null;
  const [video, setVideo] = useState<{status: "loading" | "ready" | "error"; url?: string} | null>(null);
  const videoRequest = useRef<AbortController | null>(null);
  const [pending, setPending] = useState<{
    label: string;
    nodeId: string | undefined;
  } | null>(null);
  const [confirmation, setConfirmation] = useState<
    "restart" | "discard" | null
  >(null);
  const navigation = useAssessmentNavigation(
    assessment.history.filter((step) => step.node.type !== "diagnosis" || !step.node.handoff).length,
    assessment.busy,
    assessment.back,
  );
  const back = navigation.back;
  const { normalizePresentation } = navigation;
  useEffect(() => {
    if (navigation.presentation === "assessment") {
      videoRequest.current?.abort();
      videoRequest.current = null;
    } else if (!video || node?.id !== "4860" || (video.status === "loading" && !videoRequest.current) || (navigation.presentation === "workout" && video.status !== "ready")) {
      normalizePresentation();
    }
  }, [navigation.presentation, video, node?.id, normalizePresentation]);
  useEffect(() => () => videoRequest.current?.abort(), []);
  const lastNode = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (node?.id !== lastNode.current) {
      lastNode.current = node?.id;
      document.getElementById("step-title")?.focus({
        preventScroll: true,
      });
      window.scrollTo(0, 0);
    }
  }, [node?.id]);
  const outgoingMotion = useRef<gsap.core.Tween | null>(null);
  useEffect(() => () => { outgoingMotion.current?.kill(); }, []);
  const button: Button = (
    label,
    onClick,
    selected = false,
    disabled = false,
    role = "button",
    primary = false,
    isBack = false,
    option = false,
  ) => (
    <AssessmentButton
      lang={shoulderStep ? locale === "ur" && /[\u0600-\u06ff]/u.test(shoulderUiText(locale, label)) ? "ur" : "en" : undefined}
      selected={selected}
      disabled={disabled || loading}
      role={role}
      primary={primary}
      back={isBack}
      option={option}
      busy={
        (assessment.busy || (savingExercises && label === "Save exercises")) &&
        pending?.label === label &&
        pending.nodeId === node?.id
      }
      onClick={() => {
        const displayOptionLabel = displayNode && "options" in displayNode ? displayNode.options?.some((option) => option.label === label) ?? false : false;
        if (role === "button")
          setPending({
            label,
            nodeId: node?.id,
          });
        if (role === "button" && node && "options" in node && (node.options?.some((option) => option.label === label) || displayOptionLabel) && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
          outgoingMotion.current?.kill();
          const outgoing = motionRoot.current?.querySelectorAll(".motion-option") ?? [];
          outgoingMotion.current = gsap.to(outgoing, { opacity: 0, duration: 0.15, onComplete: () => gsap.set(outgoing, { clearProps: "opacity" }) });
        }
        onClick();
      }}
    >
      {shoulderStep ? shoulderUiText(locale, label) : label}
    </AssessmentButton>
  );
  const motionRoot = useRef<HTMLDivElement>(null);
  const nodeId = node?.id;
  useLayoutEffect(() => {
    outgoingMotion.current?.kill();
    outgoingMotion.current = null;
    if (!nodeId || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const context = gsap.context(() => {
      gsap.fromTo(".motion-option", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.42, stagger: 0.06, clearProps: "opacity,transform" });
    }, motionRoot);
    return () => context.revert();
  }, [nodeId]);
  const restart = () => setConfirmation("restart");
  async function playCrossoverVideo() {
    videoRequest.current?.abort();
    const controller = new AbortController();
    videoRequest.current = controller;
    setVideo({ status: "loading" });
    navigation.openPresentation("video");
    try {
      const response = await fetch(`${apiBase}/v1/web/exercises/crossover-arm-stretch/video`, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]) });
      if (!response.ok) throw new Error("Video unavailable");
      const data: unknown = await response.json();
      if (typeof data !== "object" || data === null || !("url" in data) || typeof data.url !== "string") throw new Error("Invalid video URL");
      if (!controller.signal.aborted && videoRequest.current === controller) setVideo({ status: "ready", url: data.url });
    } catch {
      if (!controller.signal.aborted && videoRequest.current === controller) setVideo({ status: "error" });
    }
  }
  if (navigation.presentation === "workout" && video?.status === "ready" && node?.id === "4860") return (
    <Suspense fallback={<p role="status" className="loading-label">Loading workout…</p>}>
      <WorkoutScreen onBack={back} />
    </Suspense>
  );
  if (navigation.presentation === "video" && video && node?.id === "4860") return <main className="video-screen">
    <h1 className="video-heading">Crossover Arm Stretch</h1>
    <div className="video-content">
      {video.status === "loading" && <p role="status" className="loading-label"><span className="spinner" aria-hidden="true" />Loading video…</p>}
      <div className="toast-stack"><ToastQueue variant="error" message={video.status === "error" ? "Could not load the video." : null} action={{ label: "Retry", onClick: () => void playCrossoverVideo() }} /></div>
      {video.status === "ready" && <video className="exercise-video" src={video.url} controls autoPlay playsInline aria-label="Crossover Arm Stretch video" />}
    </div>
    <div className="video-actions"><button className="assessment-button video-back" type="button" onClick={back}>Back</button><button className="assessment-button primary" type="button" disabled={video.status !== "ready"} onClick={() => navigation.openPresentation("workout")}>Continue</button></div>
  </main>;
  return (
    <main className="assessment" lang={shoulderStep ? locale : undefined} dir={shoulderStep && locale === "ur" ? "rtl" : undefined}>
      <div className="assessment-content" ref={motionRoot}>
        {shoulderStep && <div className="shoulder-locale" role="group" aria-label={locale === "ur" ? "زبان منتخب کریں" : "Assessment language"}>
          <button type="button" lang="en" dir="ltr" aria-pressed={locale === "en"} onClick={() => setLocale("en")}>English</button>
          <button type="button" lang="ur" dir="rtl" aria-pressed={locale === "ur"} onClick={() => setLocale("ur")}>اردو</button>
        </div>}
        {node && node.type !== "info" && (
          <div className="assessment-progress-row"><div className="assessment-progress" role="progressbar" aria-label={shoulderStep && locale === "ur" ? "جانچ میں پیش رفت" : "Assessment progress"} aria-valuemin={0} aria-valuemax={100} aria-valuenow={node.type === "diagnosis" && !node.handoff ? 100 : progress ? Math.round((progress.layer + progress.fraction) * 20) : 0} aria-valuetext={node.type === "diagnosis" && !node.handoff ? shoulderStep && locale === "ur" ? "جانچ مکمل" : "Assessment complete" : shoulderStep && locale === "ur" ? `${progress ? Math.round((progress.layer + progress.fraction) * 20) : 0}% اندازاً پیش رفت` : `${progress ? Math.round((progress.layer + progress.fraction) * 20) : 0}% estimated progress`}>
            <span className="progress-fill" style={{ width: `${node.type === "diagnosis" && !node.handoff ? 100 : progress ? (progress.layer + progress.fraction) * 20 : 0}%` }} />
          </div><div className="progress-restart">{button("Start Over", restart)}</div></div>
        )}
        <div className="toast-stack">
          <ToastQueue variant="error" message={assessment.error} action={assessment.canRetry ? { label: "Retry", onClick: assessment.retry, disabled: loading } : node?.type === "diagnosis" && !assessment.plan ? { label: "Retry", onClick: () => void assessment.loadPlan(), disabled: loading } : undefined} />
          <ToastQueue variant="error" message={assessment.saveError} action={{ label: "Retry saving", onClick: assessment.retrySave, disabled: loading }} />
          <ToastQueue variant="error" message={exerciseSaveError} action={{ label: "Retry saving", onClick: () => void saveExercises(), disabled: savingExercises }} />
        </div>
        {assessment.saved && !node && (
          <section className="section saved-assessment">
            <h1 className="title">Your saved assessment</h1>
            <p className="body">
              Continue where you left off, or start a new assessment.
            </p>
            {createPortal(<div className="actions assessment-action-bar saved-assessment-actions">
              <div className="action-back">{button("Start new", restart)}</div>
              <div className="action-main">{button(
                assessment.saved.step.node.type === "diagnosis" &&
                  !assessment.saved.step.node.handoff
                  ? "View results"
                  : "Resume",
                () => { void assessment.resume(); }, false, false, "button", true,
              )}</div>
            </div>, document.body)}
          </section>
        )}
        {assessment.storageError &&
          button("Discard saved assessment", () => setConfirmation("discard"))}
        {!node &&
          !assessment.saved &&
          !assessment.storageError &&
          !loading &&
          button("Try again", () => {
            void assessment.start();
          })}
        {node && displayNode && (
          <NodeScreen
            node={displayNode}
            locale={activeLocale}
            previousAnswer={assessment.step?.request?.value}
            saveExercises={() => { void saveExercises(); }}
            savingExercises={savingExercises}
            exerciseSaveError={exerciseSaveError}
            draft={assessment.draft}
            plan={assessment.plan}
            busy={loading}
            error={assessment.error}
            hasHistory={assessment.history.length > 0}
            setDraft={assessment.setDraft}
            submit={(payload) => {
              void assessment.advance(payload);
            }}
            restart={restart}
            back={back}
            playCrossoverVideo={() => { void playCrossoverVideo(); }}
            loadPlan={() => {
              void assessment.loadPlan();
            }}
            button={button}
          />
        )}
      </div>
      {loading && !node && (
        <div
          className="loading-initial"
          role="status"
          aria-label="Loading assessment"
        >
          <span className="spinner" />
        </div>
      )}
      {confirmation && (
        <ConfirmationDialog
          discard={confirmation === "discard"}
          locale={activeLocale}
          onCancel={() => setConfirmation(null)}
          onConfirm={async () => {
            setConfirmation(null);
            await navigation.reset();
            void (confirmation === "discard"
              ? assessment.recoverStorage()
              : assessment.start());
          }}
        />
      )}
    </main>
  );
}
