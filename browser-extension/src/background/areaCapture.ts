import {
  validateBrowserCapturePayload,
  BROWSER_CAPTURE_LIMITS,
  type BrowserCapturePayloadV1,
} from "@anchoris/capture-contract";
import { LOG_PREFIX } from "../shared/constants";
import { isSupportedCaptureUrl } from "../shared/urlPolicy";
import { deliverCapturePayload } from "../transport";
import { logCaptureDiagnostic } from "./captureDiagnostics";
import { tryOpenPopupAfterAreaCapture } from "./openPopupAfterCapture";

const AREA_PICKER_FILE = "areaPicker.js";

export type AreaCaptureStartResult =
  | { ok: true }
  | { ok: false; code: string; message: string; detail?: string };

export type AreaCaptureRuntimeMessage =
  | { type: "AREA_CAPTURE_COMPLETED"; payload: BrowserCapturePayloadV1 }
  | { type: "AREA_CAPTURE_CANCELLED" }
  | { type: "AREA_CAPTURE_FAILED"; code: string; message: string };

export type AreaCaptureHandleResult = {
  openPopupOk?: boolean;
  savedToApp?: boolean;
  bridgeError?: string;
};

export async function startAreaPickerInTab(
  tabId: number,
  sourceUrl: string,
): Promise<AreaCaptureStartResult> {
  if (!isSupportedCaptureUrl(sourceUrl)) {
    return {
      ok: false,
      code: "UNSUPPORTED_PAGE",
      message: "This page cannot be captured.",
    };
  }

  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: [AREA_PICKER_FILE],
    });
    await chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        const start = (
          globalThis as typeof globalThis & {
            __ANCHORIS_START_AREA_PICKER__?: () => void;
          }
        ).__ANCHORIS_START_AREA_PICKER__;
        if (typeof start !== "function") {
          throw new Error("Area picker handler is unavailable on this page.");
        }
        start();
      },
    });
    logCaptureDiagnostic({ stage: "area_picker_started", sourceUrl, ok: true });
    return { ok: true };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logCaptureDiagnostic({
      stage: "area_picker_injection_failed",
      sourceUrl,
      errorCode: "AREA_PICKER_INJECTION_FAILED",
      errorMessage,
    });
    return {
      ok: false,
      code: "AREA_PICKER_INJECTION_FAILED",
      message: "Could not start area selection.",
      detail: errorMessage,
    };
  }
}

export async function handleAreaCaptureRuntimeMessage(
  message: AreaCaptureRuntimeMessage,
  sourceUrl?: string,
): Promise<AreaCaptureHandleResult | void> {
  if (message.type === "AREA_CAPTURE_CANCELLED") {
    logCaptureDiagnostic({
      stage: "area_picker_cancelled",
      sourceUrl,
      errorCode: "AREA_PICKER_CANCELLED",
    });
    return;
  }

  if (message.type === "AREA_CAPTURE_FAILED") {
    logCaptureDiagnostic({
      stage: "area_capture_failed",
      sourceUrl,
      errorCode: message.code,
      errorMessage: message.message,
    });
    return;
  }

  const validation = validateBrowserCapturePayload(message.payload);
  if (!validation.ok) {
    const validationErrors = validation.issues.map(
      (issue) => `${issue.code}${issue.field ? `:${issue.field}` : ""}`,
    );
    logCaptureDiagnostic({
      stage: "area_validation_failed",
      sourceUrl: message.payload.sourceUrl,
      mode: "area",
      ok: false,
      errorCode: "VALIDATION_FAILED",
      validationErrors,
    });
    return;
  }

  const payload = validation.payload;
  const htmlBytes = new TextEncoder().encode(payload.renderedHtml).length;
  if (htmlBytes > BROWSER_CAPTURE_LIMITS.maxRenderedHtmlBytes) {
    logCaptureDiagnostic({
      stage: "area_payload_too_large",
      sourceUrl: payload.sourceUrl,
      mode: "area",
      ok: false,
      errorCode: "PAYLOAD_TOO_LARGE",
      renderedHtmlLength: htmlBytes,
    });
    return;
  }

  const delivery = await deliverCapturePayload(payload);
  if (!delivery.preview.ok) {
    logCaptureDiagnostic({
      stage: "area_transport_failed",
      sourceUrl: payload.sourceUrl,
      mode: "area",
      ok: false,
      errorCode: delivery.preview.code,
      errorMessage: delivery.preview.message,
    });
    return;
  }

  logCaptureDiagnostic({
    stage: "area_capture_complete",
    mode: "area",
    sourceUrl: payload.sourceUrl,
    tagName: payload.area?.tagName,
    selector: payload.area?.selector,
    areaHtmlLength: payload.area?.html.length ?? 0,
    areaTextLength: payload.area?.text.length ?? 0,
    renderedHtmlLength: payload.renderedHtml.length,
    assetCount: payload.assets?.length ?? 0,
    ok: true,
  });

  console.info(LOG_PREFIX, {
    stage: "area_capture_complete",
    mode: "area",
    sourceUrl: payload.sourceUrl,
    tagName: payload.area?.tagName,
    areaHtmlLength: payload.area?.html.length ?? 0,
    areaTextLength: payload.area?.text.length ?? 0,
    assetCount: payload.assets?.length ?? 0,
  });

  const openPopup = await tryOpenPopupAfterAreaCapture(payload.sourceUrl);
  return {
    openPopupOk: openPopup.ok,
    savedToApp: delivery.savedToApp,
    bridgeError: delivery.app && !delivery.app.ok ? delivery.app.message : undefined,
  };
}
