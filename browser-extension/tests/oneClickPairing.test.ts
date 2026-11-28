import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

const pairingClient = read("src/transport/localPairingClient.ts");
const connectCard = read("src/popup/ConnectToAnchorisCard.tsx");
const manualPanel = read("src/popup/ManualConnectionPanel.tsx");
const messages = read("src/background/messages.ts");
const background = read("src/background/index.ts");

assert.match(pairingClient, /127\.0\.0\.1:17654/);
assert.match(pairingClient, /discoverAnchoris/);
assert.match(pairingClient, /requestPairing/);
assert.match(pairingClient, /pollPairingStatus/);
assert.match(pairingClient, /cancelPairing/);
assert.match(pairingClient, /PAIRING_DECLINED/);

assert.match(connectCard, /Connect to Anchoris/);
assert.match(connectCard, /popup__button--connect/);
assert.match(connectCard, /Manual connection/);
assert.doesNotMatch(connectCard, /Bridge URL/);

assert.match(manualPanel, /Bridge URL/);
assert.match(manualPanel, /Test connection/);

assert.match(messages, /START_ONE_CLICK_PAIRING/);
assert.match(messages, /CANCEL_ONE_CLICK_PAIRING/);
assert.match(background, /runOneClickPairing/);

console.log("oneClickPairing tests passed");
