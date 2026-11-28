import assert from "node:assert/strict";
import { isSupportedCaptureUrl } from "../src/shared/urlPolicy";

assert.equal(isSupportedCaptureUrl("https://example.com/article"), true);
assert.equal(isSupportedCaptureUrl("chrome://extensions"), false);
assert.equal(isSupportedCaptureUrl("edge://settings"), false);
assert.equal(isSupportedCaptureUrl("about:blank"), false);
assert.equal(isSupportedCaptureUrl("https://chrome.google.com/webstore/detail/abc"), false);

console.log("urlPolicy tests passed");
