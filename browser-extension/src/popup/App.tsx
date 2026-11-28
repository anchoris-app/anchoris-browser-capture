import { useCallback, useEffect, useMemo, useState } from "react";
import type { BrowserCapturePayloadV1 } from "@anchoris/capture-contract";
import type {
  BackgroundRequest,
  BackgroundResponse,
  CaptureResult,
  TabStatusResult,
} from "../background/messages";
import { POPUP_COPY_PAYLOAD_MAX_BYTES } from "../shared/constants";
import { SelectAreaButton } from "./AreaSelectIcon";
import { ConnectToAnchorisCard, ConnectedConnectionStrip } from "./ConnectToAnchorisCard";
import {
  connectionStatusPill,
  connectionStatusPillLabel,
  openAnchorisWebsite,
  shouldShowDevelopmentPreview,
} from "./bridgeConnectionUi";
import { ProjectPicker } from "./ProjectPicker";
import brandMarkUrl from "../../public/brand/anchoris-mark-small.svg?url";
import "./popup.css";

type ViewState = "idle" | "capturing" | "area-selecting" | "prepared" | "error";

type SavedCaptureMeta = {
  captureId?: string;
  path?: string;
  title?: string;
  projectAttachWarning?: string;
  openError?: string;
};

function sendBackground<T extends BackgroundResponse>(
  request: BackgroundRequest,
): Promise<T> {
  return chrome.runtime.sendMessage(request);
}

function payloadByteLength(payload: BrowserCapturePayloadV1): number {
  return new TextEncoder().encode(JSON.stringify(payload)).length;
}

function modeLabel(mode: BrowserCapturePayloadV1["mode"]): string {
  switch (mode) {
    case "page":
      return "Page";
    case "selection":
      return "Selection";
    case "area":
      return "Area";
    default:
      return mode;
  }
}

function summarizePayload(payload: BrowserCapturePayloadV1) {
  const base = {
    mode: payload.mode,
    modeLabel: modeLabel(payload.mode),
    title: payload.title,
    sourceUrl: payload.sourceUrl,
    canonicalUrl: payload.canonicalUrl,
    htmlBytes: new TextEncoder().encode(payload.renderedHtml).length,
    assetCount: payload.assets?.length ?? 0,
    capturedAt: payload.capturedAt,
  };

  if (payload.mode === "area" && payload.area) {
    const area = payload.area;
    const areaTextPreview = area.text.trim()
      ? area.text.slice(0, 80) + (area.text.length > 80 ? "…" : "")
      : "Image area";
    const areaWidth = area.rect ? Math.round(area.rect.width) : 0;
    const areaHeight = area.rect ? Math.round(area.rect.height) : 0;
    return {
      ...base,
      areaTextPreview,
      areaTextChars: area.text.length,
      areaHtmlChars: area.html.length,
      areaWidth,
      areaHeight,
      tagName: area.tagName,
      selector: area.selector,
    };
  }

  return {
    ...base,
    hasSelection: Boolean(payload.selectedText),
  };
}

function applySavedMetaFromResult(result: Extract<CaptureResult, { ok: true }>): SavedCaptureMeta {
  return {
    captureId: result.captureId,
    path: result.path,
    title: result.title ?? result.payload.title,
    projectAttachWarning: result.projectAttachWarning,
  };
}

