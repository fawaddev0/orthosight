import * as SQLite from 'expo-sqlite';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { isNode, parsePlan } from '../api/validation';
import { apiBase } from '../api/client';
import type { Context, DecisionRequest, Node, Plan } from '../api/contracts';
import type { components } from '../api/generated';

type RecordItem = components['schemas']['QuestionnaireResponse'];
export interface Draft { profile: Record<string, string | string[]>; flags: string[]; ratings: Record<number, number> }
export interface Step { node: Node; context: Context; answers: RecordItem[]; questionnaires: RecordItem[]; request?: DecisionRequest }
export interface Snapshot { version: 1; origin: string; step: Step; history: Step[]; draft: Draft; plan: Plan | null }
export const emptyDraft = (): Draft => ({profile: {}, flags: [], ratings: {}});
let database: Promise<SQLite.SQLiteDatabase> | undefined;
let queue: Promise<void> = Promise.resolve();
async function open(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync('assessment.db');
  try {
  const cipher = await db.getFirstAsync<Record<string, string>>('PRAGMA cipher_version');
  if (!cipher || !Object.values(cipher).some(Boolean)) throw new Error('Encrypted storage is unavailable.');
  let key = await SecureStore.getItemAsync('assessment-database-key');
  if (!key) {
    // An existing encrypted database cannot be queried without its original key.
    try { await db.getFirstAsync('SELECT count(*) FROM sqlite_master'); } catch { throw new Error('The assessment encryption key is unavailable.'); }
    key = Array.from(await Crypto.getRandomBytesAsync(32), byte => byte.toString(16).padStart(2, '0')).join('');
    await SecureStore.setItemAsync('assessment-database-key', key);
  }
  if (!/^[0-9a-f]{64}$/.test(key)) throw new Error('The assessment encryption key is invalid.');
  await db.execAsync(`PRAGMA key = "x'${key}'"`);
  await db.execAsync('CREATE TABLE IF NOT EXISTS assessment (id INTEGER PRIMARY KEY CHECK (id = 1), snapshot TEXT NOT NULL)');
  return db;
  } catch (error) { await db.closeAsync(); throw error; }
}
const getDb = () => database ??= open().catch(error => { database = undefined; throw error; });
const object = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const stringArray = (value: unknown): value is string[] => Array.isArray(value) && value.every(item => typeof item === 'string');
const contextValues = (value: unknown): boolean => object(value) && Object.values(value).every(item => typeof item === 'string' || typeof item === 'boolean' || stringArray(item));
const records = (value: unknown): boolean => Array.isArray(value) && value.every(item => object(item) && typeof item.question_id === 'string' && typeof item.question === 'string' && typeof item.answer === 'string');
function validStep(value: unknown): value is Step {
  if (!object(value)) return false;
  return isNode(value.node) && contextValues(value.context) && records(value.answers) && records(value.questionnaires) && (value.request === undefined || object(value.request));
}
export function parseSnapshot(value: unknown): Snapshot {
  if (!object(value) || value.version !== 1 || value.origin !== apiBase || !validStep(value.step) || !Array.isArray(value.history) || !value.history.every(validStep) || !object(value.draft)) throw new Error('Saved assessment is incompatible.');
  const d = value.draft;
  if (!object(d.profile) || !Object.values(d.profile).every(item => typeof item === 'string' || stringArray(item)) || !stringArray(d.flags) || !object(d.ratings) || !Object.values(d.ratings).every(v => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 6)) throw new Error('Saved assessment is invalid.');
  const node = value.step.node;
  if (node.type === 'patient_profile' && Object.entries(d.profile as Record<string, string | string[]>).some(([key, input]) => {
    const field = node.fields.find(item => item.key === key);
    const selected = Array.isArray(input) ? input : [input];
    return !field || (field.inputType === 'single_select' && Array.isArray(input)) || (field.inputType === 'multi_select' && !Array.isArray(input)) || selected.some(choice => !field.options.some(option => option.value === choice)) || (selected.includes('none') && selected.length > 1);
  })) throw new Error('Saved profile is incompatible.');
  if (node.type === 'screening' && d.flags.some(flag => !node.redFlags.some(item => item.id === flag))) throw new Error('Saved screening is incompatible.');
  if (node.type === 'questionnaire_eval') {
    const fabq = node.questionnaireId?.toUpperCase() === 'FABQ' || (!node.questionnaireId && Number(node.id) < 4000);
    if (Object.entries(d.ratings).some(([key, rating]) => !Number.isInteger(Number(key)) || Number(key) < 1 || Number(key) > (fabq ? 16 : 11) || typeof rating !== 'number' || rating < (fabq ? 0 : 1) || rating > (fabq ? 6 : 5))) throw new Error('Saved questionnaire is incompatible.');
  }
  if (value.plan !== null) parsePlan(value.plan);
  return value as unknown as Snapshot;
}
export async function loadSnapshot(): Promise<Snapshot | null> {
  await queue;
  const row = await (await getDb()).getFirstAsync<{snapshot: string}>('SELECT snapshot FROM assessment WHERE id = 1');
  return row ? parseSnapshot(JSON.parse(row.snapshot) as unknown) : null;
}
function enqueue(work: () => Promise<void>): Promise<void> {
  const next = queue.catch(() => {}).then(work);
  queue = next;
  return next;
}
export function saveSnapshot(snapshot: Snapshot): Promise<void> {
  const serialized = JSON.stringify(snapshot);
  return enqueue(async () => { await (await getDb()).runAsync('INSERT OR REPLACE INTO assessment (id, snapshot) VALUES (1, ?)', serialized); });
}
export function deleteSnapshot(): Promise<void> {
  return enqueue(async () => { await (await getDb()).runAsync('DELETE FROM assessment WHERE id = 1'); });
}

// Called only after the user confirms that unreadable saved progress may be discarded.
export function discardUnavailableSnapshot(): Promise<void> {
  return enqueue(async () => {
    if (database) { const db = await database.catch(() => null); if (db) await db.closeAsync(); database = undefined; }
    await SQLite.deleteDatabaseAsync('assessment.db');
    await SecureStore.deleteItemAsync('assessment-database-key');
  });
}
