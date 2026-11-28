import assert from "node:assert/strict";
import {
  CONNECTION_DETAILS_FILLED_NOTICE,
  CONNECTION_DETAILS_PARSE_ERROR,
  tryApplyConnectionPaste,
  tryApplyConnectionFieldInput,
  tryApplyConnectionTokenFieldInput,
} from "../src/shared/applyBridgeConnectionPaste";

const json = JSON.stringify(
  {
    bridgeUrl: "http://127.0.0.1:60371",
    token: "c30cabc123def4567890abcdef1234567890abcdef12adb",
  },
  null,
  2,
);

const empty = { bridgeUrl: "", token: "" };

const pasted = tryApplyConnectionPaste(json, empty);
assert.equal(pasted.ok, true);
if (pasted.ok) {
  assert.equal(pasted.values.bridgeUrl, "http://127.0.0.1:60371");
  assert.equal(pasted.values.token, "c30cabc123def4567890abcdef1234567890abcdef12adb");
  assert.equal(pasted.filledBoth, true);
}

const urlField = tryApplyConnectionFieldInput(json, empty);
assert.equal(urlField.ok, true);
if (urlField.ok) {
  assert.equal(urlField.values.bridgeUrl, "http://127.0.0.1:60371");
  assert.equal(urlField.values.token, "c30cabc123def4567890abcdef1234567890abcdef12adb");
}

const tokenField = tryApplyConnectionTokenFieldInput(json, empty);
assert.equal(tokenField.ok, true);
if (tokenField.ok) {
  assert.equal(tokenField.values.bridgeUrl, "http://127.0.0.1:60371");
  assert.equal(tokenField.values.token, "c30cabc123def4567890abcdef1234567890abcdef12adb");
}

assert.notEqual(urlField.ok && urlField.values.bridgeUrl, json);
assert.notEqual(tokenField.ok && tokenField.values.token, json);

const invalid = tryApplyConnectionPaste("{", empty);
assert.equal(invalid.ok, false);
if (!invalid.ok) {
  assert.equal(invalid.error, CONNECTION_DETAILS_PARSE_ERROR);
}

assert.equal(CONNECTION_DETAILS_FILLED_NOTICE, "Connection details filled.");

console.log("applyBridgeConnectionPaste tests passed");
