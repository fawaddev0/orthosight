import { afterEach, expect, test, vi } from "vitest";
import cases from "../test/fixtures/decision-cases.json";
import type { Snapshot } from "./repository";
import type { Node } from "../api/contracts";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});
function storage() {
  let stored: string | undefined;
  const writes: string[] = [];
  let fail = false;
  const close = vi.fn();
  const db = {
    close,
    onversionchange: null,
    transaction: () => {
      const tx = {
        oncomplete: null as null | (() => void),
        onerror: null as null | (() => void),
        onabort: null as null | (() => void),
        error: new Error("storage full"),
        objectStore: () => store,
      };
      const read = {
        onsuccess: null as null | (() => void),
        result: undefined as string | undefined,
      };
      const store = {
        put: (value: string) => {
          if (!fail) {
            stored = value;
            writes.push(value);
          }
        },
        delete: () => {
          stored = undefined;
          writes.push("delete");
        },
        clear: () => {
          stored = undefined;
          writes.push("clear");
        },
        get: () => read,
      };
      queueMicrotask(() => {
        read.result = stored;
        read.onsuccess?.();
        if (fail) tx.onerror?.();
        else tx.oncomplete?.();
      });
      return tx;
    },
  };
  const open = vi.fn(() => {
    const request = {
      result: db,
      error: null,
      onsuccess: null as null | (() => void),
      onerror: null,
      onblocked: null,
      onupgradeneeded: null,
    };
    queueMicrotask(() => request.onsuccess?.());
    return request;
  });
  vi.stubGlobal("indexedDB", { open });
  return {
    writes,
    close,
    open,
    fail: () => {
      fail = true;
    },
    recover: () => {
      fail = false;
    },
  };
}
function snapshot(): Snapshot {
  return {
    version: 1,
    origin: "/api",
    step: {
      node: cases.cases[0]!.response.node as Node,
      context: {},
      answers: [],
      questionnaires: [],
    },
    history: [],
    draft: { profile: {}, flags: [], ratings: {} },
    plan: null,
  };
}
test("serializes drafts and delete, then supports fresh save/load and discard", async () => {
  const fake = storage();
  const repository = await import("./repository");
  const first = snapshot();
  const second = {
    ...first,
    draft: { ...first.draft, profile: { sex: "female" } },
  };
  await Promise.all([
    repository.saveSnapshot(first),
    repository.saveSnapshot(second),
    repository.deleteSnapshot(),
  ]);
  expect(
    fake.writes.map((value) =>
      value === "delete"
        ? "delete"
        : (JSON.parse(value).draft.profile.sex ?? "empty"),
    ),
  ).toEqual(["empty", "female", "delete"]);
  expect(await repository.loadSnapshot()).toBeNull();
  await repository.saveSnapshot(second);
  expect(await repository.loadSnapshot()).toEqual(second);
  await repository.discardUnavailableSnapshot();
  expect(await repository.loadSnapshot()).toBeNull();
});
test("failed transaction does not poison future queued writes", async () => {
  const fake = storage();
  const repository = await import("./repository");
  fake.fail();
  await expect(repository.saveSnapshot(snapshot())).rejects.toThrow(
    "storage full",
  );
  fake.recover();
  await repository.saveSnapshot(snapshot());
  expect(await repository.loadSnapshot()).toEqual(snapshot());
});
test("closes late connection after blocked open and permits retry", async () => {
  const fake = storage();
  let blockedRequest: ReturnType<typeof fake.open> | undefined;
  fake.open.mockImplementationOnce(() => {
    blockedRequest = {
      result: {
        close: fake.close,
        onversionchange: null,
        transaction: () => {
          throw new Error("unused");
        },
      },
      error: null,
      onsuccess: null,
      onerror: null,
      onblocked: null,
      onupgradeneeded: null,
    };
    queueMicrotask(() => {
      const blocked = blockedRequest?.onblocked as unknown as
        (() => void) | null;
      blocked?.();
    });
    return blockedRequest;
  });
  const repository = await import("./repository");
  await expect(repository.loadSnapshot()).rejects.toThrow("blocked");
  blockedRequest?.onsuccess?.();
  expect(fake.close).toHaveBeenCalledOnce();
  await expect(repository.loadSnapshot()).resolves.toBeNull();
});
