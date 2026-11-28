import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

const transport = read("src/transport/localHttpTransport.ts");
const background = read("src/background/index.ts");
const manualPanel = read("src/popup/ManualConnectionPanel.tsx");
const popupCss = read("src/popup/popup.css");
const settings = read("../src/components/settings/CaptureBridgePanel.tsx");

assert.match(transport, /revokeBridgePairing/);
assert.match(transport, /\/v1\/pairing\/revoke/);

assert.match(background, /revokeBridgePairing/);
assert.match(background, /revokeFailed/);

const clearBlock = background.match(/CLEAR_BRIDGE_CONFIG[\s\S]*?} else if/)?.[0] ?? "";
assert.ok(clearBlock.includes("loadBridgeConfig"), "disconnect must load config before clearing");
assert.ok(
  clearBlock.indexOf("revokeBridgePairing") < clearBlock.indexOf("clearBridgeConfig"),
  "disconnect must revoke before clearing local config",
);
assert.doesNotMatch(clearBlock, /console\.(log|debug|info|warn|error).*token/i);

assert.match(manualPanel, /CLEAR_BRIDGE_CONFIG/);
assert.match(manualPanel, /revokeFailed/);
assert.match(manualPanel, /popup__action-btn/);
assert.match(manualPanel, /popup__connection-actions--compact/);

assert.match(popupCss, /#fff8ef/);
assert.match(popupCss, /\.popup__action-btn/);

assert.match(settings, /useBrowserPairingUpdatedEvent/);
assert.match(settings, /browserPairingRefreshToken/);

console.log("disconnectRevoke tests passed");
