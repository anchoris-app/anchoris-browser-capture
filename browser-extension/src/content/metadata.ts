export type PageMetadata = {
  title: string;
  canonicalUrl?: string;
  description?: string;
  author?: string;
  publishedAt?: string;
  siteName?: string;
  language?: string;
};

function metaContent(
  doc: Document,
  selector: string,
): string | undefined {
  const el = doc.querySelector(selector);
  const value = el?.getAttribute("content")?.trim();
  return value || undefined;
}

function firstH1Text(doc: Document): string | undefined {
  const text = doc.querySelector("h1")?.textContent?.trim();
  return text || undefined;
}

function canonicalFromLink(doc: Document): string | undefined {
  const href = doc.querySelector('link[rel="canonical"]')?.getAttribute("href")?.trim();
  if (!href) {
    return undefined;
  }
  try {
    return new URL(href, doc.baseURI).href;
  } catch {
    return undefined;
  }
}

function timePublished(doc: Document): string | undefined {
  const timeEl = doc.querySelector("time[datetime]");
  const datetime = timeEl?.getAttribute("datetime")?.trim();
  return datetime || undefined;
}

type JsonLdNode = Record<string, unknown>;

function asObject(value: unknown): JsonLdNode | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonLdNode)
    : null;
}

function collectJsonLdNodes(doc: Document): JsonLdNode[] {
  const nodes: JsonLdNode[] = [];
  const scripts = doc.querySelectorAll('script[type="application/ld+json"]');

  for (const script of scripts) {
    const raw = script.textContent?.trim();
    if (!raw) {
      continue;
    }
    try {
      const parsed = JSON.parse(raw) as unknown;
      const queue: unknown[] = [parsed];
      while (queue.length > 0) {
        const current = queue.shift();
        const obj = asObject(current);
        if (!obj) {
          continue;
        }
        if (Array.isArray(obj["@graph"])) {
          queue.push(...(obj["@graph"] as unknown[]));
        }
        nodes.push(obj);
      }
    } catch {
      // Ignore invalid JSON-LD blocks.
    }
  }

  return nodes;
}

function readJsonLdAuthor(node: JsonLdNode): string | undefined {
  const author = node.author;
  if (typeof author === "string" && author.trim()) {
    return author.trim();
  }
  if (Array.isArray(author)) {
    for (const item of author) {
      const fromItem = readJsonLdAuthor(asObject(item) ?? {});
      if (fromItem) {
        return fromItem;
      }
      if (typeof item === "string" && item.trim()) {
        return item.trim();
      }
    }
  }
  const authorObj = asObject(author);
  if (authorObj) {
    const name = authorObj.name;
    if (typeof name === "string" && name.trim()) {
      return name.trim();
    }
  }
  return undefined;
}

function readJsonLdDatePublished(node: JsonLdNode): string | undefined {
  const value = node.datePublished;
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function authorFromDomAttributes(doc: Document): string | undefined {
  const selectors = [
    "[rel='author']",
    "[itemprop='author']",
    ".author",
    ".byline",
    "[class*='author']",
  ];
  for (const selector of selectors) {
    const text = doc.querySelector(selector)?.textContent?.trim();
    if (text) {
      return text;
    }
  }
  return undefined;
}

export function extractPageMetadata(doc: Document, pageUrl: string): PageMetadata {
  const ogTitle = metaContent(doc, 'meta[property="og:title"]');
  const documentTitle = doc.title?.trim();
  const h1 = firstH1Text(doc);
  const title = ogTitle || documentTitle || h1 || "Untitled page";

  const canonicalUrl = canonicalFromLink(doc) || pageUrl;

  const description =
    metaContent(doc, 'meta[name="description"]') ||
    metaContent(doc, 'meta[property="og:description"]') ||
    metaContent(doc, 'meta[name="twitter:description"]');

  let author =
    metaContent(doc, 'meta[name="author"]') ||
    metaContent(doc, 'meta[property="article:author"]');

  let publishedAt = metaContent(doc, 'meta[property="article:published_time"]') || timePublished(doc);

  const jsonLdNodes = collectJsonLdNodes(doc);
  for (const node of jsonLdNodes) {
    if (!author) {
      author = readJsonLdAuthor(node);
    }
    if (!publishedAt) {
      publishedAt = readJsonLdDatePublished(node);
    }
    if (author && publishedAt) {
      break;
    }
  }

  if (!author) {
    author = authorFromDomAttributes(doc);
  }

  const siteName =
    metaContent(doc, 'meta[property="og:site_name"]') ||
    (() => {
      try {
        return new URL(pageUrl).hostname;
      } catch {
        return undefined;
      }
    })();

  const language = doc.documentElement.lang?.trim() || undefined;

  return {
    title,
    canonicalUrl,
    description,
    author,
    publishedAt,
    siteName,
    language,
  };
}
