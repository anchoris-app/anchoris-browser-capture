import type { BrowserCaptureMode } from "@anchoris/capture-contract";
import type { CapturePageResult } from "../content/capturePage";
import { LOG_PREFIX } from "../shared/constants";
import { logCaptureDiagnostic } from "./captureDiagnostics";

const CAPTURE_FILE = "capturePage.js";

type InjectedCaptureResponse =
  | CapturePageResult
  | {
      ok: false;
      code: string;
      message: string;
      detail?: string;
    };

function isCapturePageResult(value: unknown): value is CapturePageResult {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  return typeof (value as { ok?: unknown }).ok === "boolean";
}

function userMessageForCode(code: string): string {
  switch (code) {
    case "HANDLER_MISSING":
      return "Anchoris could not prepare this page.";
    case "INJECTION_EMPTY_RESULT":
    case "RESULT_UNWRAP_FAILED":
      return "Anchoris could not prepare this page.";
    case "HANDLER_THROWN":
    case "EMPTY_DOCUMENT":
    case "EMPTY_RENDERED_HTML":
      return "This page did not return readable content.";
    case "VALIDATION_FAILED":
    case "CONTRACT_INVALID":
      return "Anchoris could not prepare this page.";
    case "PAYLOAD_TOO_LARGE":
      return "The captured page was too large.";
    case "UNSUPPORTED_PAGE":
      return "This page cannot be captured from the browser.";
    case "SELECTION_EMPTY":
      return "Select text on the page to capture a selection.";
    default:
      return "Anchoris could not prepare this page.";
  }
}

export function toCaptureFailure(
  code: string,
  message: string,
  detail?: string,
): Extract<CapturePageResult, { ok: false }> {
  return {
    ok: false,
    code,
    message: userMessageForCode(code) || message,
    ...(detail ? { detail } : {}),
  } as Extract<CapturePageResult, { ok: false }>;
}

/**
 * Inject the capture IIFE, then invoke the handler in a second ISOLATED-world call.
 */
export async function runCaptureInTab(
  tabId: number,
  mode: BrowserCaptureMode,
  sourceUrl: string,
): Promise<CapturePageResult> {
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: [CAPTURE_FILE],
    });
    logCaptureDiagnostic({ stage: "inject_file_ok", sourceUrl });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logCaptureDiagnostic({
      stage: "inject_file_failed",
      sourceUrl,
      errorCode: "SCRIPT_INJECTION_FAILED",
      errorMessage,
    });
    return toCaptureFailure("SCRIPT_INJECTION_FAILED", errorMessage, errorMessage);
  }

  let injections: chrome.scripting.InjectionResult[] | undefined;
  try {
    injections = await chrome.scripting.executeScript({
      target: { tabId },
      func: (captureMode: BrowserCaptureMode) => {
        try {
          const capture = (
            globalThis as typeof globalThis & {
              __ANCHORIS_CAPTURE__?: (options: { mode: BrowserCaptureMode }) => unknown;
            }
          ).__ANCHORIS_CAPTURE__;

          if (typeof capture !== "function") {
            return {
              ok: false as const,
              code: "HANDLER_MISSING",
              message: "Capture handler is unavailable on this page.",
            };
          }

          const result = capture({ mode: captureMode });
          return result;
        } catch (error) {
          return {
            ok: false as const,
            code: "HANDLER_THROWN",
            message: error instanceof Error ? error.message : "Capture handler threw an error.",
          };
        }
      },
      args: [mode],
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logCaptureDiagnostic({
      stage: "invoke_handler_failed",
      sourceUrl,
      errorCode: "SCRIPT_INJECTION_FAILED",
      errorMessage,
    });
    return toCaptureFailure("SCRIPT_INJECTION_FAILED", errorMessage, errorMessage);
  }

  const injection = injections?.[0];
  const rawResult = injection?.result as InjectedCaptureResponse | undefined;

  logCaptureDiagnostic({
    stage: "invoke_handler_result",
    sourceUrl,
    injectionCount: injections?.length ?? 0,
    hasInjectionResult: rawResult !== undefined,
    resultType: rawResult === null ? "null" : typeof rawResult,
    hasHandler: rawResult !== undefined,
  });

  if (!injection || rawResult === undefined) {
    logCaptureDiagnostic({
      stage: "result_unwrap_failed",
      sourceUrl,
      errorCode: "INJECTION_EMPTY_RESULT",
    });
    return toCaptureFailure(
      "INJECTION_EMPTY_RESULT",
      "Capture injection returned no result.",
    );
  }

  if (!isCapturePageResult(rawResult)) {
    logCaptureDiagnostic({
      stage: "result_unwrap_failed",
      sourceUrl,
      errorCode: "RESULT_UNWRAP_FAILED",
      resultType: typeof rawResult,
    });
    return toCaptureFailure(
      "RESULT_UNWRAP_FAILED",
      "Capture injection returned an unexpected result shape.",
    );
  }

  if (!rawResult.ok) {
    logCaptureDiagnostic({
      stage: "handler_returned_error",
      sourceUrl,
      ok: false,
      errorCode: rawResult.code,
      errorMessage: rawResult.message,
    });
    return {
      ok: false,
      code: rawResult.code,
      message: userMessageForCode(rawResult.code) || rawResult.message,
    };
  }

  const payload = rawResult.payload;
  logCaptureDiagnostic({
    stage: "handler_returned_payload",
    sourceUrl: payload.sourceUrl,
    ok: true,
    titleLength: payload.title.length,
    htmlLength: payload.renderedHtml.length,
    textLength: payload.renderedHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().length,
    assetCount: payload.assets?.length ?? 0,
  });

  return rawResult;
}

export function logUnexpectedCaptureError(stage: string, error: unknown, sourceUrl?: string): void {
  const errorMessage = error instanceof Error ? error.message : String(error);
  console.warn(LOG_PREFIX, "Capture failed.", errorMessage);
  logCaptureDiagnostic({
    stage,
    sourceUrl,
    errorCode: "UNKNOWN",
    errorMessage,
  });
}
