import {
  validateBrowserCapturePayload,
  BROWSER_CAPTURE_LIMITS,
} from "@anchoris/capture-contract";
import type { BrowserCaptureMode } from "@anchoris/capture-contract";
import { hostnameFromUrl, isSupportedCaptureUrl } from "../shared/urlPolicy";
import { developmentPreviewTransport } from "../transport";
import {
  cancelPairing,
  runOneClickPairing,
} from "../transport/localPairingClient";
import { saveBridgeConfig } from "../transport/bridgeConfig";
import {
  clearBridgeConfig,
  deliverCapturePayload,
  fetchBridgeProjects,
  getLastCaptureDeliveryMeta,
  loadBridgeConfig,
  openCaptureInAnchoris,
  revokeBridgePairing,
  saveSelectedProjectId,
  testBridgeConnection,
} from "../transport";
import { LAST_DELIVERY_KEY, type LastCaptureDeliveryMeta } from "../transport/developmentPreview";
import {
  handleAreaCaptureRuntimeMessage,
  startAreaPickerInTab,
  type AreaCaptureRuntimeMessage,
} from "./areaCapture";
import { logCaptureDiagnostic, summarizePayloadForLog } from "./captureDiagnostics";
import { logUnexpectedCaptureError, runCaptureInTab } from "./captureInjection";
import type {
  BackgroundRequest,
  BackgroundResponse,
  CaptureResult,
  TabStatusResult,
} from "./messages";

async function getActiveTab(): Promise<chrome.tabs.Tab | null> {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0] ?? null;
}

async function readSelectionState(tabId: number): Promise<boolean> {
  try {
    const [injection] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        const selection = document.getSelection();
        return Boolean(selection && !selection.isCollapsed && selection.toString().trim());
      },
    });
    return Boolean(injection?.result);
  } catch {
    return false;
  }
}

async function getTabStatus(): Promise<TabStatusResult> {
  const tab = await getActiveTab();
  if (!tab?.id || !tab.url) {
    return {
      ok: false,
      error: {
        code: "NO_ACTIVE_TAB",
        message: "No active tab is available.",
      },
    };
  }

  const supported = isSupportedCaptureUrl(tab.url);
  const hasSelection = supported ? await readSelectionState(tab.id) : false;

  return {
    ok: true,
    url: tab.url,
    title: tab.title?.trim() || "Untitled page",
    hostname: hostnameFromUrl(tab.url),
    hasSelection,
    supported,
  };
}

function mapPageFailure(
  result: Extract<Awaited<ReturnType<typeof runCaptureInTab>>, { ok: false }>,
): CaptureResult {
  const code = result.code as CaptureResult extends { ok: false }
    ? CaptureResult["error"]["code"]
    : never;
  return {
    ok: false,
    error: {
      code,
      message: result.message,
      detail: "detail" in result ? result.detail : undefined,
    },
  };
}

