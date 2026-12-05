import type { DecisionRequest, DecisionResponse, Plan } from './contracts';
import type { components } from './generated';
import { parseDecisionResponse, parsePlan } from './validation';
export const apiBase = (process.env.EXPO_PUBLIC_API_BASE_URL ?? (__DEV__ ? 'http://10.0.2.2:8000/api' : 'https://orthosight.vercel.app/api')).replace(/\/+$/, '');
async function post(path: string, body: object, signal?: AbortSignal): Promise<unknown> {
  let url: URL;
  try { url = new URL(apiBase); } catch { throw new Error('Set a valid API URL.'); }
  if (!['https:', 'http:'].includes(url.protocol) || (url.protocol === 'http:' && !__DEV__) || url.username || url.password || url.search || url.hash || !url.pathname.endsWith('/api')) throw new Error('Set a valid API URL ending in /api.');
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) controller.abort(); else signal?.addEventListener('abort', cancel, {once: true});
  const timer = setTimeout(cancel, 35000);
  try {
    const response = await fetch(`${apiBase}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: controller.signal });
    if (!response.ok) throw new Error(`Request to ${path} failed with HTTP ${response.status}.`);
    return await response.json() as unknown;
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', cancel); }
}
export async function decision(request: DecisionRequest, signal?: AbortSignal): Promise<DecisionResponse> { return parseDecisionResponse(await post('/decision-tree', request, signal)); }
export async function exercisePlan(request: components['schemas']['AnswerRequest'], signal?: AbortSignal): Promise<Plan> { return parsePlan(await post('/exercise-plan', request, signal)); }
