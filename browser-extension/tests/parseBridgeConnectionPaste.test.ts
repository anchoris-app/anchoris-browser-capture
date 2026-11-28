import assert from "node:assert/strict";
import { parseBridgeConnectionPaste } from "../src/shared/parseBridgeConnectionPaste";

const json = JSON.stringify(
  {
    bridgeUrl: "http://127.0.0.1:51961",
    token: "c30cabc123def4567890abcdef1234567890abcdef12adb",
  },
  null,
  2,
);

const parsedJson = parseBridgeConnectionPaste(json);
assert.deepEqual(parsedJson, {
  bridgeUrl: "http://127.0.0.1:51961",
  token: "c30cabc123def4567890abcdef1234567890abcdef12adb",
});

assert.deepEqual(parseBridgeConnectionPaste("http://127.0.0.1:51961"), {
  bridgeUrl: "http://127.0.0.1:51961",
});

assert.deepEqual(parseBridgeConnectionPaste("c30cabc123def4567890abcdef1234567890abcdef12adb"), {
  token: "c30cabc123def4567890abcdef1234567890abcdef12adb",
});

assert.equal(parseBridgeConnectionPaste("https://evil.example/token"), null);
assert.equal(parseBridgeConnectionPaste("{"), null);

const withBom = `\uFEFF${json}`;
assert.deepEqual(parseBridgeConnectionPaste(withBom), {
  bridgeUrl: "http://127.0.0.1:51961",
  token: "c30cabc123def4567890abcdef1234567890abcdef12adb",
});

console.log("parseBridgeConnectionPaste tests passed");
