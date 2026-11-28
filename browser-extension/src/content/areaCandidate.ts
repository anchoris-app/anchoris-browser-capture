export const AREA_PICKER_HOST_ID = "anchoris-area-picker-host";

export const CONTENT_BLOCK_TAGS = new Set([
  "article",
  "section",
  "main",
  "div",
  "li",
  "blockquote",
  "table",
  "figure",
  "pre",
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "ul",
  "ol",
  "aside",
  "details",
  "form",
]);

export const BLOCKED_CAPTURE_TAGS = new Set([
  "html",
  "body",
  "head",
  "script",
  "style",
  "noscript",
  "meta",
  "link",
  "svg",
  "path",
  "iframe",
]);

const MIN_ELEMENT_SIZE_PX = 8;
const MAX_BODY_COVERAGE_RATIO = 0.92;

export function isPickerHostElement(element: Element): boolean {
  return (
    element.id === AREA_PICKER_HOST_ID ||
    Boolean(element.closest(`#${AREA_PICKER_HOST_ID}`))
  );
}

export function isBlockedCaptureTag(tagName: string): boolean {
  return BLOCKED_CAPTURE_TAGS.has(tagName.toLowerCase());
}

export function isContentBlockTag(tagName: string): boolean {
  return CONTENT_BLOCK_TAGS.has(tagName.toLowerCase());
}

export type ElementVisibilityInput = {
  rect: { width: number; height: number };
  display: string;
  visibility: string;
  opacity: string;
};

export function isVisibleElementMetrics(metrics: ElementVisibilityInput): boolean {
  if (metrics.rect.width < MIN_ELEMENT_SIZE_PX || metrics.rect.height < MIN_ELEMENT_SIZE_PX) {
    return false;
  }
  if (metrics.display === "none" || metrics.visibility === "hidden") {
    return false;
  }
  if (metrics.opacity === "0") {
    return false;
  }
  return true;
}

export function isTooLargeRelativeToBody(
  elementRect: { width: number; height: number },
  bodyRect: { width: number; height: number },
): boolean {
  if (bodyRect.width <= 0 || bodyRect.height <= 0) {
    return false;
  }
  const ratio =
    (elementRect.width * elementRect.height) / (bodyRect.width * bodyRect.height);
  return ratio > MAX_BODY_COVERAGE_RATIO;
}

export function promoteToContentBlock(
  element: Element,
  bodyRect: { width: number; height: number },
): Element {
  const tag = element.tagName.toLowerCase();
  const rect = element.getBoundingClientRect();
  if (
    isContentBlockTag(tag) &&
    !isTooLargeRelativeToBody(rect, bodyRect)
  ) {
    return element;
  }

  let current: Element | null = element.parentElement;
  while (current && current.tagName.toLowerCase() !== "body") {
    const currentTag = current.tagName.toLowerCase();
    const currentRect = current.getBoundingClientRect();
    if (
      isContentBlockTag(currentTag) &&
      !isTooLargeRelativeToBody(currentRect, bodyRect)
    ) {
      return current;
    }
    current = current.parentElement;
  }

  return element;
}

export function pickCaptureCandidateFromPath(
  path: EventTarget[],
  bodyRect: { width: number; height: number },
  isHost: (element: Element) => boolean = isPickerHostElement,
): Element | null {
  for (const node of path) {
    if (!(node instanceof Element) || isHost(node)) {
      continue;
    }

    const tag = node.tagName.toLowerCase();
    if (isBlockedCaptureTag(tag)) {
      continue;
    }

    const rect = node.getBoundingClientRect();
    if (rect.width < MIN_ELEMENT_SIZE_PX || rect.height < MIN_ELEMENT_SIZE_PX) {
      continue;
    }

    return promoteToContentBlock(node, bodyRect);
  }

  return null;
}
