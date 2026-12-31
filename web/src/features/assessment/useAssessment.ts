import { useCallback, useEffect, useRef, useState } from "react";
import { apiBase, decision, exercisePlan } from "../../api/client";
import type { DecisionRequest, Node } from "../../api/contracts";
import {
  deleteSnapshot,
  discardUnavailableSnapshot,
  emptyDraft,
  loadSnapshot,
  saveSnapshot,
} from "../../storage/repository";
import type { Draft, Snapshot, Step } from "../../storage/repository";
import { contextForPath, recordsFor } from "./records";
// Accept only the known neck and upper-back additions when replaying a saved root.
function sameSavedNode(live: Node, saved: Node): boolean {
  if (JSON.stringify(live) === JSON.stringify(saved)) return true;
  if (live.type !== "body_map" || saved.type !== "body_map" || live.id !== "0100" || saved.id !== "0100") return false;
  const upperBack = live.hotspots.filter((spot) => spot.value === "upper_back");
  const savedUpperBack = saved.hotspots.filter((spot) => spot.value === "upper_back");
  const legacyUpperBack = savedUpperBack.length === 1 && savedUpperBack[0]?.nextNodeId === "UB100" &&
    JSON.stringify({ ...savedUpperBack[0], nextNodeId: "0150" }) === JSON.stringify(upperBack[0]);
  const beforeUpperBack = upperBack.length === 1 && upperBack[0]?.enabled === true &&
    upperBack[0].nextNodeId === "0150" && upperBack[0].svgRegionId === "region_upper_back" &&
    upperBack[0].label === "Upper Back" && (legacyUpperBack || savedUpperBack.length === 0)
    ? { ...live, hotspots: live.hotspots.filter((spot) => spot.value !== "upper_back") }
    : live;
  const beforeSavedUpperBack = legacyUpperBack
    ? { ...saved, hotspots: saved.hotspots.filter((spot) => spot.value !== "upper_back") }
    : saved;
  if (JSON.stringify(beforeUpperBack) === JSON.stringify(beforeSavedUpperBack)) return true;
  const currentNeck = beforeUpperBack.hotspots.filter((spot) => spot.value === "neck");
  if (currentNeck.length !== 1 || currentNeck[0]?.label !== "Neck" || currentNeck[0]?.enabled !== true || currentNeck[0]?.nextNodeId !== "0140") return false;
  const legacy = {
    ...beforeUpperBack,
    hotspots: beforeUpperBack.hotspots.map((spot) => spot.value === "neck"
      ? { ...spot, label: "Neck / Upper Back (Coming Soon)", enabled: false, nextNodeId: "0900" }
      : spot),
  };
  return JSON.stringify(legacy) === JSON.stringify(beforeSavedUpperBack);
}

