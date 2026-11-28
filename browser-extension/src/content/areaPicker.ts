import {
  ANCHORIS_PICKER_ATTR,
  chooseAreaCandidate,
  isAnchorisPickerNode,
  resolveUnderlyingElement,
} from "./areaPickerTarget";
import { buildAreaCapturePayload } from "./captureArea";
import { AREA_PICKER_HOST_ID } from "./areaCandidate";
import { areaCaptureSuccessToast } from "../shared/areaCaptureToast";

const LOG_PREFIX = "[Anchoris Capture]";

const PICKER_STYLE = `
:host {
  all: initial;
}
.anchoris-picker-root {
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  pointer-events: none;
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
}
.anchoris-picker-banner {
  position: fixed;
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2147483647;
  background: rgba(43, 33, 24, 0.92);
  color: #faf8f5;
  border: 1px solid #b87333;
  border-radius: 999px;
  padding: 8px 14px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.01em;
  box-shadow: 0 8px 24px rgba(43, 33, 24, 0.18);
  pointer-events: none;
}
.anchoris-picker-highlight {
  position: fixed;
  box-sizing: border-box;
  border: 2px solid rgba(185, 120, 69, 0.95);
  background: rgba(185, 120, 69, 0.10);
  border-radius: 8px;
  box-shadow: 0 0 0 9999px rgba(33, 26, 21, 0.03);
  pointer-events: none;
  z-index: 2147483646;
  transition: top 80ms ease, left 80ms ease, width 80ms ease, height 80ms ease;
}
.anchoris-picker-label {
  position: fixed;
  z-index: 2147483647;
  background: #faf8f5;
  color: #2b2118;
  border: 1px solid #e8dfd4;
  border-radius: 8px;
  padding: 4px 8px;
  font-size: 11px;
  font-weight: 600;
  pointer-events: none;
  max-width: 280px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.anchoris-picker-capture-layer {
  position: fixed;
  inset: 0;
  z-index: 2147483645;
  pointer-events: auto;
  cursor: crosshair;
  background: transparent;
}
.anchoris-picker-toast {
  position: fixed;
  top: 56px;
  right: 16px;
  z-index: 2147483647;
  background: #faf8f5;
  color: #2b2118;
  border: 1px solid #e8dfd4;
  border-left: 3px solid #b87333;
  border-radius: 10px;
  padding: 10px 12px;
  font-size: 12px;
  font-weight: 600;
  box-shadow: 0 10px 30px rgba(43, 33, 24, 0.12);
  pointer-events: none;
}
`;

type PickerState = {
  host: HTMLElement;
  shadow: ShadowRoot;
  highlight: HTMLDivElement;
  label: HTMLDivElement;
  captureLayer: HTMLDivElement;
  toast: HTMLDivElement | null;
  currentCandidate: Element | null;
  cleanup: () => void;
};

let activePicker: PickerState | null = null;

function markPickerNode(element: HTMLElement): void {
  element.setAttribute(ANCHORIS_PICKER_ATTR, "true");
}

function sendRuntimeMessage(message: Record<string, unknown>): void {
  void chrome.runtime.sendMessage(message);
}

async function sendRuntimeMessageAndWait(
  message: Record<string, unknown>,
): Promise<{ openPopupOk?: boolean } | undefined> {
  try {
    return (await chrome.runtime.sendMessage(message)) as { openPopupOk?: boolean } | undefined;
  } catch {
    return undefined;
  }
}

function logPicker(stage: string, detail: Record<string, unknown>): void {
  console.info(LOG_PREFIX, { stage, ...detail });
}

function viewportSize(): { width: number; height: number } {
  return { width: window.innerWidth, height: window.innerHeight };
}

function bodyRect(): { width: number; height: number } {
  const body = document.body;
  if (!body) {
    return viewportSize();
  }
  const rect = body.getBoundingClientRect();
  return { width: rect.width || window.innerWidth, height: rect.height || window.innerHeight };
}

