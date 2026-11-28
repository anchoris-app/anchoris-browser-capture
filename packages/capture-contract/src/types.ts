import type { BROWSER_CAPTURE_SCHEMA_VERSION } from "./version";

export type BrowserCaptureMode = "page" | "selection" | "area";

export type BrowserCaptureAssetKind = "image";

export interface BrowserCaptureAssetV1 {
  originalUrl: string;
  kind: BrowserCaptureAssetKind;
  alt?: string;
  width?: number;
  height?: number;
}

export interface BrowserCapturePayloadV1 {
  schemaVersion: typeof BROWSER_CAPTURE_SCHEMA_VERSION;
  source: "browser-extension";
  mode: BrowserCaptureMode;

  sourceUrl: string;
  canonicalUrl?: string;

  title: string;
  renderedHtml: string;
  selectedHtml?: string;
  selectedText?: string;

  area?: BrowserCaptureAreaInfo;

  author?: string;
  publishedAt?: string;
  siteName?: string;
  language?: string;
  description?: string;

  capturedAt: string;
  browser?: {
    name?: string;
    version?: string;
  };

  page?: {
    baseUrl: string;
    viewportWidth?: number;
    viewportHeight?: number;
  };

  assets?: BrowserCaptureAssetV1[];

  destination?: {
    projectId?: number;
  };
}

export interface BrowserCaptureAreaRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BrowserCaptureAreaInfo {
  html: string;
  text: string;
  selector?: string;
  tagName?: string;
  role?: string;
  ariaLabel?: string;
  rect?: BrowserCaptureAreaRect;
}

/** Mirrors the Rust `CapturePayload` used by `capture_from_payload`. */
export interface ExistingCapturePayload {
  sourceUrl: string;
  finalUrl: string;
  canonicalUrl: string;
  title: string;
  html: string;
  author?: string;
  publishedAt?: string;
  captureMode: string;
  capturedAt: string;
  targetProjectId?: number;
}

export type CaptureValidationIssueCode =
  | "INVALID_SCHEMA_VERSION"
  | "INVALID_SOURCE"
  | "INVALID_MODE"
  | "INVALID_URL"
  | "EMPTY_TITLE"
  | "TITLE_TOO_LONG"
  | "EMPTY_HTML"
  | "HTML_TOO_LARGE"
  | "SELECTED_HTML_TOO_LARGE"
  | "INVALID_CAPTURED_AT"
  | "TOO_MANY_ASSETS"
  | "SELECTION_EMPTY"
  | "AREA_MISSING"
  | "AREA_HTML_EMPTY"
  | "AREA_HTML_TOO_LARGE"
  | "AREA_TEXT_TOO_LARGE"
  | "AREA_SELECTOR_TOO_LONG"
  | "AREA_RECT_INVALID"
  | "INVALID_DESTINATION"
  | "INVALID_PROJECT_ID"
  | "NOT_OBJECT";

export interface CaptureValidationIssue {
  code: CaptureValidationIssueCode;
  field?: string;
  message: string;
}

export type CaptureValidationResult =
  | { ok: true; payload: BrowserCapturePayloadV1 }
  | { ok: false; issues: CaptureValidationIssue[] };
