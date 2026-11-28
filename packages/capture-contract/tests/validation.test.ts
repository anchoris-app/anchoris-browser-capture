import assert from "node:assert/strict";
import {
  BROWSER_CAPTURE_SCHEMA_VERSION,
  validateBrowserCapturePayload,
  BROWSER_CAPTURE_LIMITS,
} from "../src/index";

const basePayload = {
  schemaVersion: BROWSER_CAPTURE_SCHEMA_VERSION,
  source: "browser-extension" as const,
  mode: "page" as const,
  sourceUrl: "https://example.com/article",
  canonicalUrl: "https://example.com/article",
  title: "Sample Article",
  renderedHtml: "<!DOCTYPE html><html><body><p>Hello</p></body></html>",
  capturedAt: new Date().toISOString(),
};

assert.equal(validateBrowserCapturePayload(basePayload).ok, true);

const selectionPayload = {
  ...basePayload,
  mode: "selection" as const,
  selectedText: "Hello",
  selectedHtml: "<p>Hello</p>",
};
assert.equal(validateBrowserCapturePayload(selectionPayload).ok, true);

const badSchema = { ...basePayload, schemaVersion: 2 };
assert.equal(validateBrowserCapturePayload(badSchema).ok, false);

const badUrl = { ...basePayload, sourceUrl: "not-a-url" };
assert.equal(validateBrowserCapturePayload(badUrl).ok, false);

const emptyHtml = { ...basePayload, renderedHtml: "   " };
assert.equal(validateBrowserCapturePayload(emptyHtml).ok, false);

const oversizedHtml = {
  ...basePayload,
  renderedHtml: "x".repeat(BROWSER_CAPTURE_LIMITS.maxRenderedHtmlBytes + 1),
};
assert.equal(validateBrowserCapturePayload(oversizedHtml).ok, false);

const tooManyAssets = {
  ...basePayload,
  assets: Array.from({ length: BROWSER_CAPTURE_LIMITS.maxAssets + 1 }, (_, i) => ({
    originalUrl: `https://example.com/${i}.png`,
    kind: "image" as const,
  })),
};
assert.equal(validateBrowserCapturePayload(tooManyAssets).ok, false);

const badCapturedAt = { ...basePayload, capturedAt: "not-a-date" };
assert.equal(validateBrowserCapturePayload(badCapturedAt).ok, false);

console.log("capture-contract validation tests passed");
