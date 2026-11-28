import { LOG_PREFIX } from "../shared/constants";

export type OpenPopupChrome = {
  action?: {
    openPopup?: () => Promise<void>;
  };
};

export type OpenPopupAfterAreaCaptureResult = {
  ok: boolean;
  reason?: string;
};

export async function tryOpenPopupAfterAreaCapture(
  sourceUrl: string,
  chromeApi: OpenPopupChrome = chrome,
): Promise<OpenPopupAfterAreaCaptureResult> {
  const logResult = (ok: boolean, reason?: string) => {
    console.info(LOG_PREFIX, {
      stage: "open_popup_after_area_capture",
      ok,
      reason,
      sourceUrl,
      mode: "area",
    });
  };

  if (!chromeApi.action || typeof chromeApi.action.openPopup !== "function") {
    logResult(false, "api_unavailable");
    return { ok: false, reason: "api_unavailable" };
  }

  try {
    await chromeApi.action.openPopup();
    logResult(true);
    return { ok: true };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    logResult(false, reason);
    return { ok: false, reason };
  }
}
