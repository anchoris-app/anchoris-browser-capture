import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { buildBestEffortSelector, normalizeRect } from "../src/content/areaSelector";

const dom = new JSDOM(
  `<!DOCTYPE html><html><body><main><section id="hero"><p>Text</p></section></main></body></html>`,
);
const section = dom.window.document.querySelector("#hero")!;
assert.ok(buildBestEffortSelector(section).includes("#hero"));

const rect = normalizeRect({
  x: 10.4,
  y: 20.8,
  width: 100.2,
  height: 50.6,
} as DOMRect);
assert.deepEqual(rect, { x: 10, y: 21, width: 100, height: 51 });

console.log("areaSelector tests passed");
