import {
  AREA_PICKER_HOST_ID,
  isBlockedCaptureTag,
  isContentBlockTag,
  isTooLargeRelativeToBody,
  promoteToContentBlock,
} from "./areaCandidate";
import { extractVisibleText } from "./captureArea";

export const ANCHORIS_PICKER_ATTR = "data-anchoris-picker";

export const PICKER_CLASS_NAMES = new Set([
  "anchoris-picker-root",
  "anchoris-picker-banner",
  "anchoris-picker-highlight",
  "anchoris-picker-label",
  "anchoris-picker-capture-layer",
  "anchoris-picker-toast",
]);

const MIN_ELEMENT_SIZE_PX = 8;
const VIEWPORT_COVERAGE_REJECT_RATIO = 0.95;

const ELEMENT_NODE = 1;

export function isAnchorisPickerNode(node: Node | null): boolean {
  if (!node) {
    return false;
  }

  if (node.nodeType === ELEMENT_NODE) {
    const element = node as Element;
    if (element.id === AREA_PICKER_HOST_ID) {
      return true;
    }
    if (element.getAttribute(ANCHORIS_PICKER_ATTR) === "true") {
      return true;
    }
    for (const className of PICKER_CLASS_NAMES) {
      if (element.classList.contains(className)) {
        return true;
      }
    }
    if (element.closest(`#${AREA_PICKER_HOST_ID}`)) {
      return true;
    }
  }

  const root = node.getRootNode();
  if (root !== node && "host" in root) {
    const host = (root as ShadowRoot).host;
    if (host && isAnchorisPickerNode(host)) {
      return true;
    }
  }

  return false;
}

export function isViewportSizedOverlay(
  rect: { width: number; height: number },
  viewport: { width: number; height: number },
): boolean {
  if (viewport.width <= 0 || viewport.height <= 0) {
    return false;
  }
  const widthRatio = rect.width / viewport.width;
  const heightRatio = rect.height / viewport.height;
  return widthRatio >= VIEWPORT_COVERAGE_REJECT_RATIO && heightRatio >= VIEWPORT_COVERAGE_REJECT_RATIO;
}

function elementHasCaptureableContent(element: Element): boolean {
  const text = extractVisibleText(element);
  if (text.length > 0) {
    return true;
  }
  return element.querySelector("img, picture, video, table, pre, code, article, h1, h2, h3, p") !== null;
}

function refineOversizedCandidate(element: Element, bodyRect: { width: number; height: number }): Element {
  const rect = element.getBoundingClientRect();
  if (!isTooLargeRelativeToBody(rect, bodyRect)) {
    return element;
  }

  const descendants = Array.from(element.querySelectorAll("*")).filter((child) => {
    if (child.nodeType !== ELEMENT_NODE || isAnchorisPickerNode(child)) {
      return false;
    }
    const childRect = child.getBoundingClientRect();
    if (childRect.width < MIN_ELEMENT_SIZE_PX || childRect.height < MIN_ELEMENT_SIZE_PX) {
      return false;
    }
    return isContentBlockTag(child.tagName.toLowerCase()) && elementHasCaptureableContent(child);
  });

  if (descendants.length > 0) {
    return descendants.sort(
      (a, b) => a.getBoundingClientRect().width * a.getBoundingClientRect().height -
        b.getBoundingClientRect().width * b.getBoundingClientRect().height,
    )[0];
  }

  return element;
}

export type AreaCandidateRejectReason =
  | "picker_node"
  | "blocked_tag"
  | "too_small"
  | "viewport_overlay"
  | "no_content";

export type ChooseAreaCandidateResult =
  | { ok: true; candidate: Element }
  | { ok: false; reason: AreaCandidateRejectReason; element?: Element };

export function chooseAreaCandidate(
  rawTarget: Element | null,
  bodyRect: { width: number; height: number },
  viewport: { width: number; height: number } = bodyRect,
): ChooseAreaCandidateResult {
  if (!rawTarget || isAnchorisPickerNode(rawTarget)) {
    return { ok: false, reason: "picker_node", element: rawTarget ?? undefined };
  }

  const tag = rawTarget.tagName.toLowerCase();
  if (isBlockedCaptureTag(tag)) {
    return { ok: false, reason: "blocked_tag", element: rawTarget };
  }

  const rawRect = rawTarget.getBoundingClientRect();
  if (rawRect.width < MIN_ELEMENT_SIZE_PX || rawRect.height < MIN_ELEMENT_SIZE_PX) {
    return { ok: false, reason: "too_small", element: rawTarget };
  }

  if (isViewportSizedOverlay(rawRect, viewport)) {
    const className = rawTarget.getAttribute("class") ?? "";
    if (
      className.includes("anchoris-picker") ||
      rawTarget.getAttribute(ANCHORIS_PICKER_ATTR) === "true"
    ) {
      return { ok: false, reason: "viewport_overlay", element: rawTarget };
    }
  }

  let candidate = promoteToContentBlock(rawTarget, bodyRect);
  if (isAnchorisPickerNode(candidate)) {
    return { ok: false, reason: "picker_node", element: candidate };
  }

  candidate = refineOversizedCandidate(candidate, bodyRect);

  const candidateRect = candidate.getBoundingClientRect();
  if (isViewportSizedOverlay(candidateRect, viewport) && !elementHasCaptureableContent(candidate)) {
    return { ok: false, reason: "viewport_overlay", element: candidate };
  }

  if (!elementHasCaptureableContent(candidate)) {
    return { ok: false, reason: "no_content", element: candidate };
  }

  return { ok: true, candidate };
}

export type UnderlyingElementQuery = {
  elementFromPoint: (x: number, y: number) => Element | null;
};

export function resolveUnderlyingElement(
  clientX: number,
  clientY: number,
  query: UnderlyingElementQuery,
): Element | null {
  const element = query.elementFromPoint(clientX, clientY);
  if (!element || isAnchorisPickerNode(element)) {
    return null;
  }
  return element;
}
