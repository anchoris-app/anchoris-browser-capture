import type { BrowserCaptureAssetV1 } from "@anchoris/capture-contract";

const TRACKING_PIXEL_MAX_DIMENSION = 3;

function isTrackingPixel(width?: number, height?: number): boolean {
  if (width === undefined || height === undefined) {
    return false;
  }
  return width <= TRACKING_PIXEL_MAX_DIMENSION && height <= TRACKING_PIXEL_MAX_DIMENSION;
}

function isDataUrlLarge(src: string): boolean {
  if (!src.startsWith("data:")) {
    return false;
  }
  return src.length > 256;
}

export function toAbsoluteImageUrl(src: string, baseUrl: string): string | null {
  const trimmed = src.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.startsWith("data:")) {
    return isDataUrlLarge(trimmed) ? null : trimmed;
  }
  try {
    return new URL(trimmed, baseUrl).href;
  } catch {
    return null;
  }
}

export function collectImageAssets(root: ParentNode, baseUrl: string): BrowserCaptureAssetV1[] {
  const seen = new Set<string>();
  const assets: BrowserCaptureAssetV1[] = [];

  for (const img of root.querySelectorAll("img")) {
    const src = img.getAttribute("src") ?? img.getAttribute("srcset")?.split(",")[0]?.trim().split(" ")[0];
    if (!src) {
      continue;
    }

    const absolute = toAbsoluteImageUrl(src, baseUrl);
    if (!absolute || seen.has(absolute)) {
      continue;
    }

    const width = parseDimension(img.getAttribute("width") ?? img.width);
    const height = parseDimension(img.getAttribute("height") ?? img.height);
    if (isTrackingPixel(width, height)) {
      continue;
    }

    seen.add(absolute);
    assets.push({
      originalUrl: absolute,
      kind: "image",
      alt: img.getAttribute("alt")?.trim() || undefined,
      width,
      height,
    });
  }

  return assets;
}

function parseDimension(value: string | number | undefined): number | undefined {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return value;
  }
  if (typeof value === "string") {
    const parsed = Number.parseInt(value, 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
  }
  return undefined;
}

export function dedupeAssets(assets: BrowserCaptureAssetV1[]): BrowserCaptureAssetV1[] {
  const seen = new Set<string>();
  const result: BrowserCaptureAssetV1[] = [];
  for (const asset of assets) {
    if (seen.has(asset.originalUrl)) {
      continue;
    }
    seen.add(asset.originalUrl);
    result.push(asset);
  }
  return result;
}
