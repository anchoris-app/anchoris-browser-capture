import { readFileSync } from "node:fs";
import { join } from "node:path";
import { JSDOM } from "jsdom";
import assert from "node:assert/strict";
import { extractPageMetadata } from "../src/content/metadata";

const fixture = (name: string) =>
  readFileSync(join(process.cwd(), "tests/fixtures", name), "utf8");

const articleDom = new JSDOM(fixture("article.html"), { url: "https://example.com/article" });
const article = extractPageMetadata(articleDom.window.document, "https://example.com/article");
assert.equal(article.title, "Article Fixture");
assert.equal(article.canonicalUrl, "https://example.com/article");
assert.equal(article.author, "Fixture Author");
assert.equal(article.siteName, "Example News");

const jsonLdDom = new JSDOM(fixture("jsonld-news.html"), { url: "https://news.example/story" });
const jsonLd = extractPageMetadata(jsonLdDom.window.document, "https://news.example/story");
assert.equal(jsonLd.author, "JSON-LD Author");
assert.equal(jsonLd.publishedAt, "2023-05-01T08:00:00Z");

const noTitleDom = new JSDOM(fixture("no-title.html"), { url: "https://example.com/untitled" });
const noTitle = extractPageMetadata(noTitleDom.window.document, "https://example.com/untitled");
assert.equal(noTitle.title, "Untitled page");

console.log("metadata tests passed");
