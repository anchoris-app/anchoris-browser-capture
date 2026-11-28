import { readFileSync } from "node:fs";
import { join } from "node:path";
import { JSDOM } from "jsdom";
import assert from "node:assert/strict";
import { collectImageAssets, dedupeAssets, toAbsoluteImageUrl } from "../src/content/images";

const fixture = (name: string) =>
  readFileSync(join(process.cwd(), "tests/fixtures", name), "utf8");

assert.equal(
  toAbsoluteImageUrl("/images/hero.png", "https://example.com/article"),
  "https://example.com/images/hero.png",
);

const dom = new JSDOM(fixture("image-heavy.html"), { url: "https://example.com/gallery" });
const assets = collectImageAssets(dom.window.document, "https://example.com/gallery");
assert.equal(assets.length, 2);
assert.ok(assets.every((asset: { originalUrl: string }) => asset.originalUrl.startsWith("https://") || asset.originalUrl.startsWith("data:")));

const deduped = dedupeAssets([
  { originalUrl: "https://a.com/1.png", kind: "image" },
  { originalUrl: "https://a.com/1.png", kind: "image" },
  { originalUrl: "https://a.com/2.png", kind: "image" },
]);
assert.equal(deduped.length, 2);

const articleDom = new JSDOM(fixture("article.html"), { url: "https://example.com/article" });
const articleAssets = collectImageAssets(articleDom.window.document, "https://example.com/article");
assert.equal(articleAssets.length, 2);

console.log("images tests passed");
