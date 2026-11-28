import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import {
  isBlockedCaptureTag,
  isContentBlockTag,
  isTooLargeRelativeToBody,
  isVisibleElementMetrics,
  pickCaptureCandidateFromPath,
  promoteToContentBlock,
} from "../src/content/areaCandidate";

assert.equal(isBlockedCaptureTag("script"), true);
assert.equal(isContentBlockTag("article"), true);

assert.equal(
  isVisibleElementMetrics({
    rect: { width: 4, height: 20 },
    display: "block",
    visibility: "visible",
    opacity: "1",
  }),
  false,
);

const bodyRect = { width: 1000, height: 1000 };
assert.equal(isTooLargeRelativeToBody({ width: 980, height: 980 }, bodyRect), true);
assert.equal(isTooLargeRelativeToBody({ width: 400, height: 300 }, bodyRect), false);

function mockRect(el: Element, width: number, height: number): void {
  el.getBoundingClientRect = () =>
    ({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: width,
      bottom: height,
      width,
      height,
      toJSON: () => ({}),
    }) as DOMRect;
}

const dom = new JSDOM(
  `<!DOCTYPE html><html><body><section><h1><span>Nested heading</span></h1></section></body></html>`,
);
(globalThis as typeof globalThis & { Element: typeof Element }).Element = dom.window.Element;
const span = dom.window.document.querySelector("span")!;
const h1 = dom.window.document.querySelector("h1")!;
mockRect(span, 120, 24);
mockRect(h1, 400, 80);
assert.equal(promoteToContentBlock(span, bodyRect), h1);

const path = [span, h1];
const candidate = pickCaptureCandidateFromPath(path, bodyRect, () => false);
assert.ok(candidate);
assert.equal(candidate?.tagName, "H1");

console.log("areaCandidate tests passed");
