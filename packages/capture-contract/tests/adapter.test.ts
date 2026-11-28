import assert from "node:assert/strict";
import {
  BROWSER_CAPTURE_SCHEMA_VERSION,
  browserPayloadToExistingCapturePayload,
} from "../src/index";

const browserPayload = {
  schemaVersion: BROWSER_CAPTURE_SCHEMA_VERSION,
  source: "browser-extension" as const,
  mode: "selection" as const,
  sourceUrl: "https://news.example/story",
  canonicalUrl: "https://news.example/story",
  title: "Story",
  renderedHtml: "<html><body><article>full</article></body></html>",
  selectedHtml: "<p>excerpt</p>",
  selectedText: "excerpt",
  author: "Reporter",
  publishedAt: "2024-01-02T00:00:00.000Z",
  capturedAt: "2024-01-03T00:00:00.000Z",
  destination: { projectId: 42 },
};

const mapped = browserPayloadToExistingCapturePayload(browserPayload);

assert.equal(mapped.sourceUrl, browserPayload.sourceUrl);
assert.equal(mapped.finalUrl, browserPayload.sourceUrl);
assert.equal(mapped.canonicalUrl, browserPayload.canonicalUrl);
assert.equal(mapped.title, browserPayload.title);
assert.equal(mapped.html, browserPayload.selectedHtml);
assert.equal(mapped.captureMode, "selection");
assert.equal(mapped.author, browserPayload.author);
assert.equal(mapped.publishedAt, browserPayload.publishedAt);
assert.equal(mapped.targetProjectId, 42);

const pageMapped = browserPayloadToExistingCapturePayload({
  ...browserPayload,
  mode: "page",
  selectedHtml: undefined,
  selectedText: undefined,
});
assert.equal(pageMapped.captureMode, "full-page");
assert.equal(pageMapped.html, browserPayload.renderedHtml);

const areaMapped = browserPayloadToExistingCapturePayload({
  ...browserPayload,
  mode: "area",
  area: {
    html: "<section><p>Area excerpt</p></section>",
    text: "Area excerpt",
  },
  renderedHtml: "<html><body><section><p>Area excerpt</p></section></body></html>",
  selectedHtml: undefined,
  selectedText: undefined,
});
assert.equal(areaMapped.captureMode, "area");
assert.equal(areaMapped.html, "<section><p>Area excerpt</p></section>");

console.log("capture-contract adapter tests passed");
