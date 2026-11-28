import { readFileSync } from "node:fs";
import { join } from "node:path";
import { JSDOM } from "jsdom";
import assert from "node:assert/strict";
import { validateBrowserCapturePayload } from "@anchoris/capture-contract";
import { captureCurrentPage } from "../src/content/capturePage";

const fixture = (name: string) =>
  readFileSync(join(process.cwd(), "tests/fixtures", name), "utf8");

function docFromFixture(name: string, url: string): Document {
  const dom = new JSDOM(fixture(name), { url });
  (globalThis as typeof globalThis & { DOMParser: typeof DOMParser }).DOMParser =
    dom.window.DOMParser;
  return dom.window.document;
}

const pageResult = captureCurrentPage({ mode: "page" }, docFromFixture("article.html", "https://example.com/article"));
assert.equal(pageResult.ok, true);
if (pageResult.ok) {
  const validation = validateBrowserCapturePayload(pageResult.payload);
  assert.equal(validation.ok, true);
  assert.ok(pageResult.payload.renderedHtml.includes("Fixture Article"));
}

const nextResult = captureCurrentPage({ mode: "page" }, docFromFixture("nextjs-rendered.html", "https://app.example/page"));
assert.equal(nextResult.ok, true);
if (nextResult.ok) {
  assert.ok(nextResult.payload.renderedHtml.includes("Hydrated Heading"));
}

const sensitiveResult = captureCurrentPage({ mode: "page" }, docFromFixture("sensitive-form.html", "https://example.com/login"));
assert.equal(sensitiveResult.ok, true);
if (sensitiveResult.ok) {
  assert.ok(!sensitiveResult.payload.renderedHtml.includes("secret-pass"));
}

const noTitleResult = captureCurrentPage({ mode: "page" }, docFromFixture("no-title.html", "https://example.com/untitled"));
assert.equal(noTitleResult.ok, true);
if (noTitleResult.ok) {
  assert.equal(noTitleResult.payload.title, "Untitled page");
}

console.log("capturePage tests passed");
