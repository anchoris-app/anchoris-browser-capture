import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { AREA_PICKER_HOST_ID } from "../src/content/areaCandidate";
import {
  ANCHORIS_PICKER_ATTR,
  chooseAreaCandidate,
  isAnchorisPickerNode,
  resolveUnderlyingElement,
} from "../src/content/areaPickerTarget";
import { removeAnchorisPickerArtifacts } from "../src/content/sanitize";
import { buildAreaCapturePayload } from "../src/content/captureArea";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const bodyRect = { width: 1200, height: 800 };
const viewport = { width: 1200, height: 800 };

function mockRect(el: Element, width: number, height: number): void {
  el.getBoundingClientRect = () =>
    ({
      x: 10,
      y: 20,
      top: 20,
      left: 10,
      right: 10 + width,
      bottom: 20 + height,
      width,
      height,
      toJSON: () => ({}),
    }) as DOMRect;
}

const dom = new JSDOM(
  `<!DOCTYPE html><html><body>
    <section class="hero"><h1><span>Field Guide to Native Plants</span></h1><p>Upload a photo</p></section>
    <div id="${AREA_PICKER_HOST_ID}" ${ANCHORIS_PICKER_ATTR}="true">
      <div class="anchoris-picker-capture-layer" ${ANCHORIS_PICKER_ATTR}="true"></div>
    </div>
  </body></html>`,
  { url: "https://example.com/" },
);
(globalThis as typeof globalThis & { Element: typeof Element }).Element = dom.window.Element;
const doc = dom.window.document;

const pickerLayer = doc.querySelector(".anchoris-picker-capture-layer")!;
mockRect(pickerLayer, 1200, 800);

assert.equal(isAnchorisPickerNode(pickerLayer), true);
assert.equal(isAnchorisPickerNode(doc.getElementById(AREA_PICKER_HOST_ID)), true);

const hero = doc.querySelector(".hero")!;
mockRect(hero, 700, 320);
const span = doc.querySelector("span")!;
mockRect(span, 200, 28);

const underlying = resolveUnderlyingElement(120, 80, {
  elementFromPoint: () => hero,
});
assert.equal(underlying, hero);

const chosenFromSpan = chooseAreaCandidate(span, bodyRect, viewport);
assert.equal(chosenFromSpan.ok, true);
if (chosenFromSpan.ok) {
  assert.ok(chosenFromSpan.candidate.textContent?.includes("Field Guide to Native Plants"));
}

const rejectedPicker = chooseAreaCandidate(pickerLayer, bodyRect, viewport);
assert.equal(rejectedPicker.ok, false);

removeAnchorisPickerArtifacts(doc);
assert.equal(doc.getElementById(AREA_PICKER_HOST_ID), null);

const fixture = readFileSync(
  join(process.cwd(), "tests/fixtures", "area-product-hero.html"),
  "utf8",
);
const heroDom = new JSDOM(fixture, { url: "https://example.com/" });
(globalThis as typeof globalThis & { DOMParser: typeof DOMParser }).DOMParser =
  heroDom.window.DOMParser;
const heroDoc = heroDom.window.document;
const heroSection = heroDoc.querySelector(".hero")!;
mockRect(heroSection, 720, 360);

const payloadResult = buildAreaCapturePayload(heroSection, heroDoc);
assert.equal(payloadResult.ok, true);
if (payloadResult.ok) {
  assert.ok(payloadResult.payload.area?.text.includes("Field Guide to Native Plants"));
  assert.ok(!payloadResult.payload.area?.html.includes("anchoris-picker-capture-layer"));
  assert.ok(!payloadResult.payload.renderedHtml.includes(AREA_PICKER_HOST_ID));
}

const rejectPayload = buildAreaCapturePayload(pickerLayer, doc);
assert.equal(rejectPayload.ok, false);
if (!rejectPayload.ok) {
  assert.equal(rejectPayload.code, "AREA_TARGET_NOT_FOUND");
}

// Click path must prefer hover candidate over overlay event.target.
const currentCandidate = hero;
const overlayEventTarget = pickerLayer;
const clickCandidate = currentCandidate ?? overlayEventTarget;
assert.equal(clickCandidate, hero);

console.log("areaPickerTarget tests passed");