function getUnderlyingElement(
  clientX: number,
  clientY: number,
  captureLayer: HTMLElement,
  host: HTMLElement,
): Element | null {
  const previousLayerPointerEvents = captureLayer.style.pointerEvents;
  const previousHostPointerEvents = host.style.pointerEvents;
  captureLayer.style.pointerEvents = "none";
  host.style.pointerEvents = "none";

  try {
    return resolveUnderlyingElement(clientX, clientY, {
      elementFromPoint: (x, y) => document.elementFromPoint(x, y),
    });
  } finally {
    captureLayer.style.pointerEvents = previousLayerPointerEvents || "auto";
    host.style.pointerEvents = previousHostPointerEvents;
  }
}

function showToast(root: ShadowRoot, text: string): HTMLDivElement {
  const toast = document.createElement("div");
  toast.className = "anchoris-picker-toast";
  markPickerNode(toast);
  toast.textContent = text;
  root.appendChild(toast);
  return toast;
}

function updateHighlight(state: PickerState, element: Element | null): void {
  state.currentCandidate = element;
  if (!element) {
    state.highlight.style.width = "0";
    state.highlight.style.height = "0";
    state.highlight.style.opacity = "0";
    state.label.style.opacity = "0";
    return;
  }

  const rect = element.getBoundingClientRect();
  state.highlight.style.opacity = "1";
  state.highlight.style.top = `${rect.top}px`;
  state.highlight.style.left = `${rect.left}px`;
  state.highlight.style.width = `${rect.width}px`;
  state.highlight.style.height = `${rect.height}px`;

  const tag = element.tagName.toLowerCase();
  const preview = (element as HTMLElement).innerText?.trim().slice(0, 48);
  state.label.style.top = `${Math.max(8, rect.top - 30)}px`;
  state.label.style.left = `${Math.max(8, rect.left)}px`;
  state.label.style.opacity = "1";
  state.label.textContent = preview ? `${tag} · ${preview}` : `${tag} · Capture this area`;
}

function resolveCandidateAt(
  clientX: number,
  clientY: number,
  state: PickerState,
): Element | null {
  const rawTarget = getUnderlyingElement(clientX, clientY, state.captureLayer, state.host);
  const chosen = chooseAreaCandidate(rawTarget, bodyRect(), viewportSize());

  if (!chosen.ok) {
    logPicker("area_candidate_rejected", {
      reason: chosen.reason,
      tagName: chosen.element?.tagName.toLowerCase(),
      className: chosen.element?.getAttribute("class") ?? undefined,
      id: chosen.element?.id || undefined,
      isPickerNode: rawTarget ? isAnchorisPickerNode(rawTarget) : true,
      sourceUrl: location.href,
    });
    return null;
  }

  logPicker("area_hover_candidate", {
    rawTagName: rawTarget?.tagName.toLowerCase(),
    candidateTagName: chosen.candidate.tagName.toLowerCase(),
    candidateTextLength: (chosen.candidate as HTMLElement).innerText?.trim().length ?? 0,
    candidateRect: chosen.candidate.getBoundingClientRect(),
    isPickerNode: false,
    sourceUrl: location.href,
  });

  return chosen.candidate;
}

function destroyPicker(state: PickerState | null): void {
  if (!state) {
    return;
  }
  state.cleanup();
  state.host.remove();
  activePicker = null;
}

