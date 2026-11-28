import {
  BROWSER_CAPTURE_SCHEMA_VERSION,
  type BrowserCaptureMode,
  type BrowserCapturePayloadV1,
} from "@anchoris/capture-contract";
import { collectImageAssets } from "./images";
import { extractPageMetadata } from "./metadata";
import { buildSanitizedDocumentSnapshot, snapshotHtmlFromDocument } from "./sanitize";
import { readCurrentSelection } from "./selection";

export type CapturePageOptions = {
  mode: BrowserCaptureMode;
};

export type CapturePageResult =
  | { ok: true; payload: BrowserCapturePayloadV1 }
  | { ok: false; code: string; message: string; detail?: string };

declare global {
  interface Window {
    __ANCHORIS_CAPTURE__?: (options: CapturePageOptions) => CapturePageResult;
  }
}

export function captureCurrentPage(
  options: CapturePageOptions,
  doc: Document = document,
): CapturePageResult {
  try {
    const sourceUrl = doc.location?.href ?? "";
    if (!sourceUrl) {
      return {
        ok: false,
        code: "UNSUPPORTED_PAGE",
        message: "This page cannot be captured.",
      };
    }

    const selection = readCurrentSelection(doc);
    if (options.mode === "selection" && !selection.selectedText) {
      return {
        ok: false,
        code: "SELECTION_EMPTY",
        message: "Select text on the page to capture a selection.",
      };
    }

    const snapshotDoc = buildSanitizedDocumentSnapshot(doc);
    const metadata = extractPageMetadata(doc, sourceUrl);
    const renderedHtml = snapshotHtmlFromDocument(snapshotDoc);
    const assets = collectImageAssets(snapshotDoc, doc.baseURI || sourceUrl);
    const capturedAt = new Date().toISOString();

    if (!renderedHtml.trim() || renderedHtml === "<!DOCTYPE html>\n") {
      return {
        ok: false,
        code: "EMPTY_RENDERED_HTML",
        message: "The page has no capturable HTML.",
      };
    }

    const payload: BrowserCapturePayloadV1 = {
      schemaVersion: BROWSER_CAPTURE_SCHEMA_VERSION,
      source: "browser-extension",
      mode: options.mode,
      sourceUrl,
      canonicalUrl: metadata.canonicalUrl,
      title: metadata.title,
      renderedHtml,
      selectedHtml: selection.selectedHtml,
      selectedText: selection.selectedText || undefined,
      author: metadata.author,
      publishedAt: metadata.publishedAt,
      siteName: metadata.siteName,
      language: metadata.language,
      description: metadata.description,
      capturedAt,
      page: {
        baseUrl: doc.baseURI || sourceUrl,
        viewportWidth: doc.documentElement.clientWidth,
        viewportHeight: doc.documentElement.clientHeight,
      },
      assets: assets.length > 0 ? assets : undefined,
    };

    if (!payload.renderedHtml.trim()) {
      return {
        ok: false,
        code: "EMPTY_DOCUMENT",
        message: "The page has no capturable content.",
      };
    }

    return { ok: true, payload };
  } catch (error) {
    return {
      ok: false,
      code: "HANDLER_THROWN",
      message: error instanceof Error ? error.message : "Capture handler threw an error.",
    };
  }
}

export function registerCapturePageGlobal(): void {
  (
    globalThis as typeof globalThis & {
      __ANCHORIS_CAPTURE__?: (options: CapturePageOptions) => CapturePageResult;
    }
  ).__ANCHORIS_CAPTURE__ = captureCurrentPage;
}

registerCapturePageGlobal();
