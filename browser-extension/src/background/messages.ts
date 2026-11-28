import type { BrowserCaptureMode, BrowserCapturePayloadV1 } from "@anchoris/capture-contract";
import type { BridgeProjectItem } from "../transport/localHttpTransport";
import type { LastCaptureDeliveryMeta } from "../transport/developmentPreview";

export type CaptureErrorCode =
  | "UNSUPPORTED_PAGE"
  | "NO_ACTIVE_TAB"
  | "SCRIPT_INJECTION_FAILED"
  | "HANDLER_MISSING"
  | "INJECTION_EMPTY_RESULT"
  | "HANDLER_THROWN"
  | "EMPTY_DOCUMENT"
  | "EMPTY_RENDERED_HTML"
  | "SELECTION_EMPTY"
  | "PAYLOAD_TOO_LARGE"
  | "CONTRACT_INVALID"
  | "VALIDATION_FAILED"
  | "RESULT_UNWRAP_FAILED"
  | "AREA_PICKER_INJECTION_FAILED"
  | "AREA_PICKER_CANCELLED"
  | "AREA_TARGET_NOT_FOUND"
  | "AREA_EMPTY"
  | "AREA_TOO_LARGE"
  | "AREA_CAPTURE_FAILED"
  | "UNKNOWN";

export type CaptureResult =
  | {
      ok: true;
      payload: BrowserCapturePayloadV1;
      savedToApp: boolean;
      bridgeError?: string;
      captureId?: string;
      path?: string;
      title?: string;
      projectAttachWarning?: string;
    }
  | {
      ok: false;
      error: {
        code: CaptureErrorCode;
        message: string;
        detail?: string;
      };
    };

export type TabStatusResult =
  | {
      ok: true;
      url: string;
      title: string;
      hostname: string;
      hasSelection: boolean;
      supported: boolean;
    }
  | {
      ok: false;
      error: {
        code: CaptureErrorCode;
        message: string;
      };
    };

export type BridgeConnectionStatus =
  | { ok: true; connected: boolean; message: string }
  | { ok: false; message: string };

export type ProjectsResult =
  | { ok: true; projects: BridgeProjectItem[] }
  | { ok: false; message: string };

export type OpenInAnchorisResult = { ok: true } | { ok: false; message: string };

export type OneClickPairingResult =
  | { ok: true; bridgeUrl: string; token: string }
  | { ok: false; error: { code: string; message: string } };

export type BackgroundRequest =
  | { type: "GET_TAB_STATUS" }
  | { type: "CAPTURE"; mode: BrowserCaptureMode }
  | { type: "START_AREA_CAPTURE" }
  | { type: "GET_LAST_PAYLOAD" }
  | { type: "GET_LAST_DELIVERY" }
  | { type: "GET_BRIDGE_STATUS" }
  | { type: "SAVE_BRIDGE_CONFIG"; bridgeUrl: string; token: string }
  | { type: "TEST_BRIDGE_CONNECTION"; bridgeUrl: string; token: string }
  | { type: "CLEAR_BRIDGE_CONFIG" }
  | { type: "GET_PROJECTS" }
  | { type: "SET_CAPTURE_PROJECT"; projectId: number | null }
  | { type: "OPEN_IN_ANCHORIS"; path: string; captureId?: string }
  | { type: "START_ONE_CLICK_PAIRING" }
  | { type: "CANCEL_ONE_CLICK_PAIRING" };

export type BackgroundResponse =
  | { type: "TAB_STATUS"; result: TabStatusResult }
  | { type: "CAPTURE_RESULT"; result: CaptureResult }
  | { type: "START_AREA_CAPTURE_RESULT"; result: { ok: true } | { ok: false; error: { code: string; message: string } } }
  | { type: "LAST_PAYLOAD"; payload: BrowserCapturePayloadV1 | null }
  | { type: "LAST_DELIVERY"; delivery: LastCaptureDeliveryMeta | null }
  | { type: "BRIDGE_STATUS"; result: BridgeConnectionStatus }
  | { type: "BRIDGE_CONFIG_SAVED"; ok: true }
  | { type: "BRIDGE_TEST_RESULT"; result: BridgeConnectionStatus }
  | { type: "BRIDGE_CONFIG_CLEARED"; ok: true; revokeFailed?: boolean }
  | { type: "PROJECTS_RESULT"; result: ProjectsResult }
  | { type: "OPEN_IN_ANCHORIS_RESULT"; result: OpenInAnchorisResult }
  | { type: "ONE_CLICK_PAIRING_RESULT"; result: OneClickPairingResult };