export function startAreaPicker(): void {
  if (activePicker) {
    destroyPicker(activePicker);
  }

  const host = document.createElement("div");
  host.id = AREA_PICKER_HOST_ID;
  markPickerNode(host);
  host.style.all = "initial";
  const shadow = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = PICKER_STYLE;
  shadow.appendChild(style);

  const root = document.createElement("div");
  root.className = "anchoris-picker-root";
  markPickerNode(root);

  const captureLayer = document.createElement("div");
  captureLayer.className = "anchoris-picker-capture-layer";
  markPickerNode(captureLayer);

  const highlight = document.createElement("div");
  highlight.className = "anchoris-picker-highlight";
  markPickerNode(highlight);

  const label = document.createElement("div");
  label.className = "anchoris-picker-label";
  markPickerNode(label);
  label.textContent = "Capture this area";

  const banner = document.createElement("div");
  banner.className = "anchoris-picker-banner";
  markPickerNode(banner);
  banner.textContent = "Click an area to capture it. Press Esc to cancel.";

  root.append(captureLayer, highlight, label, banner);
  shadow.appendChild(root);
  document.documentElement.appendChild(host);

  const state: PickerState = {
    host,
    shadow,
    highlight,
    label,
    captureLayer,
    toast: null,
    currentCandidate: null,
    cleanup: () => {
      captureLayer.removeEventListener("pointermove", onPointerMove, true);
      captureLayer.removeEventListener("click", onClick, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize, true);
    },
  };

  const onPointerMove = (event: PointerEvent) => {
    const candidate = resolveCandidateAt(event.clientX, event.clientY, state);
    updateHighlight(state, candidate);
  };

  const onClick = async (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();

    const candidate =
      state.currentCandidate ?? resolveCandidateAt(event.clientX, event.clientY, state);

    if (!candidate || isAnchorisPickerNode(candidate)) {
      sendRuntimeMessage({
        type: "AREA_CAPTURE_FAILED",
        code: "AREA_TARGET_NOT_FOUND",
        message: "No capturable area was selected.",
      });
      destroyPicker(state);
      return;
    }

    destroyPicker(state);

    const result = buildAreaCapturePayload(candidate);
    if (!result.ok) {
      sendRuntimeMessage({
        type: "AREA_CAPTURE_FAILED",
        code: result.code,
        message: result.message,
      });
      return;
    }

    logPicker("area_click_capture", {
      candidateTagName: candidate.tagName.toLowerCase(),
      areaTextLength: result.payload.area?.text.length ?? 0,
      areaHtmlLength: result.payload.area?.html.length ?? 0,
      rect: result.payload.area?.rect,
      selector: result.payload.area?.selector,
      sourceUrl: result.payload.sourceUrl,
    });

    const response = await sendRuntimeMessageAndWait({
      type: "AREA_CAPTURE_COMPLETED",
      payload: result.payload,
    });

    const toastMessage = areaCaptureSuccessToast(response?.openPopupOk);

    const toastHost = document.createElement("div");
    toastHost.id = `${AREA_PICKER_HOST_ID}-toast`;
    markPickerNode(toastHost);
    toastHost.style.all = "initial";
    const toastShadow = toastHost.attachShadow({ mode: "closed" });
    const toastStyle = document.createElement("style");
    toastStyle.textContent = PICKER_STYLE;
    toastShadow.appendChild(toastStyle);
    const toastRoot = document.createElement("div");
    toastRoot.className = "anchoris-picker-root";
    markPickerNode(toastRoot);
    toastShadow.appendChild(toastRoot);
    showToast(toastShadow, toastMessage);
    document.documentElement.appendChild(toastHost);
    window.setTimeout(() => toastHost.remove(), 1800);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      sendRuntimeMessage({ type: "AREA_CAPTURE_CANCELLED" });
      destroyPicker(state);
    }
  };

  const onScroll = () => {
    if (state.currentCandidate) {
      updateHighlight(state, state.currentCandidate);
    }
  };

  const onResize = onScroll;

  captureLayer.addEventListener("pointermove", onPointerMove, true);
  captureLayer.addEventListener("click", onClick, true);
  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("scroll", onScroll, true);
  window.addEventListener("resize", onResize, true);

  activePicker = state;
}

export function registerAreaPickerGlobal(): void {
  (
    globalThis as typeof globalThis & {
      __ANCHORIS_START_AREA_PICKER__?: () => void;
    }
  ).__ANCHORIS_START_AREA_PICKER__ = startAreaPicker;
}

registerAreaPickerGlobal();
