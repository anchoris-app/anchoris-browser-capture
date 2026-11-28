import type { BrowserCapturePayloadV1 } from "@anchoris/capture-contract";
import {
  validateBrowserCapturePayload,
  BROWSER_CAPTURE_LIMITS,
} from "@anchoris/capture-contract";

export type TransportStatus = {
  connected: boolean;
  mode: "development-preview" | "local-http" | "native-messaging";
  message: string;
};

export type TransportResult =
  | {
      ok: true;
      captureId?: string;
      path?: string;
      title?: string;
      opened?: boolean;
      projectAttachWarning?: string;
    }
  | {
      ok: false;
      code: string;
      message: string;
    };

export interface CaptureTransport {
  send(payload: BrowserCapturePayloadV1): Promise<TransportResult>;
  getStatus(): Promise<TransportStatus>;
}

/** Reserved for a future localhost bridge. Not implemented in Foundation v1. */
export interface LocalHttpTransport extends CaptureTransport {
  readonly kind: "local-http";
}

/** Reserved for a future native messaging host. Not implemented in Foundation v1. */
export interface NativeMessagingTransport extends CaptureTransport {
  readonly kind: "native-messaging";
}

const LAST_PAYLOAD_KEY = "anchoris:lastCapturePayload";
export const LAST_DELIVERY_KEY = "anchoris:lastCaptureDelivery";

export type LastCaptureDeliveryMeta = {
  savedToApp: boolean;
  bridgeError?: string;
  captureId?: string;
  path?: string;
  title?: string;
  projectAttachWarning?: string;
  openError?: string;
};

export class DevelopmentPreviewTransport implements CaptureTransport {
  private memoryPayload: BrowserCapturePayloadV1 | null = null;

  async send(payload: BrowserCapturePayloadV1): Promise<TransportResult> {
    const validation = validateBrowserCapturePayload(payload);
    if (!validation.ok) {
      return {
        ok: false,
        code: "CONTRACT_INVALID",
        message: validation.issues.map((issue) => issue.message).join(" "),
      };
    }

    const htmlBytes = new TextEncoder().encode(payload.renderedHtml).length;
    if (htmlBytes > BROWSER_CAPTURE_LIMITS.maxRenderedHtmlBytes) {
      return {
        ok: false,
        code: "PAYLOAD_TOO_LARGE",
        message: "Captured HTML is too large for this preview build.",
      };
    }

    this.memoryPayload = validation.payload;
    await chrome.storage.session.set({ [LAST_PAYLOAD_KEY]: validation.payload });
    return { ok: true };
  }

  async getStatus(): Promise<TransportStatus> {
    return {
      connected: false,
      mode: "development-preview",
      message: "Not connected to Anchoris. Captures can be previewed in the extension.",
    };
  }

  async getLastPayload(): Promise<BrowserCapturePayloadV1 | null> {
    if (this.memoryPayload) {
      return this.memoryPayload;
    }
    const stored = await chrome.storage.session.get(LAST_PAYLOAD_KEY);
    const payload = stored[LAST_PAYLOAD_KEY];
    if (!payload) {
      return null;
    }
    const validation = validateBrowserCapturePayload(payload);
    return validation.ok ? validation.payload : null;
  }
}

export const developmentPreviewTransport = new DevelopmentPreviewTransport();
