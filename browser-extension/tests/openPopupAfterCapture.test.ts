import assert from "node:assert/strict";
import { tryOpenPopupAfterAreaCapture } from "../src/background/openPopupAfterCapture";
import { areaCaptureSuccessToast } from "../src/shared/areaCaptureToast";

const sourceUrl = "https://example.com/";

const openPopupCalls: string[] = [];

const successChrome = {
  action: {
    openPopup: async () => {
      openPopupCalls.push("called");
    },
  },
};

const throwingChrome = {
  action: {
    openPopup: async () => {
      throw new Error("popup_blocked");
    },
  },
};

void (async () => {
  openPopupCalls.length = 0;
  const available = await tryOpenPopupAfterAreaCapture(sourceUrl, successChrome);
  assert.equal(available.ok, true);
  assert.equal(openPopupCalls.length, 1);

  const unavailable = await tryOpenPopupAfterAreaCapture(sourceUrl, {});
  assert.equal(unavailable.ok, false);
  assert.equal(unavailable.reason, "api_unavailable");

  const failed = await tryOpenPopupAfterAreaCapture(sourceUrl, throwingChrome);
  assert.equal(failed.ok, false);
  assert.equal(failed.reason, "popup_blocked");

  assert.equal(areaCaptureSuccessToast(true), "Area captured.");
  assert.equal(
    areaCaptureSuccessToast(false),
    "Area captured. Open Anchoris extension to preview.",
  );
  assert.equal(
    areaCaptureSuccessToast(undefined),
    "Area captured. Open Anchoris extension to preview.",
  );

  console.log("openPopupAfterCapture tests passed");
})();
