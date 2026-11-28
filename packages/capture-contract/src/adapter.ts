import type { BrowserCapturePayloadV1, ExistingCapturePayload } from "./types";

/**
 * Maps a browser-extension capture payload to the Rust `CapturePayload` shape
 * consumed by `capture_from_payload`. Not wired to production in Foundation v1.
 */
export function browserPayloadToExistingCapturePayload(
  browser: BrowserCapturePayloadV1,
): ExistingCapturePayload {
  const canonicalUrl = browser.canonicalUrl?.trim() || browser.sourceUrl;
  const captureMode =
    browser.mode === "selection"
      ? "selection"
      : browser.mode === "area"
        ? "area"
        : "full-page";

  const html =
    browser.mode === "selection" && browser.selectedHtml?.trim()
      ? browser.selectedHtml
      : browser.mode === "area" && browser.area?.html?.trim()
        ? browser.area.html
        : browser.renderedHtml;

  return {
    sourceUrl: browser.sourceUrl,
    finalUrl: browser.sourceUrl,
    canonicalUrl,
    title: browser.title,
    html,
    author: browser.author,
    publishedAt: browser.publishedAt,
    captureMode,
    capturedAt: browser.capturedAt,
    targetProjectId: browser.destination?.projectId,
  };
}
