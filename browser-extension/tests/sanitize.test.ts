import { readFileSync } from "node:fs";
import { join } from "node:path";
import { JSDOM } from "jsdom";
import assert from "node:assert/strict";
import {
  buildSanitizedDocumentSnapshot,
  snapshotHtmlFromDocument,
} from "../src/content/sanitize";

const fixture = (name: string) =>
  readFileSync(join(process.cwd(), "tests/fixtures", name), "utf8");

const sensitiveDom = new JSDOM(fixture("sensitive-form.html"), {
  url: "https://example.com/login",
});
(globalThis as typeof globalThis & { DOMParser: typeof DOMParser }).DOMParser =
  sensitiveDom.window.DOMParser;
const liveDoc = sensitiveDom.window.document;
(liveDoc.querySelector('input[name="password"]') as HTMLInputElement).value = "secret-pass";

const snapshot = buildSanitizedDocumentSnapshot(liveDoc);
const html = snapshotHtmlFromDocument(snapshot);

assert.ok(!html.includes("secret-pass"));
assert.ok(!html.includes("csrf-123"));
assert.ok(!html.includes("key-abc"));
assert.ok(!html.includes("<script"));
assert.equal(liveDoc.querySelector('input[name="password"]')?.getAttribute("value"), "secret-pass");

console.log("sanitize tests passed");
