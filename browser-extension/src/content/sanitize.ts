import { AREA_PICKER_HOST_ID } from "./areaCandidate";
import { ANCHORIS_PICKER_ATTR } from "./areaPickerTarget";

const INLINE_EVENT_HANDLER_PATTERN = /^on[a-z]+$/i;

const SENSITIVE_INPUT_TYPES = new Set([
  "password",
  "hidden",
]);

const SENSITIVE_AUTOCOMPLETE = new Set([
  "cc-number",
  "cc-exp",
  "cc-exp-month",
  "cc-exp-year",
  "cc-csc",
  "cc-name",
  "cc-type",
]);

const SENSITIVE_NAME_PATTERN =
  /(password|passwd|secret|token|csrf|auth|otp|ssn|credit|card|cvv|cvc|api[-_]?key)/i;

function isSensitiveInput(input: HTMLInputElement): boolean {
  const type = (input.getAttribute("type") ?? "text").toLowerCase();
  if (SENSITIVE_INPUT_TYPES.has(type)) {
    return true;
  }

  const autocomplete = input.getAttribute("autocomplete")?.toLowerCase() ?? "";
  if (SENSITIVE_AUTOCOMPLETE.has(autocomplete)) {
    return true;
  }

  const name = `${input.getAttribute("name") ?? ""} ${input.getAttribute("id") ?? ""}`;
  return SENSITIVE_NAME_PATTERN.test(name);
}

function stripInlineEventHandlers(root: Element): void {
  for (const node of root.querySelectorAll("*")) {
    for (const attr of Array.from(node.attributes)) {
      if (INLINE_EVENT_HANDLER_PATTERN.test(attr.name)) {
        node.removeAttribute(attr.name);
      }
    }
  }
}

function removeScripts(root: Element): void {
  root.querySelectorAll("script, noscript").forEach((el) => el.remove());
}

function clearFormValues(root: Element): void {
  root.querySelectorAll("input, textarea, select").forEach((el) => {
    const tag = el.tagName.toLowerCase();
    if (tag === "input") {
      const input = el as HTMLInputElement;
      input.value = "";
      input.removeAttribute("value");
      if (isSensitiveInput(input)) {
        input.removeAttribute("value");
      }
      if ((input.getAttribute("type") ?? "").toLowerCase() === "file") {
        input.removeAttribute("value");
      }
    } else if (tag === "textarea") {
      el.textContent = "";
    } else if (tag === "select") {
      const select = el as HTMLSelectElement;
      select.selectedIndex = -1;
    }
  });
}

export function sanitizeElementSubtree(element: Element): Element {
  const wrapper = element.ownerDocument.createElement("div");
  wrapper.appendChild(element.cloneNode(true));
  const root = wrapper.firstElementChild;
  if (!root) {
    throw new Error("Failed to clone element for sanitization.");
  }
  removeScripts(root);
  stripInlineEventHandlers(root);
  clearFormValues(root);
  return root;
}

export function sanitizedOuterHtml(element: Element): string {
  return sanitizeElementSubtree(element).outerHTML;
}

export function removeAnchorisPickerArtifacts(doc: Document): void {
  doc.getElementById(AREA_PICKER_HOST_ID)?.remove();
  doc.getElementById(`${AREA_PICKER_HOST_ID}-toast`)?.remove();
  doc.querySelectorAll(`[${ANCHORIS_PICKER_ATTR}="true"]`).forEach((node) => {
    node.remove();
  });
}

/**
 * Clone the live document and produce a snapshot safe for export.
 * Does not mutate the user's page.
 */
export function buildSanitizedDocumentSnapshot(doc: Document): Document {
  const serialized = `<!DOCTYPE html>\n${doc.documentElement.outerHTML}`;
  const snapshotDoc = new DOMParser().parseFromString(serialized, "text/html");
  const root = snapshotDoc.documentElement;
  if (!root) {
    throw new Error("Snapshot document has no root element.");
  }
  removeAnchorisPickerArtifacts(snapshotDoc);
  removeScripts(root);
  stripInlineEventHandlers(root);
  clearFormValues(root);
  return snapshotDoc;
}

export function snapshotHtmlFromDocument(doc: Document): string {
  const html = doc.documentElement?.outerHTML?.trim() ?? "";
  return `<!DOCTYPE html>\n${html}`;
}
