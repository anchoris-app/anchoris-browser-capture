import { useCallback, useEffect, useRef, useState } from "react";
import type { BackgroundRequest, BackgroundResponse } from "../background/messages";
import {
  CONNECTION_DETAILS_FILLED_NOTICE,
  tryApplyConnectionFieldInput,
  tryApplyConnectionPaste,
  tryApplyConnectionTokenFieldInput,
} from "../shared/applyBridgeConnectionPaste";
import { looksLikeConnectionDetailsPaste } from "../shared/parseBridgeConnectionPaste";
import { loadBridgeConfig } from "../transport/bridgeConfig";

type ManualConnectionPanelProps = {
  connected: boolean;
  onConnectionChange?: (state: { connected: boolean; hasSavedConfig: boolean }) => void;
  onClose?: () => void;
  embedded?: boolean;
  showManualByDefault?: boolean;
  manageMode?: boolean;
};

function sendBackground<T extends BackgroundResponse>(request: BackgroundRequest): Promise<T> {
  return chrome.runtime.sendMessage(request);
}

export function ManualConnectionPanel({
  connected: connectedProp,
  onConnectionChange,
  onClose,
  embedded = false,
  showManualByDefault = false,
  manageMode = false,
}: ManualConnectionPanelProps) {
  const [bridgeUrl, setBridgeUrl] = useState("");
  const [token, setToken] = useState("");
  const [hasSavedConfig, setHasSavedConfig] = useState(false);
  const [connected, setConnected] = useState(connectedProp);
  const [notice, setNotice] = useState<string | null>(null);
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [manualVisible, setManualVisible] = useState(embedded || showManualByDefault);
  const prevConnectedRef = useRef(connectedProp);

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
    if (config) {
      setBridgeUrl(config.bridgeUrl);
      setToken(config.token);
    }

    const response = await sendBackground<Extract<BackgroundResponse, { type: "BRIDGE_STATUS" }>>({
      type: "GET_BRIDGE_STATUS",
    });
    const result = response.result;
    if (result.ok && result.connected) {
      setConnected(true);
      emitConnectionState(true, saved);
      return;
    }
    setConnected(false);
    emitConnectionState(false, saved);
  }, [emitConnectionState]);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  useEffect(() => {
    setConnected(connectedProp);
  }, [connectedProp]);

  useEffect(() => {
    if (connected && !prevConnectedRef.current) {
      onClose?.();
    }
    prevConnectedRef.current = connected;
  }, [connected, onClose]);

  const applyConnectionPaste = (raw: string): boolean => {
    const result = tryApplyConnectionPaste(raw, { bridgeUrl, token });
    if (!result.ok) {
      setPasteError(result.error);
      return false;
    }
    setPasteError(null);
    setBridgeUrl(result.values.bridgeUrl);
    setToken(result.values.token);
    if (result.filledBoth) {
      setNotice(CONNECTION_DETAILS_FILLED_NOTICE);
    }
    return true;
  };

  const saveConnection = async () => {
    setNotice(null);
    setPasteError(null);
    await sendBackground({ type: "SAVE_BRIDGE_CONFIG", bridgeUrl, token });
    setHasSavedConfig(Boolean(bridgeUrl.trim() && token.trim()));
    await refreshStatus();
    setNotice("Connection saved.");
  };

  const testConnection = async () => {
    setNotice(null);
    setPasteError(null);
    const response = await sendBackground<
      Extract<BackgroundResponse, { type: "BRIDGE_TEST_RESULT" }>
    >({
      type: "TEST_BRIDGE_CONNECTION",
      bridgeUrl,
      token,
    });
    const result = response.result;
    if (result.ok && result.connected) {
      await sendBackground({ type: "SAVE_BRIDGE_CONFIG", bridgeUrl, token });
      setHasSavedConfig(true);
      setConnected(true);
      onClose?.();
      emitConnectionState(true, true);
      setNotice("Connected to Anchoris");
      return;
    }
    setConnected(false);
    emitConnectionState(false, Boolean(bridgeUrl.trim() && token.trim()));
    setNotice(result.message);
  };

  const disconnect = async () => {
    setNotice(null);
    setPasteError(null);
    const response = await sendBackground<
      Extract<BackgroundResponse, { type: "BRIDGE_CONFIG_CLEARED" }>
    >({ type: "CLEAR_BRIDGE_CONFIG" });
    setBridgeUrl("");
    setToken("");
    setHasSavedConfig(false);
    setConnected(false);
    emitConnectionState(false, false);
    if (response.revokeFailed) {
      setNotice("Disconnected here. Anchoris may still list this browser until it refreshes.");
    } else {
      setNotice("Disconnected. Preview capture is available without a connection.");
    }
    onClose?.();
  };

  return (
    <section
      className={embedded ? "popup__manual-connection popup__manual-connection--embedded" : "popup__connection-card"}
      aria-label="Manual connection"
    >
      {!embedded ? (
        <>
          <p className="popup__connection-heading">Manage connection</p>
          <div className="popup__connection-actions popup__connection-actions--compact">
            <button type="button" className="popup__action-btn" onClick={() => void testConnection()}>
              Test connection
            </button>
            <button
              type="button"
              className="popup__action-btn popup__action-btn--destructive"
              onClick={() => void disconnect()}
            >
              Disconnect
            </button>
            <button type="button" className="popup__action-btn" onClick={() => onClose?.()}>
              Done
            </button>
          </div>
          {!manualVisible ? (
            <button type="button" className="popup__link-btn" onClick={() => setManualVisible(true)}>
              Manual connection
            </button>
          ) : null}
        </>
      ) : null}

      {manualVisible ? (
        <>
          {embedded ? (
            <p className="popup__connection-heading">Manual connection</p>
          ) : null}
          <label className="popup__field">
            <span>Bridge URL</span>
            <input
              type="text"
              inputMode="url"
              value={bridgeUrl}
              onChange={(event) => {
                setPasteError(null);
                const result = tryApplyConnectionFieldInput(event.target.value, { bridgeUrl, token });
                if (result.ok) {
                  setBridgeUrl(result.values.bridgeUrl);
                  setToken(result.values.token);
                  setNotice(CONNECTION_DETAILS_FILLED_NOTICE);
                  return;
                }
                setBridgeUrl(result.values.bridgeUrl);
              }}
              onPaste={(event) => {
                const raw = event.clipboardData.getData("text/plain");
                if (!looksLikeConnectionDetailsPaste(raw)) return;
                event.preventDefault();
                applyConnectionPaste(raw);
              }}
              placeholder="http://127.0.0.1:49152"
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          <label className="popup__field">
            <span>Token</span>
            <input
              type="password"
              value={token}
              onChange={(event) => {
                setPasteError(null);
                const result = tryApplyConnectionTokenFieldInput(event.target.value, { bridgeUrl, token });
                if (result.ok) {
                  setBridgeUrl(result.values.bridgeUrl);
                  setToken(result.values.token);
                  setNotice(CONNECTION_DETAILS_FILLED_NOTICE);
                  return;
                }
                setToken(result.values.token);
              }}
              onPaste={(event) => {
                const raw = event.clipboardData.getData("text/plain");
                if (!looksLikeConnectionDetailsPaste(raw)) return;
                event.preventDefault();
                applyConnectionPaste(raw);
              }}
              placeholder="Paste token from Anchoris"
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          {pasteError ? <p className="popup__error">{pasteError}</p> : null}
          <div className="popup__connection-actions">
            <button type="button" className="popup__button popup__button--ghost" onClick={() => void saveConnection()}>
              Save connection
            </button>
            <button type="button" className="popup__button popup__button--ghost" onClick={() => void testConnection()}>
              Test connection
            </button>
            {connected || hasSavedConfig ? (
              <button type="button" className="popup__button popup__button--ghost" onClick={() => void disconnect()}>
                Disconnect
              </button>
            ) : null}
          </div>
          {embedded && onClose ? (
            <button type="button" className="popup__link-btn" onClick={onClose}>
              Hide manual connection
            </button>
          ) : null}
        </>
      ) : null}

      {notice ? <p className="popup__hint">{notice}</p> : null}
      {!embedded && !manageMode && onClose ? (
        <button type="button" className="popup__link-btn" onClick={onClose}>
          Hide connection details
        </button>
      ) : null}
    </section>
  );
}