export function App() {
  const [tabStatus, setTabStatus] = useState<TabStatusResult | null>(null);
  const [view, setView] = useState<ViewState>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [payload, setPayload] = useState<BrowserCapturePayloadV1 | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [savedToApp, setSavedToApp] = useState(false);
  const [savedMeta, setSavedMeta] = useState<SavedCaptureMeta | null>(null);
  const [connectionState, setConnectionState] = useState({
    connected: false,
    hasSavedConfig: false,
  });
  const [manageConnectionOpen, setManageConnectionOpen] = useState(false);
  const [devPanelOpen, setDevPanelOpen] = useState(false);
  const [openingInApp, setOpeningInApp] = useState(false);

  const refreshStatus = useCallback(async () => {
    const response = await sendBackground<Extract<BackgroundResponse, { type: "TAB_STATUS" }>>({
      type: "GET_TAB_STATUS",
    });
    setTabStatus(response.result);
  }, []);

  const loadLastPayload = useCallback(async () => {
    const [payloadResponse, deliveryResponse] = await Promise.all([
      sendBackground<Extract<BackgroundResponse, { type: "LAST_PAYLOAD" }>>({
        type: "GET_LAST_PAYLOAD",
      }),
      sendBackground<Extract<BackgroundResponse, { type: "LAST_DELIVERY" }>>({
        type: "GET_LAST_DELIVERY",
      }),
    ]);
    if (payloadResponse.payload) {
      setPayload(payloadResponse.payload);
      const saved = Boolean(deliveryResponse.delivery?.savedToApp);
      setSavedToApp(saved);
      setDevPanelOpen(!saved);
      if (deliveryResponse.delivery) {
        setSavedMeta({
          captureId: deliveryResponse.delivery.captureId,
          path: deliveryResponse.delivery.path,
          title: deliveryResponse.delivery.title ?? payloadResponse.payload.title,
          projectAttachWarning: deliveryResponse.delivery.projectAttachWarning,
          openError: deliveryResponse.delivery.openError,
        });
      }
      if (deliveryResponse.delivery?.bridgeError && !deliveryResponse.delivery.savedToApp) {
        setErrorMessage(deliveryResponse.delivery.bridgeError);
      } else if (deliveryResponse.delivery?.openError) {
        setErrorMessage(deliveryResponse.delivery.openError);
      } else if (deliveryResponse.delivery?.projectAttachWarning) {
        setErrorMessage(deliveryResponse.delivery.projectAttachWarning);
      }
      setView("prepared");
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
    void loadLastPayload();
  }, [loadLastPayload, refreshStatus]);

  const runCapture = async (mode: "page" | "selection") => {
    setView("capturing");
    setErrorMessage(null);
    setShowPreview(false);
    setDevPanelOpen(false);
    setSavedMeta(null);

    const response = await sendBackground<Extract<BackgroundResponse, { type: "CAPTURE_RESULT" }>>({
      type: "CAPTURE",
      mode,
    });

    const result: CaptureResult = response.result;
    if (!result.ok) {
      setView("error");
      setErrorMessage(result.error.message);
      return;
    }

    setPayload(result.payload);
    setSavedToApp(result.savedToApp);
    setSavedMeta(applySavedMetaFromResult(result));
    setDevPanelOpen(!result.savedToApp);
    setView("prepared");
    if (result.projectAttachWarning) {
      setErrorMessage(result.projectAttachWarning);
    } else if (result.bridgeError && !result.savedToApp) {
      setErrorMessage(result.bridgeError);
    }
    void refreshStatus();
  };

  const startAreaCapture = async () => {
    setErrorMessage(null);
    setShowPreview(false);
    setDevPanelOpen(false);
    setSavedMeta(null);
    setView("area-selecting");

    const response = await sendBackground<
      Extract<BackgroundResponse, { type: "START_AREA_CAPTURE_RESULT" }>
    >({
      type: "START_AREA_CAPTURE",
    });

    if (!response.result.ok) {
      setView("error");
      setErrorMessage(response.result.error.message);
      return;
    }

    window.close();
  };

  const openInAnchoris = async () => {
    if (!savedMeta?.path) {
      return;
    }
    setOpeningInApp(true);
    setErrorMessage(null);
    const response = await sendBackground<
      Extract<BackgroundResponse, { type: "OPEN_IN_ANCHORIS_RESULT" }>
    >({
      type: "OPEN_IN_ANCHORIS",
      path: savedMeta.path,
      captureId: savedMeta.captureId,
    });
    setOpeningInApp(false);
    if (!response.result.ok) {
      setErrorMessage(response.result.message);
    }
  };

  const copyPayload = async () => {
    if (!payload) {
      return;
    }
    const bytes = payloadByteLength(payload);
    if (bytes > POPUP_COPY_PAYLOAD_MAX_BYTES) {
      setErrorMessage("Payload is too large to copy. Download the JSON instead.");
      return;
    }
    await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
  };

  const downloadPayload = () => {
    if (!payload) {
      return;
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `anchoris-capture-${Date.now()}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const statusLine = useMemo(() => {
    if (view === "capturing") {
      return "Preparing capture…";
    }
    if (view === "area-selecting") {
      return "Select an area on the page.";
    }
    if (view === "prepared") {
      return savedToApp ? "Saved to Anchoris" : "Capture prepared";
    }
    if (view === "error") {
      return "Capture unavailable";
    }
    if (tabStatus?.ok && !tabStatus.supported) {
      return "This page cannot be captured";
    }
    return "Ready to capture";
  }, [savedToApp, tabStatus, view]);

  const title = tabStatus?.ok ? tabStatus.title : "—";
  const hostname = tabStatus?.ok ? tabStatus.hostname : "—";
  const hasSelection = tabStatus?.ok ? tabStatus.hasSelection : false;
  const canCapture = tabStatus?.ok ? tabStatus.supported : false;
  const copyDisabled = payload ? payloadByteLength(payload) > POPUP_COPY_PAYLOAD_MAX_BYTES : true;
  const pill = connectionStatusPill(connectionState.connected, connectionState.hasSavedConfig);
  const pillLabel = connectionStatusPillLabel(pill);
  const devPreviewMode =
    view === "prepared" && payload
      ? shouldShowDevelopmentPreview(savedToApp, devPanelOpen)
      : "hidden";

  return (
    <div className="popup">
      <header className="popup__header">
        <button
          type="button"
          className="popup__brand-button"
          title="Open Anchoris website"
          onClick={() => openAnchorisWebsite((details) => void chrome.tabs.create(details))}
        >
          <img
            className="popup__brand-mark-image"
            src={brandMarkUrl}
            alt=""
            width={28}
            height={28}
            draggable={false}
            decoding="async"
          />
          <span className="popup__brand-text">
            <span className="popup__brand-name">Anchoris</span>
            <span className="popup__brand-subtitle">Your work, anchored.</span>
          </span>
        </button>
        <span className={`popup__status-pill popup__status-pill--${pill}`}>{pillLabel}</span>
      </header>

      {connectionState.connected && !manageConnectionOpen ? (
        <ConnectedConnectionStrip onManageConnection={() => setManageConnectionOpen(true)} />
      ) : null}

      <ConnectToAnchorisCard
        manageOpen={manageConnectionOpen}
        onManageClose={() => setManageConnectionOpen(false)}
        onConnectionChange={setConnectionState}
      />

      <ProjectPicker connected={connectionState.connected} />

      <section className="popup__status-card">
        <p className="popup__status-label">{statusLine}</p>
        {savedToApp && savedMeta?.title ? (
          <p className="popup__saved-title">{savedMeta.title}</p>
        ) : null}
        <h1 className="popup__page-title">{title}</h1>
        <p className="popup__hostname">{hostname}</p>
        <div className="popup__meta-row">
          <span>{hasSelection ? "Selection available" : "No selection"}</span>
          <span>{canCapture ? "Capture supported" : "Capture not supported"}</span>
        </div>
        {payload?.mode === "area" && payload.area ? (
          <p className="popup__area-summary">
            {payload.area.text.trim()
              ? `${payload.area.text.slice(0, 80)}${payload.area.text.length > 80 ? "…" : ""}`
              : "Image area"}
            {payload.area.rect ? (
              <>
                {" · "}
                {Math.round(payload.area.rect.width)}×{Math.round(payload.area.rect.height)}
              </>
            ) : null}
            {(payload.assets?.length ?? 0) > 0 ? ` · ${payload.assets!.length} assets` : ""}
          </p>
        ) : null}
        {payload ? (
          <p className="popup__mode-chip">Mode: {modeLabel(payload.mode)}</p>
        ) : null}
        {savedToApp && savedMeta?.path ? (
          <button
            type="button"
            className="popup__button popup__button--primary popup__open-in-app"
            disabled={openingInApp}
            onClick={() => void openInAnchoris()}
          >
            Open in Anchoris
          </button>
        ) : null}
      </section>

      {errorMessage ? <p className="popup__error">{errorMessage}</p> : null}

      <div className="popup__actions">
        <button
          type="button"
          className="popup__button popup__button--primary"
          disabled={!canCapture || view === "capturing" || view === "area-selecting"}
          onClick={() => void runCapture("page")}
        >
          Capture page
        </button>
        <SelectAreaButton
          disabled={!canCapture || view === "capturing" || view === "area-selecting"}
          onClick={() => void startAreaCapture()}
        />
        <button
          type="button"
          className="popup__button popup__button--secondary"
          disabled={!canCapture || !hasSelection || view === "capturing" || view === "area-selecting"}
          onClick={() => void runCapture("selection")}
        >
          Capture selection
        </button>
        {!hasSelection ? (
          <p className="popup__hint">Select text on the page to capture a selection.</p>
        ) : null}
        {view === "area-selecting" ? (
          <p className="popup__hint">Now click an area on the page.</p>
        ) : null}
        {view === "error" && !savedToApp ? (
          <p className="popup__hint">Preview capture is still available without a connection.</p>
        ) : null}
      </div>

      {devPreviewMode === "toggle" ? (
        <button
          type="button"
          className="popup__advanced-toggle"
          onClick={() => setDevPanelOpen(true)}
        >
          Preview capture
        </button>
      ) : null}

      {devPreviewMode === "open" ? (
        <section className={`popup__dev-panel${savedToApp ? " popup__dev-panel--subtle" : ""}`}>
          <p className="popup__dev-label">Capture details</p>
          <div className="popup__dev-actions">
            <button
              type="button"
              className="popup__button popup__button--ghost"
              onClick={() => setShowPreview((v) => !v)}
            >
              Preview payload
            </button>
            <button type="button" className="popup__button popup__button--ghost" onClick={downloadPayload}>
              Download payload JSON
            </button>
            <button
              type="button"
              className="popup__button popup__button--ghost"
              disabled={copyDisabled}
              onClick={() => void copyPayload()}
            >
              Copy payload JSON
            </button>
            {savedToApp ? (
              <button
                type="button"
                className="popup__button popup__button--ghost"
                onClick={() => {
                  setDevPanelOpen(false);
                  setShowPreview(false);
                }}
              >
                Hide preview details
              </button>
            ) : null}
          </div>
          {copyDisabled ? (
            <p className="popup__hint">Payload is too large to copy. Use Download payload JSON.</p>
          ) : null}
          {showPreview ? (
            <pre className="popup__preview">{JSON.stringify(summarizePayload(payload!), null, 2)}</pre>
          ) : null}
        </section>
      ) : null}

      <footer className="popup__footer">
        {connectionState.connected
          ? "Captures can be saved directly to your local Anchoris workspace."
          : "Connect Anchoris to save captures directly to your workspace."}
      </footer>
    </div>
  );
}
