import type { BrowserCapturePayloadV1 } from "@anchoris/capture-contract";
import {
  developmentPreviewTransport,
  LAST_DELIVERY_KEY,
  type LastCaptureDeliveryMeta,
  type TransportResult,
} from "./developmentPreview";
import { loadSelectedProjectId } from "./capturePreferences";
import { localHttpTransport } from "./localHttpTransport";

export type CaptureDeliveryResult = {
  preview: TransportResult;
  app: TransportResult | null;
  savedToApp: boolean;
};

function withDestination(
  payload: BrowserCapturePayloadV1,
  projectId: number | null,
): BrowserCapturePayloadV1 {
  if (!projectId) {
    return payload;
  }
  return {
    ...payload,
    destination: { projectId },
  };
}

function deliveryMetaFromApp(app: TransportResult | null, savedToApp: boolean): LastCaptureDeliveryMeta {
  if (app?.ok) {
    return {
      savedToApp,
      captureId: app.captureId,
      path: app.path,
      title: app.title,
      projectAttachWarning: app.projectAttachWarning,
    };
  }
  return {
    savedToApp,
    bridgeError: app && !app.ok ? app.message : undefined,
  };
}

export async function deliverCapturePayload(
  payload: BrowserCapturePayloadV1,
): Promise<CaptureDeliveryResult> {
  const projectId = await loadSelectedProjectId();
  const routedPayload = withDestination(payload, projectId);

  const preview = await developmentPreviewTransport.send(routedPayload);
  const app = await localHttpTransport.send(routedPayload);

  const savedToApp = Boolean(app?.ok);
  const delivery = {
    preview,
    app,
    savedToApp,
  };

  await chrome.storage.session.set({
    [LAST_DELIVERY_KEY]: deliveryMetaFromApp(app, savedToApp),
  });

  return delivery;
}

export async function getLastCaptureDeliveryMeta(): Promise<LastCaptureDeliveryMeta | null> {
  const stored = await chrome.storage.session.get(LAST_DELIVERY_KEY);
  const value = stored[LAST_DELIVERY_KEY];
  if (!value || typeof value !== "object") {
    return null;
  }
  return value as LastCaptureDeliveryMeta;
}

export function captureDeliveryErrorMessage(result: CaptureDeliveryResult): string | null {
  if (result.savedToApp) {
    if (result.app?.ok && result.app.projectAttachWarning) {
      return result.app.projectAttachWarning;
    }
    return null;
  }
  if (result.app && !result.app.ok) {
    return result.app.message;
  }
  if (!result.preview.ok) {
    return result.preview.message;
  }
  return "Anchoris could not save this capture. Preview capture is still available.";
}

export function captureDeliverySucceeded(result: CaptureDeliveryResult): boolean {
  return result.savedToApp || result.preview.ok;
}
