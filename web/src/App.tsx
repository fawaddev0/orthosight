import { useEffect, useRef, useState } from "react";
import { useAssessment } from "./features/assessment/useAssessment";
import { AssessmentButton } from "./features/assessment/AssessmentButton";
import { NodeScreen } from "./features/assessment/NodeScreen";
import type { Button } from "./features/assessment/NodeScreen";
import { ConfirmationDialog } from "./features/assessment/ConfirmationDialog";
import { useAssessmentNavigation } from "./features/assessment/useAssessmentNavigation";
import { WorkoutScreen } from "./features/exercises/WorkoutScreen";
import { apiBase } from "./api/client";
import "./App.css";
export default function App() {
  const assessment = useAssessment();
  const loading = assessment.busy || assessment.hydrating;
  const node = assessment.step?.node;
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
    assessment.history.length,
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
  const button: Button = (
    label,
    onClick,
    selected = false,
    disabled = false,
    role = "button",
    primary = false,
    isBack = false,
  ) => (
    <AssessmentButton
      selected={selected}
      disabled={disabled || loading}
      role={role}
      primary={primary}
      back={isBack}
      busy={
        assessment.busy &&
        pending?.label === label &&
        pending.nodeId === node?.id
      }
      onClick={() => {
        if (role === "button")
          setPending({
            label,
            nodeId: node?.id,
          });
        onClick();
      }}
    >
      {label}
    </AssessmentButton>
  );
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
  if (navigation.presentation === "workout" && video?.status === "ready" && node?.id === "4860") return <WorkoutScreen onBack={back} />;
  if (navigation.presentation === "video" && video && node?.id === "4860") return <main className="video-screen">
    <h1 className="video-heading">Crossover Arm Stretch</h1>
    <div className="video-content">
      {video.status === "loading" && <p role="status">Loading video…</p>}
      {video.status === "error" && <div role="alert"><p>Could not load the video.</p><button type="button" onClick={() => void playCrossoverVideo()}>Try again</button></div>}
      {video.status === "ready" && <video className="exercise-video" src={video.url} controls autoPlay playsInline aria-label="Crossover Arm Stretch video" />}
    </div>
    <div className="video-actions"><button className="assessment-button video-back" type="button" onClick={back}>Back</button><button className="assessment-button primary" type="button" disabled={video.status !== "ready"} onClick={() => navigation.openPresentation("workout")}>Continue</button></div>
  </main>;
  return (
    <main className="assessment">
      <div className="assessment-content">
        <p className="brand">✳ OrthoSight</p>
        {node && node.type !== "diagnosis" && node.type !== "info" && (
          <div className="navigation">{button("Start Over", restart)}</div>
        )}
        {assessment.error && (
          <>
            <p role="alert" className="error">
              {assessment.error}
            </p>
            {assessment.canRetry && button("Retry", assessment.retry)}
          </>
        )}
        {assessment.saveError && (
          <>
            <p role="alert" className="error">
              {assessment.saveError}
            </p>
            {button("Retry saving", assessment.retrySave)}
          </>
        )}
        {assessment.saved && !node && (
          <section className="section">
            <h1 className="title">Your saved assessment</h1>
            <p className="body">
              Continue where you left off, or start a new assessment.
            </p>
            {button(
              assessment.saved.step.node.type === "diagnosis" &&
                !assessment.saved.step.node.handoff
                ? "View results"
                : "Resume",
              () => {
                void assessment.resume();
              },
            )}
            {button("Start new", restart)}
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
        {node && (
          <NodeScreen
            node={node}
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
