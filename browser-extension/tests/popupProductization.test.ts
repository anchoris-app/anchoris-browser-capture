import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

const app = read("src/popup/App.tsx");
const connectCard = read("src/popup/ConnectToAnchorisCard.tsx");
const manualPanel = read("src/popup/ManualConnectionPanel.tsx");
const picker = read("src/popup/ProjectPicker.tsx");
const messages = read("src/background/messages.ts");
const background = read("src/background/index.ts");
const transport = read("src/transport/localHttpTransport.ts");

assert.match(app, /ConnectedConnectionStrip/);
assert.match(app, /Open in Anchoris/);
assert.match(app, /OPEN_IN_ANCHORIS/);
assert.match(app, /ProjectPicker/);
assert.doesNotMatch(app, /popup__connection-summary/);
assert.match(connectCard, /Connected to Anchoris · Saved locally on this Mac/);
assert.match(connectCard, /popup__manage-connection-button/);
assert.match(connectCard, /Connect to Anchoris/);
assert.match(manualPanel, /Manual connection/);

assert.match(picker, /No project/);
assert.match(picker, /Projects unavailable/);
assert.match(picker, /GET_PROJECTS/);
assert.match(picker, /SET_CAPTURE_PROJECT/);

assert.match(messages, /GET_PROJECTS/);
assert.match(messages, /OPEN_IN_ANCHORIS/);
assert.match(messages, /SET_CAPTURE_PROJECT/);
assert.match(messages, /START_ONE_CLICK_PAIRING/);

assert.match(background, /fetchBridgeProjects/);
assert.match(background, /openCaptureInAnchoris/);
assert.match(background, /runOneClickPairing/);

assert.match(transport, /\/v1\/projects/);
assert.match(transport, /\/v1\/open/);

console.log("popupProductization tests passed");
