import { isNode, parsePlan } from "../api/validation";
import { apiBase } from "../api/client";
import type { Context, DecisionRequest, Node, Plan } from "../api/contracts";
import type { components } from "../api/generated";
type RecordItem = components["schemas"]["QuestionnaireResponse"];
export interface Draft {
  profile: Record<string, string | string[]>;
  flags: string[];
  noWarnings?: boolean;
  ratings: Record<number, number>;
  bodyMapProfile?: boolean;
}
export interface Step {
  node: Node;
  context: Context;
  answers: RecordItem[];
  questionnaires: RecordItem[];
  request?: DecisionRequest;
  bodyMapProfile?: boolean;
}
export interface Snapshot {
  version: 1;
  origin: string;
  step: Step;
  history: Step[];
  draft: Draft;
  plan: Plan | null;
}
export const emptyDraft = (): Draft => ({
  profile: {},
  flags: [],
  ratings: {},
});
let database: Promise<IDBDatabase> | undefined;
let queue: Promise<void> = Promise.resolve();
function getDb(): Promise<IDBDatabase> {
  return (database ??= new Promise<IDBDatabase>((resolve, reject) => {
    let blocked = false;
    const request = indexedDB.open("orthosight-assessment", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("assessment");
    request.onerror = () =>
      reject(request.error ?? new Error("Could not open assessment storage."));
    request.onblocked = () => {
      blocked = true;
      reject(new Error("Assessment storage is blocked by another tab."));
    };
    request.onsuccess = () => {
      const db = request.result;
      if (blocked) {
        db.close();
        return;
      }
      db.onversionchange = () => {
        db.close();
        database = undefined;
      };
      resolve(db);
    };
  }).catch((error) => {
    database = undefined;
    throw error;
  }));
}
async function transaction(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => void,
): Promise<void> {
  const db = await getDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("assessment", mode);
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () =>
      reject(tx.error ?? new Error("Could not save assessment."));
    work(tx.objectStore("assessment"));
  });
}
const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const stringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");
const contextValues = (value: unknown): boolean =>
  object(value) &&
  Object.values(value).every(
    (item) =>
      typeof item === "string" ||
      typeof item === "boolean" ||
      stringArray(item),
  );
const records = (value: unknown): boolean =>
  Array.isArray(value) &&
  value.every(
    (item) =>
      object(item) &&
      typeof item.question_id === "string" &&
      typeof item.question === "string" &&
      typeof item.answer === "string",
  );
function validStep(value: unknown): value is Step {
  if (!object(value)) return false;
  return (
    isNode(value.node) &&
    contextValues(value.context) &&
    records(value.answers) &&
    records(value.questionnaires) &&
    (value.request === undefined || object(value.request)) &&
    (value.bodyMapProfile === undefined ||
      typeof value.bodyMapProfile === "boolean")
  );
}
export function parseSnapshot(value: unknown): Snapshot {
  if (
    !object(value) ||
    value.version !== 1 ||
    value.origin !== apiBase ||
    !validStep(value.step) ||
    !Array.isArray(value.history) ||
    !value.history.every(validStep) ||
    !object(value.draft)
  )
    throw new Error("Saved assessment is incompatible.");
  const d = value.draft;
  if (d.bodyMapProfile !== undefined && typeof d.bodyMapProfile !== "boolean")
    throw new Error("Saved assessment is invalid.");
  if (
    !object(d.profile) ||
    !Object.values(d.profile).every(
      (item) => typeof item === "string" || stringArray(item),
    ) ||
    !stringArray(d.flags) ||
    (d.noWarnings !== undefined && typeof d.noWarnings !== "boolean") ||
    (d.noWarnings === true && d.flags.length > 0) ||
    !object(d.ratings) ||
    !Object.values(d.ratings).every(
      (v) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 6,
    )
  )
    throw new Error("Saved assessment is invalid.");
  if (
    d.bodyMapProfile === true &&
    (!object(d.profile) ||
      !["female", "male"].includes(String(d.profile.sex)) ||
      !["left", "right"].includes(String(d.profile.affectedSide)))
  )
    throw new Error("Saved body selection is invalid.");
  const node = value.step.node;
  if (
    node.type === "patient_profile" &&
    Object.entries(d.profile as Record<string, string | string[]>).some(
      ([key, input]) => {
        const field = node.fields.find((item) => item.key === key);
        const selected = Array.isArray(input) ? input : [input];
        return (
          !field ||
          (field.inputType === "single_select" && Array.isArray(input)) ||
          (field.inputType === "multi_select" && !Array.isArray(input)) ||
          selected.some(
            (choice) =>
              !field.options.some((option) => option.value === choice),
          ) ||
          (selected.includes("none") && selected.length > 1)
        );
      },
    )
  )
    throw new Error("Saved profile is incompatible.");
  if (
    node.type === "screening" &&
    d.flags.some((flag) => !node.redFlags.some((item) => item.id === flag))
  )
    throw new Error("Saved screening is incompatible.");
  if (node.type === "questionnaire_eval") {
    const fabq =
      node.questionnaireId?.toUpperCase() === "FABQ" ||
      (!node.questionnaireId && Number(node.id) < 4000);
    if (
      Object.entries(d.ratings).some(
        ([key, rating]) =>
          !Number.isInteger(Number(key)) ||
          Number(key) < 1 ||
          Number(key) > (fabq ? 16 : 11) ||
          typeof rating !== "number" ||
          rating < (fabq ? 0 : 1) ||
          rating > (fabq ? 6 : 5),
      )
    )
      throw new Error("Saved questionnaire is incompatible.");
  }
  if (object(value.plan) && Array.isArray(value.plan.phases)) {
    value.plan = null;
  }
  if (value.plan !== null) parsePlan(value.plan);
  return value as unknown as Snapshot;
}
export async function loadSnapshot(userId = "current"): Promise<Snapshot | null> {
  await queue.catch(() => {});
  let value: unknown;
  await transaction("readonly", (store) => {
    const request = store.get(userId);
    request.onsuccess = () => {
      value = request.result as unknown;
    };
  });
  return value === undefined
    ? null
    : parseSnapshot(JSON.parse(String(value)) as unknown);
}
function enqueue(work: () => Promise<void>): Promise<void> {
  const next = queue.catch(() => {}).then(work);
  queue = next;
  return next;
}
export function saveSnapshot(snapshot: Snapshot, userId = "current"): Promise<void> {
  const serialized = JSON.stringify(snapshot);
  return enqueue(() =>
    transaction("readwrite", (store) => {
      store.put(serialized, userId);
    }),
  );
}
export function deleteSnapshot(userId = "current"): Promise<void> {
  return enqueue(() =>
    transaction("readwrite", (store) => {
      store.delete(userId);
    }),
  );
}
// Clearing the single store is enough to discard invalid snapshots. Unlike deleting
// the database, this cannot leave a blocked deletion that later erases fresh progress.
export function discardUnavailableSnapshot(userId = "current"): Promise<void> {
  return enqueue(() =>
    transaction("readwrite", (store) => {
      if (userId === "current") store.clear();
      else store.delete(userId);
    }),
  );
}
