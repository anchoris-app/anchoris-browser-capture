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

const areaPayload = {
  ...basePayload,
  mode: "area" as const,
  area: {
    html: "<section><h1>Hero</h1><p>Area body</p></section>",
    text: "Hero Area body",
    selector: "main > section:nth-of-type(1)",
    tagName: "section",
    rect: { x: 10, y: 20, width: 400, height: 220 },
  },
};

assert.equal(validateBrowserCapturePayload(areaPayload).ok, true);

const missingArea = { ...basePayload, mode: "area" as const };
assert.equal(validateBrowserCapturePayload(missingArea).ok, false);

const emptyAreaHtml = {
  ...areaPayload,
  area: { ...areaPayload.area, html: "   " },
};
assert.equal(validateBrowserCapturePayload(emptyAreaHtml).ok, false);

const oversizedAreaHtml = {
  ...areaPayload,
  area: {
    ...areaPayload.area,
    html: "x".repeat(BROWSER_CAPTURE_LIMITS.maxAreaHtmlBytes + 1),
  },
};
assert.equal(validateBrowserCapturePayload(oversizedAreaHtml).ok, false);

const invalidRect = {
  ...areaPayload,
  area: {
    ...areaPayload.area,
    rect: { x: 0, y: 0, width: -1, height: 10 },
  },
};
assert.equal(validateBrowserCapturePayload(invalidRect).ok, false);

assert.equal(validateBrowserCapturePayload(basePayload).ok, true);

const selectionPayload = {
  ...basePayload,
  mode: "selection" as const,
  selectedText: "Hello",
  selectedHtml: "<p>Hello</p>",
};
assert.equal(validateBrowserCapturePayload(selectionPayload).ok, true);

console.log("capture-contract area validation tests passed");
