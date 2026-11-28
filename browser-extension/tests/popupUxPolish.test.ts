import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

const connectCard = read("src/popup/ConnectToAnchorisCard.tsx");
const manualPanel = read("src/popup/ManualConnectionPanel.tsx");
const popupCss = read("src/popup/popup.css");

assert.match(connectCard, /popup__button--connect/);
assert.doesNotMatch(connectCard, /popup__button--primary[\s\S]*Connect to Anchoris/);

assert.match(connectCard, /popup__manage-connection-button/);
assert.match(connectCard, /<button[\s\S]*Manage connection/);

assert.match(manualPanel, /Test connection/);
assert.match(manualPanel, /Disconnect/);
assert.match(manualPanel, /Manual connection/);
assert.match(manualPanel, /useRef\(connectedProp\)/);

assert.match(popupCss, /\.popup__button--connect/);
assert.match(popupCss, /#fff8ef/);
assert.match(popupCss, /\.popup__action-btn/);
assert.match(manualPanel, /popup__connection-actions--compact/);

console.log("popupUxPolish tests passed");
