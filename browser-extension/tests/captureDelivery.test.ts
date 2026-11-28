import assert from "node:assert/strict";
import { deliverCapturePayload } from "../src/transport/captureDelivery";
import { saveBridgeConfig } from "../src/transport/bridgeConfig";
import { CAPTURE_PROJECT_STORAGE_KEY } from "../src/transport/capturePreferences";
import { LAST_DELIVERY_KEY } from "../src/transport/developmentPreview";
import type { BrowserCapturePayloadV1 } from "@anchoris/capture-contract";
import { BROWSER_CAPTURE_SCHEMA_VERSION } from "@anchoris/capture-contract";

const payload: BrowserCapturePayloadV1 = {
  schemaVersion: BROWSER_CAPTURE_SCHEMA_VERSION,
  source: "browser-extension",
  mode: "page",
  sourceUrl: "https://example.com/article",
  title: "Sample",
  renderedHtml: "<!doctype html><html><body><p>Hello</p></body></html>",
  capturedAt: new Date().toISOString(),
};

let fetchCalls = 0;
let lastCaptureBody: BrowserCapturePayloadV1 | null = null;
const sessionStorage = new Map<string, unknown>();
const localStorage = new Map<string, unknown>();

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  fetchCalls += 1;
  const url = String(input);
  if (url.endsWith("/v1/health")) {
    return new Response(JSON.stringify({ ok: true, workspaceReady: true }), { status: 200 });
  }
  if (url.endsWith("/v1/capture")) {
    assert.equal(init?.method, "POST");
    assert.equal((init?.headers as Record<string, string>)["X-Anchoris-Bridge-Version"], "1");
    lastCaptureBody = JSON.parse(String(init?.body)) as BrowserCapturePayloadV1;
    return new Response(
      JSON.stringify({
        ok: true,
        captureId: "cap-1",
        path: "Captures/sample.html",
        title: "Sample",
      }),
      { status: 200 },
    );
  }
  if (url.endsWith("/v1/projects")) {
    return new Response(
      JSON.stringify({ ok: true, projects: [{ id: 7, name: "Project A", updatedAt: 1 }] }),
      { status: 200 },
    );
  }
  if (url.endsWith("/v1/open")) {
    assert.equal(init?.method, "POST");
    return new Response(JSON.stringify({ ok: true, opened: true }), { status: 200 });
  }
  return new Response("{}", { status: 404 });
}) as typeof fetch;

(globalThis as typeof globalThis & { chrome: typeof chrome }).chrome = {
  storage: {
    local: {
      async get(key: string) {
        const value = localStorage.get(key);
        return value !== undefined ? { [key]: value } : {};
      },
      async set(values: Record<string, unknown>) {
        for (const [key, value] of Object.entries(values)) {
          localStorage.set(key, value);
        }
      },
      async remove(key: string) {
        localStorage.delete(key);
      },
    },
    session: {
      async set(values: Record<string, unknown>) {
        for (const [key, value] of Object.entries(values)) {
          sessionStorage.set(key, value);
        }
      },
      async get(key: string) {
        const value = sessionStorage.get(key);
        return value !== undefined ? { [key]: value } : {};
      },
    },
  },
} as unknown as typeof chrome;

void (async () => {
  await saveBridgeConfig({
    bridgeUrl: "http://127.0.0.1:49152",
    token: "secret-token",
  });

  localStorage.set(CAPTURE_PROJECT_STORAGE_KEY, 7);

  const connected = await deliverCapturePayload(payload);
  assert.equal(connected.preview.ok, true);
  assert.equal(connected.savedToApp, true);
  assert.equal(connected.app?.ok && connected.app.captureId, "cap-1");
  assert.ok(lastCaptureBody);
  const routedBody: BrowserCapturePayloadV1 = lastCaptureBody as BrowserCapturePayloadV1;
  assert.equal(routedBody.destination?.projectId, 7);

  const delivery = sessionStorage.get(LAST_DELIVERY_KEY) as {
    savedToApp: boolean;
    path?: string;
    title?: string;
  };
  assert.equal(delivery.savedToApp, true);
  assert.equal(delivery.path, "Captures/sample.html");
  assert.equal(delivery.title, "Sample");

  localStorage.clear();
  sessionStorage.clear();
  fetchCalls = 0;
  lastCaptureBody = null;

  const previewOnly = await deliverCapturePayload(payload);
  assert.equal(previewOnly.preview.ok, true);
  assert.equal(previewOnly.savedToApp, false);
  const previewBody = lastCaptureBody;
  assert.equal(previewBody, null);

  console.log("captureDelivery tests passed");
})();
