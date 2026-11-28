import assert from "node:assert/strict";
import {
  BROWSER_CAPTURE_SCHEMA_VERSION,
  BROWSER_CAPTURE_LIMITS,
  validateBrowserCapturePayload,
} from "../src/index";

const basePayload = {
  schemaVersion: BROWSER_CAPTURE_SCHEMA_VERSION,
  source: "browser-extension" as const,
  mode: "page" as const,
  sourceUrl: "https://example.com/article",
  title: "Sample Article",
  renderedHtml: "<!DOCTYPE html><html><body><p>Hello</p></body></html>",
  capturedAt: new Date().toISOString(),
};

assert.equal(
  validateBrowserCapturePayload({ ...basePayload, destination: { projectId: 42 } }).ok,
  true,
);

assert.equal(
  validateBrowserCapturePayload({ ...basePayload, destination: { projectId: "42" } }).ok,
  true,
);

assert.equal(
  validateBrowserCapturePayload({ ...basePayload, destination: { projectId: "" } }).ok,
  false,
);

assert.equal(
  validateBrowserCapturePayload({ ...basePayload, destination: { projectId: "   " } }).ok,
  false,
);

assert.equal(
  validateBrowserCapturePayload({
    ...basePayload,
    destination: { projectId: "1".repeat(BROWSER_CAPTURE_LIMITS.maxProjectIdDigits + 1) },
  }).ok,
  false,
);

assert.equal(
  validateBrowserCapturePayload({ ...basePayload, destination: { projectId: 12.5 } }).ok,
  false,
);

assert.equal(
  validateBrowserCapturePayload({ ...basePayload, destination: { projectId: true } }).ok,
  false,
);

assert.equal(
  validateBrowserCapturePayload({ ...basePayload, destination: { projectId: "abc" } }).ok,
  false,
);

assert.equal(
  validateBrowserCapturePayload({
    ...basePayload,
    mode: "selection" as const,
    selectedText: "Hello",
    selectedHtml: "<p>Hello</p>",
    destination: { projectId: 7 },
  }).ok,
  true,
);

assert.equal(
  validateBrowserCapturePayload({
    ...basePayload,
    mode: "area" as const,
    area: { html: "<p>Area</p>", text: "Area" },
    destination: { projectId: 3 },
  }).ok,
  true,
);

console.log("capture-contract projectId validation tests passed");