async function captureFromActiveTab(mode: BrowserCaptureMode): Promise<CaptureResult> {
  const tab = await getActiveTab();
  if (!tab?.id || !tab.url) {
    return {
      ok: false,
      error: {
        code: "NO_ACTIVE_TAB",
        message: "No active tab is available.",
      },
    };
  }

  const sourceUrl = tab.url;

  if (!isSupportedCaptureUrl(sourceUrl)) {
    return {
      ok: false,
      error: {
        code: "UNSUPPORTED_PAGE",
        message: "This page cannot be captured.",
      },
    };
  }

  if (mode === "area") {
    return {
      ok: false,
      error: {
        code: "AREA_CAPTURE_FAILED",
        message: "Use Select area to capture a page region.",
      },
    };
  }

  logCaptureDiagnostic({ stage: "capture_start", sourceUrl, ok: true, mode });

  try {
    const pageResult = await runCaptureInTab(tab.id, mode, sourceUrl);
    if (!pageResult.ok) {
      return mapPageFailure(pageResult);
    }

    const validation = validateBrowserCapturePayload(pageResult.payload);
    if (!validation.ok) {
      const validationErrors = validation.issues.map(
        (issue) => `${issue.code}${issue.field ? `:${issue.field}` : ""}`,
      );
      logCaptureDiagnostic({
        stage: "validation_failed",
        ...summarizePayloadForLog(pageResult.payload),
        ok: false,
        errorCode: "VALIDATION_FAILED",
        validationErrors,
        mode,
      });
      return {
        ok: false,
        error: {
          code: "CONTRACT_INVALID",
          message: "Anchoris could not prepare this page.",
          detail: validationErrors.join(", "),
        },
      };
    }

    const htmlBytes = new TextEncoder().encode(validation.payload.renderedHtml).length;
    if (htmlBytes > BROWSER_CAPTURE_LIMITS.maxRenderedHtmlBytes) {
      logCaptureDiagnostic({
        stage: "payload_too_large",
        ...summarizePayloadForLog(validation.payload),
        ok: false,
        errorCode: "PAYLOAD_TOO_LARGE",
        htmlLength: htmlBytes,
        mode,
      });
      return {
        ok: false,
        error: {
          code: "PAYLOAD_TOO_LARGE",
          message: "The captured page was too large.",
        },
      };
    }

    const delivery = await deliverCapturePayload(validation.payload);
    if (!delivery.preview.ok) {
      logCaptureDiagnostic({
        stage: "transport_failed",
        ...summarizePayloadForLog(validation.payload),
        ok: false,
        errorCode: delivery.preview.code,
        errorMessage: delivery.preview.message,
        mode,
      });
      return {
        ok: false,
        error: {
          code: delivery.preview.code as "CONTRACT_INVALID" | "PAYLOAD_TOO_LARGE",
          message: delivery.preview.message,
        },
      };
    }

    logCaptureDiagnostic({
      stage: "capture_complete",
      ...summarizePayloadForLog(validation.payload),
      ok: true,
      mode,
    });

    const appResult = delivery.app?.ok ? delivery.app : null;
    return {
      ok: true,
      payload: validation.payload,
      savedToApp: delivery.savedToApp,
      bridgeError: delivery.app && !delivery.app.ok ? delivery.app.message : undefined,
      captureId: appResult?.captureId,
      path: appResult?.path,
      title: appResult?.title,
      projectAttachWarning: appResult?.projectAttachWarning,
    };
  } catch (error) {
    logUnexpectedCaptureError("capture_unexpected", error, sourceUrl);
    return {
      ok: false,
      error: {
        code: "UNKNOWN",
        message: "Anchoris could not prepare this page.",
        detail: error instanceof Error ? error.message : String(error),
      },
    };
  }
}

async function startAreaCapture(): Promise<
  Extract<BackgroundResponse, { type: "START_AREA_CAPTURE_RESULT" }>["result"]
> {
  const tab = await getActiveTab();
  if (!tab?.id || !tab.url) {
    return {
      ok: false,
      error: {
        code: "NO_ACTIVE_TAB",
        message: "No active tab is available.",
      },
    };
  }

  const result = await startAreaPickerInTab(tab.id, tab.url);
  if (!result.ok) {
    return {
      ok: false,
      error: {
        code: result.code,
        message: result.message,
      },
    };
  }

  return { ok: true };
}

