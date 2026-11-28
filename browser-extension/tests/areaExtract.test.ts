import { readFileSync } from "node:fs";
import { join } from "node:path";
import { JSDOM } from "jsdom";
import assert from "node:assert/strict";
import { validateBrowserCapturePayload } from "@anchoris/capture-contract";
import { buildAreaCapturePayload, extractAreaInfo, extractVisibleText } from "../src/content/captureArea";

const fixture = (name: string) =>
  readFileSync(join(process.cwd(), "tests/fixtures", name), "utf8");

function docFromFixture(name: string, url: string): Document {
  const dom = new JSDOM(fixture(name), { url });
  (globalThis as typeof globalThis & { DOMParser: typeof DOMParser }).DOMParser =
    dom.window.DOMParser;
  (globalThis as typeof globalThis & { Element: typeof Element }).Element = dom.window.Element;
  return dom.window.document;
}

const articleDoc = docFromFixture("area-article.html", "https://example.com/article");
const article = articleDoc.querySelector("article")!;
const articleArea = extractAreaInfo(article);
assert.ok(articleArea.html.includes("Story headline"));
assert.ok(articleArea.text.includes("Story headline"));
assert.ok(!articleArea.html.includes("<script"));

const nestedDoc = docFromFixture("area-nested-span.html", "https://anchoris.app/");
const h1 = nestedDoc.querySelector("h1")!;
const nestedArea = buildAreaCapturePayload(h1, nestedDoc);
assert.equal(nestedArea.ok, true);
if (nestedArea.ok) {
  assert.equal(nestedArea.payload.mode, "area");
  assert.ok(nestedArea.payload.area?.text.includes("A workspace that anchors your mind"));
  assert.equal(validateBrowserCapturePayload(nestedArea.payload).ok, true);
}

const formDoc = docFromFixture("area-sensitive-form.html", "https://example.com/login");
const form = formDoc.querySelector("form")!;
const formArea = buildAreaCapturePayload(form, formDoc);
assert.equal(formArea.ok, true);
if (formArea.ok) {
  assert.ok(!formArea.payload.area?.html.includes("anchoris-test-password-123"));
  assert.ok(!formArea.payload.area?.html.includes("csrf-abc"));
}

const figureDoc = docFromFixture("area-figure.html", "https://example.com/figure");
const figure = figureDoc.querySelector("figure")!;
const figureArea = buildAreaCapturePayload(figure, figureDoc);
assert.equal(figureArea.ok, true);
if (figureArea.ok) {
  assert.ok((figureArea.payload.assets?.length ?? 0) >= 1);
}

const emptyDoc = docFromFixture("area-empty-text.html", "https://example.com/empty");
const iconOnly = emptyDoc.querySelector("#icon-only")!;
assert.equal(extractVisibleText(iconOnly), "");

console.log("areaExtract tests passed");
