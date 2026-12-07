import { useEffect, useRef, useState } from "react";
import { useAssessment } from "./features/assessment/useAssessment";
import { AssessmentButton } from "./features/assessment/AssessmentButton";
import { NodeScreen } from "./features/assessment/NodeScreen";
import type { Button } from "./features/assessment/NodeScreen";
import { ConfirmationDialog } from "./features/assessment/ConfirmationDialog";
import { useAssessmentNavigation } from "./features/assessment/useAssessmentNavigation";
import "./App.css";
export default function App() {
  const assessment = useAssessment();
  const loading = assessment.busy || assessment.hydrating;
  const node = assessment.step?.node;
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