function isAreaRuntimeMessage(message: unknown): message is AreaCaptureRuntimeMessage {
  if (typeof message !== "object" || message === null) {
    return false;
  }
  const type = (message as { type?: unknown }).type;
  return (
    type === "AREA_CAPTURE_COMPLETED" ||
    type === "AREA_CAPTURE_CANCELLED" ||
    type === "AREA_CAPTURE_FAILED"
  );
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (isAreaRuntimeMessage(message)) {
    void handleAreaCaptureRuntimeMessage(message, sender.tab?.url).then((result) => {
      sendResponse({ ok: true, ...(result ?? {}) });
    });
    return true;
  }

  void (async () => {
    let response: BackgroundResponse;
    const request = message as BackgroundRequest;
    if (request.type === "GET_TAB_STATUS") {
      response = { type: "TAB_STATUS", result: await getTabStatus() };
    } else if (request.type === "CAPTURE") {
      response = {
        type: "CAPTURE_RESULT",
        result: await captureFromActiveTab(request.mode),
      };
    } else if (request.type === "START_AREA_CAPTURE") {
      response = {
        type: "START_AREA_CAPTURE_RESULT",
        result: await startAreaCapture(),
      };
    } else if (request.type === "GET_LAST_PAYLOAD") {
      response = {
        type: "LAST_PAYLOAD",
        payload: await developmentPreviewTransport.getLastPayload(),
      };
    } else if (request.type === "GET_LAST_DELIVERY") {
      response = {
        type: "LAST_DELIVERY",
        delivery: await getLastCaptureDeliveryMeta(),
      };
    } else if (request.type === "GET_BRIDGE_STATUS") {
      const config = await loadBridgeConfig();
      if (!config) {
        response = {
          type: "BRIDGE_STATUS",
          result: { ok: true, connected: false, message: "Anchoris is not connected." },
        };
      } else {
        const health = await testBridgeConnection(config);
        response = {
          type: "BRIDGE_STATUS",
          result: health.ok
            ? {
                ok: true,
                connected: true,
                message: health.workspaceReady
                  ? "Connected to Anchoris"
                  : "Connected to Anchoris (workspace not ready)",
              }
            : { ok: false, message: health.message },
        };
      }
    } else if (request.type === "SAVE_BRIDGE_CONFIG") {
      await saveBridgeConfig({ bridgeUrl: request.bridgeUrl, token: request.token });
      response = { type: "BRIDGE_CONFIG_SAVED", ok: true };
    } else if (request.type === "TEST_BRIDGE_CONNECTION") {
      const result = await testBridgeConnection({
        bridgeUrl: request.bridgeUrl,
        token: request.token,
      });
      response = {
        type: "BRIDGE_TEST_RESULT",
        result: result.ok
          ? {
              ok: true,
              connected: true,
              message: result.workspaceReady
                ? "Connected to Anchoris"
                : "Connected to Anchoris (workspace not ready)",
            }
          : { ok: false, message: result.message },
      };
    } else if (request.type === "CLEAR_BRIDGE_CONFIG") {
      const config = await loadBridgeConfig();
      let revokeFailed = false;
      if (config) {
        const revoked = await revokeBridgePairing(config);
        revokeFailed = !revoked.ok;
      }
      await clearBridgeConfig();
      response = { type: "BRIDGE_CONFIG_CLEARED", ok: true, revokeFailed };
    } else if (request.type === "GET_PROJECTS") {
      const config = await loadBridgeConfig();
      if (!config) {
        response = {
          type: "PROJECTS_RESULT",
          result: { ok: false, message: "Projects unavailable" },
        };
      } else {
        response = {
          type: "PROJECTS_RESULT",
          result: await fetchBridgeProjects(config),
        };
      }
    } else if (request.type === "SET_CAPTURE_PROJECT") {
      await saveSelectedProjectId(request.projectId);
      response = { type: "BRIDGE_CONFIG_SAVED", ok: true };
    } else if (request.type === "OPEN_IN_ANCHORIS") {
      const config = await loadBridgeConfig();
      if (!config) {
        response = {
          type: "OPEN_IN_ANCHORIS_RESULT",
          result: {
            ok: false,
            message: "Saved, but Anchoris could not open the file. Open Anchoris and check Captures.",
          },
        };
      } else {
        const openResult = await openCaptureInAnchoris(config, {
          path: request.path,
          captureId: request.captureId,
        });
        if (!openResult.ok) {
          const stored = await chrome.storage.session.get(LAST_DELIVERY_KEY);
          const delivery = stored[LAST_DELIVERY_KEY] as LastCaptureDeliveryMeta | undefined;
          if (delivery) {
            await chrome.storage.session.set({
              [LAST_DELIVERY_KEY]: { ...delivery, openError: openResult.message },
            });
          }
        }
        response = { type: "OPEN_IN_ANCHORIS_RESULT", result: openResult };
      }
    } else if (request.type === "START_ONE_CLICK_PAIRING") {
      const extensionId = chrome.runtime.id;
      const result = await runOneClickPairing(extensionId);
      if (result.ok) {
        await saveBridgeConfig({ bridgeUrl: result.bridgeUrl, token: result.token });
      }
      response = { type: "ONE_CLICK_PAIRING_RESULT", result };
    } else if (request.type === "CANCEL_ONE_CLICK_PAIRING") {
      cancelPairing();
      response = {
        type: "ONE_CLICK_PAIRING_RESULT",
        result: {
          ok: false,
          error: { code: "PAIRING_TIMEOUT", message: "Pairing cancelled." },
        },
      };
    } else {
      return;
    }
    sendResponse(response);
  })();
  return true;
});

console.info("[Anchoris Capture] Background service worker started.");
