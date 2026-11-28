export function buildBestEffortSelector(element: Element): string {
  const parts: string[] = [];
  let current: Element | null = element;
  const root = element.ownerDocument.documentElement;

  while (current && current !== root) {
    let part = current.tagName.toLowerCase();

    if (current.id) {
      part += `#${escapeCssIdentifier(current.id)}`;
      parts.unshift(part);
      break;
    }

    const parent: Element | null = current.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children).filter(
        (child: Element) => child.tagName === current!.tagName,
      );
      if (siblings.length > 1) {
        const index = siblings.indexOf(current) + 1;
        part += `:nth-of-type(${index})`;
      }
    }

    parts.unshift(part);
    current = parent;
  }

  const selector = parts.join(" > ");
  if (selector.length > 2_000) {
    return selector.slice(0, 2_000);
  }
  return selector;
}

function escapeCssIdentifier(value: string): string {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
    return CSS.escape(value);
  }
  return value.replace(/[^a-zA-Z0-9_-]/g, "\\$&");
}

export function normalizeRect(rect: DOMRect | DOMRectReadOnly): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  return {
    x: Math.max(0, Math.round(rect.x)),
    y: Math.max(0, Math.round(rect.y)),
    width: Math.max(0, Math.round(rect.width)),
    height: Math.max(0, Math.round(rect.height)),
  };
}
