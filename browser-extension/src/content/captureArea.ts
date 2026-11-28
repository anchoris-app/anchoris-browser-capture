import type { BrowserCaptureAreaInfo } from "@anchoris/capture-contract";
import { isAnchorisPickerNode } from "./areaPickerTarget";
import { dedupeAssets, collectImageAssets } from "./images";
import { buildBestEffortSelector, normalizeRect } from "./areaSelector";
import { captureCurrentPage, type CapturePageResult } from "./capturePage";
import { sanitizeElementSubtree } from "./sanitize";

export function extractVisibleText(element: Element): string {
  const htmlElement = element as HTMLElement;
  const text = htmlElement.innerText || element.textContent || "";
  return text.replace(/\s+/g, " ").trim();
}

export function extractAreaInfo(element: Element): BrowserCaptureAreaInfo {
  const sanitized = sanitizeElementSubtree(element);
  const sanitizedHtml = sanitized.outerHTML;
  const text = extractVisibleText(element);
  const rect = element.getBoundingClientRect();

  return {
    html: sanitizedHtml,
    text,
    selector: buildBestEffortSelector(element),
    tagName: element.tagName.toLowerCase(),
    role: element.getAttribute("role")?.trim() || undefined,
    ariaLabel: element.getAttribute("aria-label")?.trim() || undefined,
    rect: normalizeRect(rect),
  };
}

export function collectAssetsForElement(element: Element, baseUrl: string) {
  const container = element.ownerDocument.createElement("div");
  container.appendChild(sanitizeElementSubtree(element));
  return collectImageAssets(container, baseUrl);
}

function hasNonTextCaptureableContent(element: Element): boolean {
  return (
    element.querySelector(
      "img, picture, table, figure, form, input, textarea, select, video, svg, pre, code, article",
    ) !== null
  );
}

export function buildAreaCapturePayload(
  element: Element,
  doc: Document = document,
): CapturePageResult {
  if (isAnchorisPickerNode(element)) {
    return {
      ok: false,
      code: "AREA_TARGET_NOT_FOUND",
      message: "No capturable area was selected.",
    };
  }

  const pageResult = captureCurrentPage({ mode: "page" }, doc);
  if (!pageResult.ok) {
    return pageResult;
  }

  const area = extractAreaInfo(element);
  if (!area.html.trim() || area.html.includes("anchoris-picker-capture-layer")) {
    return {
      ok: false,
      code: "AREA_EMPTY",
      message: "No capturable area was selected.",
    };
  }

  if (!area.text.trim() && !hasNonTextCaptureableContent(element)) {
    return {
      ok: false,
      code: "AREA_EMPTY",
      message: "No capturable area was selected.",
    };
  }

  const baseUrl = doc.baseURI || doc.location?.href || pageResult.payload.sourceUrl;
  const areaAssets = collectAssetsForElement(element, baseUrl);
  const mergedAssets = dedupeAssets([
    ...(pageResult.payload.assets ?? []),
    ...areaAssets,
  ]);

  return {
    ok: true,
    payload: {
      ...pageResult.payload,
      mode: "area",
      area,
      selectedHtml: undefined,
      selectedText: undefined,
      assets: mergedAssets.length > 0 ? mergedAssets : undefined,
    },
  };
}
