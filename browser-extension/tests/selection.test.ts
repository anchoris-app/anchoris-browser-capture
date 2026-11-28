import { readFileSync } from "node:fs";
import { join } from "node:path";
import { JSDOM } from "jsdom";
import assert from "node:assert/strict";
import { hasActiveSelection, readCurrentSelection } from "../src/content/selection";

const fixture = (name: string) =>
  readFileSync(join(process.cwd(), "tests/fixtures", name), "utf8");

const dom = new JSDOM(fixture("article.html"), { url: "https://example.com/article" });
const doc = dom.window.document;
const range = doc.createRange();
range.selectNodeContents(doc.querySelector("p")!);
doc.getSelection()?.removeAllRanges();
doc.getSelection()?.addRange(range);

const selection = readCurrentSelection(doc);
assert.ok(selection.selectedText.includes("Body copy"));
assert.ok(selection.selectedHtml?.includes("Body copy"));
assert.equal(hasActiveSelection(doc), true);

const emptyDom = new JSDOM(fixture("article.html"), { url: "https://example.com/article" });
assert.equal(hasActiveSelection(emptyDom.window.document), false);

console.log("selection tests passed");
