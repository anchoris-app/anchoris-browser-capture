import { useCallback, useEffect, useState } from "react";
import type { BackgroundRequest, BackgroundResponse } from "../background/messages";
import { loadBridgeConfig } from "../transport/bridgeConfig";
import { ManualConnectionPanel } from "./ManualConnectionPanel";

type ConnectToAnchorisCardProps = {
  onConnectionChange?: (state: { connected: boolean; hasSavedConfig: boolean }) => void;
  manageOpen?: boolean;
  onManageClose?: () => void;
};

function sendBackground<T extends BackgroundResponse>(request: BackgroundRequest): Promise<T> {
  return chrome.runtime.sendMessage(request);
}

export function ConnectToAnchorisCard({
  onConnectionChange,
  manageOpen = false,
  onManageClose,
}: ConnectToAnchorisCardProps) {
  const [connected, setConnected] = useState(false);
  const [hasSavedConfig, setHasSavedConfig] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [pairing, setPairing] = useState(false);
  const [statusMessage, setStatusMessage] = useState("Connect to Anchoris");
  const [notice, setNotice] = useState<string | null>(null);

  const emitConnectionState = useCallback(
    (nextConnected: boolean, nextHasConfig: boolean) => {
      onConnectionChange?.({ connected: nextConnected, hasSavedConfig: nextHasConfig });
    },
    [onConnectionChange],
  );

  const refreshStatus = useCallback(async () => {
    const config = await loadBridgeConfig();
    const saved = Boolean(config);
    setHasSavedConfig(saved);

    const response = await sendBackground<Extract<BackgroundResponse, { type: "BRIDGE_STATUS" }>>({
      type: "GET_BRIDGE_STATUS",
    });
    const result = response.result;
    if (result.ok && result.connected) {
      setConnected(true);
      setStatusMessage("Connected to Anchoris");
      emitConnectionState(true, saved);
      return;
    }
    setConnected(false);
    setStatusMessage(result.ok ? "Connect to Anchoris" : result.message);
    emitConnectionState(false, saved);
  }, [emitConnectionState]);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const startPairing = async () => {
    setNotice(null);
    setPairing(true);
    setStatusMessage("Waiting for Anchoris approval…");
    const response = await sendBackground<
      Extract<BackgroundResponse, { type: "ONE_CLICK_PAIRING_RESULT" }>
    >({ type: "START_ONE_CLICK_PAIRING" });
    setPairing(false);
    if (response.result.ok) {
      setConnected(true);
      setHasSavedConfig(true);
      setStatusMessage("Connected to Anchoris");
      setNotice("Captures will be saved to your local workspace.");
      onManageClose?.();
      emitConnectionState(true, true);
      return;
    }
    setStatusMessage("Connect to Anchoris");
    setNotice(response.result.error.message);
    emitConnectionState(false, hasSavedConfig);
  };

  const cancelPairing = async () => {
    await sendBackground({ type: "CANCEL_ONE_CLICK_PAIRING" });
    setPairing(false);
    setStatusMessage("Connect to Anchoris");
    setNotice(null);
  };

  if (connected && !manageOpen) {
    return null;
  }

  if (manageOpen) {
    return (
      <ManualConnectionPanel
        connected={connected}
        onConnectionChange={({ connected: c, hasSavedConfig: h }) => emitConnectionState(c, h)}
        onClose={() => onManageClose?.()}
        manageMode
      />
    );
  }

  return (
    <section className="popup__connection-card" aria-label="Connect to Anchoris">
      <p className="popup__connection-heading">Connect to Anchoris</p>
      <p className="popup__hint">
        Save pages, selections, and web areas into your local Anchoris workspace.
      </p>
      {!pairing ? (
        <button
          type="button"
          className="popup__button popup__button--connect"
          onClick={() => void startPairing()}
        >
          Connect to Anchoris
        </button>
      ) : (
        <div className="popup__pairing-wait">
          <p className="popup__connection-status">{statusMessage}</p>
          <button type="button" className="popup__button popup__button--ghost" onClick={() => void cancelPairing()}>
            Cancel
          </button>
        </div>
      )}
      {!pairing ? (
        <p className="popup__hint">Anchoris will ask you to approve this browser on your Mac.</p>
      ) : null}
      {!manualOpen ? (
        <button type="button" className="popup__link-btn" onClick={() => setManualOpen(true)}>
          Manual connection
        </button>
      ) : (
        <ManualConnectionPanel
          connected={connected}
          onConnectionChange={({ connected: c, hasSavedConfig: h }) => emitConnectionState(c, h)}
          onClose={() => setManualOpen(false)}
          embedded
        />
      )}
      {notice ? <p className="popup__hint">{notice}</p> : null}
    </section>
  );
}

type ConnectedConnectionStripProps = {
  onManageConnection: () => void;
};

export function ConnectedConnectionStrip({ onManageConnection }: ConnectedConnectionStripProps) {
  return (
    <div className="popup__connected-strip">
      <p className="popup__connected-strip-text">Connected to Anchoris · Saved locally on this Mac</p>
      <button
        type="button"
        className="popup__manage-connection-button"
        onClick={onManageConnection}
        aria-label="Manage connection"
      >
        Manage connection
      </button>
    </div>
  );
}
