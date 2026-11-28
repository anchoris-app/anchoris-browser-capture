import assert from "node:assert/strict";
import {
  ANCHORIS_WEBSITE_URL,
  connectionStatusPill,
  connectionStatusPillLabel,
  openAnchorisWebsite,
  shouldCollapseConnectionForm,
  shouldShowConnectionForm,
  shouldShowDevelopmentPreview,
  shouldShowFullConnectionCard,
} from "../src/popup/bridgeConnectionUi";

assert.equal(shouldShowFullConnectionCard(true, false), false);
assert.equal(shouldShowFullConnectionCard(true, true), true);
assert.equal(shouldShowFullConnectionCard(false, false), true);

assert.equal(shouldCollapseConnectionForm(true, false), true);
assert.equal(shouldCollapseConnectionForm(true, true), false);
assert.equal(shouldCollapseConnectionForm(false, true), false);

assert.equal(shouldShowConnectionForm(true, false), false);
assert.equal(shouldShowConnectionForm(true, true), true);
assert.equal(shouldShowConnectionForm(false, true), true);
assert.equal(shouldShowConnectionForm(false, false), true);

assert.equal(connectionStatusPill(true, false), "connected");
assert.equal(connectionStatusPill(false, true), "not-connected");
assert.equal(connectionStatusPill(false, false), "preview");
assert.equal(connectionStatusPillLabel("connected"), "Connected");
assert.equal(connectionStatusPillLabel("preview"), "Preview mode");
assert.equal(connectionStatusPillLabel("not-connected"), "Not connected");

let openedUrl = "";
openAnchorisWebsite((details) => {
  openedUrl = details.url;
});
assert.equal(openedUrl, ANCHORIS_WEBSITE_URL);
assert.equal(ANCHORIS_WEBSITE_URL, "https://anchoris.app");

assert.equal(shouldShowDevelopmentPreview(true, false), "toggle");
assert.equal(shouldShowDevelopmentPreview(true, true), "open");
assert.equal(shouldShowDevelopmentPreview(false, false), "open");

console.log("bridgeConnectionUi tests passed");
