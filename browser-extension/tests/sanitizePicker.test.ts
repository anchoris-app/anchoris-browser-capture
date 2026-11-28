import { readFileSync } from "node:fs";
import { join } from "node:path";
import { JSDOM } from "jsdom";
import assert from "node:assert/strict";
import { AREA_PICKER_HOST_ID } from "../src/content/areaCandidate";
import { ANCHORIS_PICKER_ATTR } from "../src/content/areaPickerTarget";
import { removeAnchorisPickerArtifacts } from "../src/content/sanitize";
import { buildSanitizedDocumentSnapshot, snapshotHtmlFromDocument } from "../src/content/sanitize";

const fixture = (name: string) =>
  readFileSync(join(process.cwd(), "tests/fixtures", name), "utf8");

const dom = new JSDOM(fixture("article.html"), { url: "https://example.com/article" });
(globalThis as typeof globalThis & { DOMParser: typeof DOMParser }).DOMParser =
  dom.window.DOMParser;
const doc = dom.window.document;

const host = doc.createElement("div");
host.id = AREA_PICKER_HOST_ID;
host.setAttribute(ANCHORIS_PICKER_ATTR, "true");
doc.documentElement.appendChild(host);

removeAnchorisPickerArtifacts(doc);
assert.equal(doc.getElementById(AREA_PICKER_HOST_ID), null);

const pickerDom = new JSDOM(fixture("article.html"), { url: "https://example.com/article" });
const pickerDoc = pickerDom.window.document;
const pickerHost = pickerDoc.createElement("div");
pickerHost.id = AREA_PICKER_HOST_ID;
pickerHost.setAttribute(ANCHORIS_PICKER_ATTR, "true");
pickerDoc.documentElement.appendChild(pickerHost);

const snapshot = buildSanitizedDocumentSnapshot(pickerDoc);
const html = snapshotHtmlFromDocument(snapshot);
assert.ok(!html.includes(AREA_PICKER_HOST_ID));
assert.ok(!html.includes("anchoris-picker-capture-layer"));

console.log("sanitize picker artifact tests passed");