export function useAssessment(userId?: string) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [saved, setSaved] = useState<Snapshot | null>(null);
  const [hydrating, setHydrating] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [storageError, setStorageError] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const revision = useRef(0);
  const pending = useRef(false);
  const needsVerification = useRef(false);
  const [retryRequest, setRetryRequest] = useState<DecisionRequest | null>(
    null,
  );
  const current = useRef<Snapshot | null>(null);
  const persist = useCallback((next: Snapshot) => {
    current.current = next;
    setSnapshot(next);
    void (userId ? saveSnapshot(next, userId) : saveSnapshot(next))
      .then(() => setSaveError(null))
      .catch((error: unknown) => {
        console.error("Could not save assessment:", error);
        setSaveError(
          "Could not save your assessment on this device. Keep the app open and try again.",
        );
      });
  }, [userId]);
  const start = useCallback(async () => {
    const id = ++revision.current;
    needsVerification.current = false;
    setRetryRequest(null);
    pending.current = true;
    setBusy(true);
    setError(null);
    setSaved(null);
    current.current = null;
    setSnapshot(null);
    try {
      await deleteSnapshot(userId);
      const result = await decision({});
      if (id === revision.current)
        persist({
          version: 1,
          origin: apiBase,
          step: {
            node: result.node,
            context: result.patientContext,
            answers: [],
            questionnaires: [],
          },
          history: [],
          draft: emptyDraft(),
          plan: null,
        });
    } catch (error) {
      console.error("Could not start assessment:", error);
      if (id === revision.current)
        setError(
          "We could not start the assessment or clear saved progress. Please try again.",
        );
    } finally {
      if (id === revision.current) {
        pending.current = false;
        setBusy(false);
        setHydrating(false);
      }
    }
  }, [persist, userId]);
  useEffect(() => {
    let active = true;
    const revisionRef = revision;
    const loadRevision = revision.current;
    void loadSnapshot(userId)
      .then((value) => {
        if (!active || revision.current !== loadRevision) return;
        if (value) {
          setSaved(value);
          setHydrating(false);
        } else void start();
      })
      .catch((error: unknown) => {
        console.error("Could not load saved assessment:", error);
        if (active && revision.current === loadRevision) {
          setHydrating(false);
          setStorageError(true);
          setError(
            "Saved assessment could not be opened. You can discard it and start a new assessment.",
          );
        }
      });
    return () => {
      active = false;
      revisionRef.current++;
    };
  }, [start, userId]);
  const recoverStorage = async () => {
    if (pending.current) return;
    const id = ++revision.current;
    pending.current = true;
    setBusy(true);
    setError(null);
    try {
      await discardUnavailableSnapshot(userId);
      if (id !== revision.current) return;
      setStorageError(false);
      pending.current = false;
      await start();
    } catch (error) {
      console.error("Could not discard saved assessment:", error);
      if (id === revision.current)
        setError(
          "Could not discard the unreadable assessment. Check device storage and try again.",
        );
    } finally {
      if (id === revision.current) {
        pending.current = false;
        setBusy(false);
      }
    }
  };
  const resume = async () => {
    if (!saved || pending.current) return;
    needsVerification.current = true;
    current.current = saved;
    setSnapshot(saved);
    setSaved(null);
    setError(null);
  };
  const verifySavedPath = async (state: Snapshot) => {
    if (!needsVerification.current) return;
    let result = await decision({});
    const steps = [...state.history, state.step];
    for (let i = 0; i < steps.length; i++) {
      const expected = steps[i];
      if (
        !expected ||
        !sameSavedNode(result.node, expected.node) ||
        JSON.stringify(result.patientContext) !==
          JSON.stringify(expected.context)
      )
        throw new Error("Assessment changed");
      if (i < steps.length - 1) {
        if (!expected.request) throw new Error("Missing replay request");
        result = await decision({
          ...expected.request,
          nodeId: expected.node.id,
          patientContext: expected.context,
        });
        if (!result.nextNode) throw new Error("Missing next step");
        result = {
          ...result,
          node: result.nextNode,
        };
      }
    }
  };
  const advance = async (payload: DecisionRequest) => {
    const state = current.current;
    if (!state || pending.current) return;
    const id = ++revision.current;
    setRetryRequest(payload);
    pending.current = true;
    setBusy(true);
    setError(null);
    try {
      await verifySavedPath(state);
      if (id !== revision.current) return;
      needsVerification.current = false;
      let result = await decision({
        ...payload,
        nodeId: state.step.node.id,
        patientContext: state.step.context,
      });
      if (!result.nextNode) throw new Error("Missing next step");
      const records = recordsFor(state.step.node, payload);
      let step: Step = {
        node: result.nextNode,
        context: result.patientContext,
        answers: [...state.step.answers, ...records.answers],
        questionnaires: [
          ...state.step.questionnaires,
          ...records.questionnaires,
        ],
      };
      const handoffs: Step[] = [];
      while (step.node.type === "diagnosis" && step.node.handoff) {
        if (handoffs.some((item) => item.node.id === step.node.id)) throw new Error("Repeated handoff");
        handoffs.push({ ...step, request: {} });
        result = await decision({ nodeId: step.node.id, patientContext: step.context });
        if (!result.nextNode) throw new Error("Missing next step");
        step = { ...step, node: result.nextNode, context: result.patientContext };
      }
      if (id === revision.current) {
        const nextDraft = emptyDraft();
        if (
          state.step.node.type === "body_map" &&
          (result.nextNode.type === "body_map" || result.nextNode.id === "0200" || result.nextNode.id === "0200_shoulder")
        ) {
          const { sex, affectedSide } = state.draft.profile;
          if (
            state.draft.bodyMapProfile &&
            typeof affectedSide === "string"
          ) {
            nextDraft.profile = result.nextNode.id !== "0200_shoulder" && typeof sex === "string" ? { sex, affectedSide } : { affectedSide };
            nextDraft.bodyMapProfile = true;
          }
        }
        setRetryRequest(null);
        persist({
          ...state,
          step,
          history: [
            ...state.history,
            {
              ...state.step,
              request: payload,
              ...(state.draft.bodyMapProfile
                ? {
                    bodyMapProfile: true,
                  }
                : {}),
            },
            ...handoffs,
          ],
          draft: nextDraft,
          plan: null,
        });
      }
    } catch (error) {
      console.error("Could not advance assessment:", error);
      if (id === revision.current)
        setError(
          needsVerification.current
            ? "Could not verify saved progress. Retry when online; if the assessment has changed, start over."
            : "We could not load this step. Please try again.",
        );
    } finally {
      if (id === revision.current) {
        pending.current = false;
        setBusy(false);
      }
    }
  };
  const back = () => {
    const state = current.current;
    if (!state) return;
    let index = state.history.length - 1;
    while (index >= 0) {
      const node = state.history[index]?.node;
      if (!node || node.type !== "diagnosis" || !node.handoff) break;
      index--;
    }
    const previous = state.history[index];
    if (!previous) return;
    revision.current++;
    setRetryRequest(null);
    pending.current = false;
    setBusy(false);
    setError(null);
    const draft = emptyDraft();
    draft.flags = previous.request?.selectedRedFlags ?? [];
    if (previous.node.type === "screening" && previous.request?.selectedRedFlags?.length === 0) draft.noWarnings = true;
    draft.ratings = previous.request?.fabqAnswers ?? previous.request?.quickdashAnswers ?? {};
    if (previous.node.type === "patient_profile" && previous.request?.profile) {
      draft.profile = previous.request.profile;
      if (previous.bodyMapProfile) draft.bodyMapProfile = true;
    } else if (previous.node.type === "body_map") {
      const { sex, affectedSide } = state.draft.profile;
      if (
        state.draft.bodyMapProfile &&
        typeof affectedSide === "string"
      ) {
        draft.profile = typeof sex === "string" ? { sex, affectedSide } : { affectedSide };
        draft.bodyMapProfile = true;
      }
    }
    persist({
      ...state,
      step: previous,
      history: state.history.slice(0, index),
      draft,
      plan: null,
    });
  };
  const setDraft = (draft: Draft) => {
    const state = current.current;
    if (state)
      persist({
        ...state,
        draft,
      });
  };
  const retry = () => {
    if (retryRequest) void advance(retryRequest);
  };
  const retrySave = () => {
    setSaveError(null);
    if (current.current) persist(current.current);
  };
  const loadPlan = async () => {
    const state = current.current;
    if (
      !state ||
      state.step.node.type !== "diagnosis" ||
      state.step.node.handoff ||
      pending.current
    )
      return;
    const id = ++revision.current;
    pending.current = true;
    setBusy(true);
    setError(null);
    try {
      await verifySavedPath(state);
      if (id !== revision.current) return;
      needsVerification.current = false;
      const plan = await exercisePlan({
        diagnosis: state.step.node,
        ...contextForPath(state.history),
      });
      if (id === revision.current)
        persist({
          ...state,
          plan,
        });
    } catch (error) {
      console.error("Could not load recommendations:", error);
      if (id === revision.current)
        setError(
          needsVerification.current
            ? "Could not verify saved progress. Retry when online or start over."
            : "Could not find recommendations. Please try again.",
        );
    } finally {
      if (id === revision.current) {
        pending.current = false;
        setBusy(false);
      }
    }
  };
  return {
    step: snapshot?.step ?? null,
    history: snapshot?.history ?? [],
    draft: snapshot?.draft ?? emptyDraft(),
    plan: snapshot?.plan ?? null,
    saved,
    hydrating,
    busy,
    error,
    storageError,
    saveError,
    canRetry: !!retryRequest,
    retry,
    retrySave,
    start,
    recoverStorage,
    resume,
    advance,
    back,
    setDraft,
    loadPlan,
  };
}
