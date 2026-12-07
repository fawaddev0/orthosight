import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useAssessmentNavigation } from "./useAssessmentNavigation";
beforeEach(() => window.history.replaceState(null, ""));
afterEach(() => vi.restoreAllMocks());
test("in-app Back delegates once to browser; popstate advances controller back exactly once", () => {
  const back = vi.fn();
  const browser = vi.spyOn(window.history, "back").mockImplementation(() => {});
  const push = vi.spyOn(window.history, "pushState");
  const { result, rerender } = renderHook(
    ({ depth }) => useAssessmentNavigation(depth, false, back),
    { initialProps: { depth: 0 } },
  );
  rerender({ depth: 1 });
  rerender({ depth: 2 });
  const target = push.mock.calls[0]![0];
  act(() => result.current.back());
  expect(browser).toHaveBeenCalledOnce();
  expect(back).not.toHaveBeenCalled();
  act(() =>
    window.dispatchEvent(new PopStateEvent("popstate", { state: target })),
  );
  expect(back).toHaveBeenCalledOnce();
  rerender({ depth: 1 });
  expect(push).toHaveBeenCalledTimes(2);
});
test("busy browser Back restores existing entry; reset collapses entries before replacing root", async () => {
  const back = vi.fn();
  const forward = vi
    .spyOn(window.history, "forward")
    .mockImplementation(() => {});
  const go = vi.spyOn(window.history, "go").mockImplementation(() => {});
  const { result, rerender } = renderHook(
    ({ depth, busy }) => useAssessmentNavigation(depth, busy, back),
    { initialProps: { depth: 2, busy: true } },
  );
  act(() =>
    window.dispatchEvent(new PopStateEvent("popstate", { state: null })),
  );
  expect(back).not.toHaveBeenCalled();
  expect(forward).toHaveBeenCalledOnce();
  act(() =>
    window.dispatchEvent(
      new PopStateEvent("popstate", { state: window.history.state }),
    ),
  );
  let reset: Promise<void> = Promise.resolve();
  act(() => {
    reset = result.current.reset();
  });
  expect(go).toHaveBeenCalledWith(-2);
  await act(async () => {
    window.dispatchEvent(new PopStateEvent("popstate", { state: null }));
    await reset;
  });
  rerender({ depth: 0, busy: false });
  act(() =>
    window.dispatchEvent(new PopStateEvent("popstate", { state: null })),
  );
  expect(back).not.toHaveBeenCalled();
});
test("reload adopts existing entries; resume does not duplicate history", () => {
  window.history.replaceState({ assessment: "saved-session", depth: 3 }, "");
  const back = vi.fn();
  const browser = vi.spyOn(window.history, "back").mockImplementation(() => {});
  const push = vi.spyOn(window.history, "pushState");
  const { result, rerender } = renderHook(
    ({ depth }) => useAssessmentNavigation(depth, false, back),
    { initialProps: { depth: 0 } },
  );
  rerender({ depth: 3 });
  expect(push).not.toHaveBeenCalled();
  act(() => result.current.back());
  expect(browser).toHaveBeenCalledOnce();
});
test("resume without browser entries creates one per step; direct root Back does not trap", () => {
  const back = vi.fn();
  const push = vi.spyOn(window.history, "pushState");
  const { rerender } = renderHook(
    ({ depth }) => useAssessmentNavigation(depth, false, back),
    { initialProps: { depth: 0 } },
  );
  act(() =>
    window.dispatchEvent(new PopStateEvent("popstate", { state: null })),
  );
  expect(back).not.toHaveBeenCalled();
  rerender({ depth: 3 });
  expect(push).toHaveBeenCalledTimes(3);
});
test('presentation history moves without undoing assessment answers', () => {
  const back = vi.fn()
  const push = vi.spyOn(window.history, 'pushState')
  const { result, rerender } = renderHook(({ depth }) => useAssessmentNavigation(depth, false, back), { initialProps: { depth: 0 } })
  rerender({ depth: 1 })
  const assessment = push.mock.calls[0]![0]
  act(() => result.current.openPresentation('video'))
  const video = push.mock.calls[1]![0]
  act(() => result.current.openPresentation('workout'))
  act(() => window.dispatchEvent(new PopStateEvent('popstate', { state: video })))
  expect(result.current.presentation).toBe('video')
  expect(back).not.toHaveBeenCalled()
  act(() => window.dispatchEvent(new PopStateEvent('popstate', { state: assessment })))
  expect(result.current.presentation).toBe('assessment')
  act(() => window.dispatchEvent(new PopStateEvent('popstate', { state: null })))
  expect(back).toHaveBeenCalledOnce()
})
test('forward restores video and workout without changing assessment, and reset includes presentation entries', async () => {
  const back = vi.fn()
  const push = vi.spyOn(window.history, 'pushState')
  const go = vi.spyOn(window.history, 'go').mockImplementation(() => {})
  const { result, rerender } = renderHook(({ depth }) => useAssessmentNavigation(depth, false, back), { initialProps: { depth: 0 } })
  rerender({ depth: 1 })
  const root = push.mock.calls[0]![0]
  act(() => result.current.openPresentation('video'))
  const video = push.mock.calls[1]![0]
  act(() => result.current.openPresentation('workout'))
  const workout = push.mock.calls[2]![0]
  act(() => window.dispatchEvent(new PopStateEvent('popstate', {state: root})))
  act(() => window.dispatchEvent(new PopStateEvent('popstate', {state: video})))
  act(() => window.dispatchEvent(new PopStateEvent('popstate', {state: workout})))
  expect(result.current.presentation).toBe('workout')
  expect(back).not.toHaveBeenCalled()
  let reset: Promise<void> = Promise.resolve()
  act(() => { reset = result.current.reset() })
  expect(go).toHaveBeenCalledWith(-3)
  await act(async () => { window.dispatchEvent(new PopStateEvent('popstate', {state: null})); await reset })
  expect(result.current.presentation).toBe('assessment')
})
test('reload normalizes transient presentation', () => {
  window.history.replaceState({assessment: 'session', depth: 2, presentation: 'workout'}, '')
  const { result } = renderHook(() => useAssessmentNavigation(0, false, vi.fn()))
  expect(result.current.presentation).toBe('assessment')
  expect(window.history.state.presentation).toBeUndefined()
})
