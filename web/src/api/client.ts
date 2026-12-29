import type { DecisionRequest, DecisionResponse, Plan } from "./contracts";
import type { components } from "./generated";
import { parseDecisionResponse, parsePlan } from "./validation";
// Accept existing origin-only deployments and explicit /api bases.
const configuredBase = (import.meta.env.VITE_API_BASE_URL ?? "")
  .trim()
  .replace(/\/+$/, "");
export const apiBase = configuredBase.endsWith("/api")
  ? configuredBase
  : `${configuredBase}/api`;
async function post(
  path: string,
  body: object,
  signal?: AbortSignal,
): Promise<unknown> {
  let url: URL;
  try {
    url = new URL(apiBase, window.location.origin);
  } catch {
    throw new Error("Set a valid API URL.");
  }
  if (
    !["https:", "http:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !url.pathname.endsWith("/api")
  )
    throw new Error("Set a valid API URL ending in /api.");
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) controller.abort();
  else
    signal?.addEventListener("abort", cancel, {
      once: true,
    });
  const timer = setTimeout(cancel, path === "/exercise-plan" ? 120000 : 35000);
  try {
    const response = await fetch(`${apiBase}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok)
      throw new Error(
        `Request to ${path} failed with HTTP ${response.status}.`,
      );
    return (await response.json()) as unknown;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}
export async function decision(
  request: DecisionRequest,
  signal?: AbortSignal,
): Promise<DecisionResponse> {
  return parseDecisionResponse(await post("/decision-tree?includeNeck=true&includeUpperBack=true", request, signal));
}
export async function exercisePlan(
  request: components["schemas"]["AnswerRequest"],
  signal?: AbortSignal,
): Promise<Plan> {
  return parsePlan(await post("/exercise-plan", request, signal));
}
