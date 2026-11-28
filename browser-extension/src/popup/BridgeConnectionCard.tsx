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

type BridgeConnectionCardProps = {
  onConnectionChange?: (state: { connected: boolean; hasSavedConfig: boolean }) => void;
  manageOpen?: boolean;
  onManageClose?: () => void;
};

function sendBackground<T extends BackgroundResponse>(request: BackgroundRequest): Promise<T> {
  return chrome.runtime.sendMessage(request);
}

export function BridgeConnectionCard({
  onConnectionChange,
  manageOpen = true,
  onManageClose,
}: BridgeConnectionCardProps) {
  const [bridgeUrl, setBridgeUrl] = useState("");
  const [token, setToken] = useState("");
  const [hasSavedConfig, setHasSavedConfig] = useState(false);
  const [statusMessage, setStatusMessage] = useState("Anchoris is not connected.");
  const [connected, setConnected] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [pasteError, setPasteError] = useState<string | null>(null);
  const prevConnectedRef = useRef(false);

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
      setStatusMessage("Connected to Anchoris");
      emitConnectionState(true, saved);
      return;
    }
    setConnected(false);
    const message = result.ok ? "Anchoris is not connected." : result.message;
    setStatusMessage(message);
    emitConnectionState(false, saved);
  }, [emitConnectionState]);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  useEffect(() => {
    if (connected && !prevConnectedRef.current) {
      onManageClose?.();
    }
    prevConnectedRef.current = connected;
  }, [connected, onManageClose]);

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

  const handleConnectionPaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const raw = event.clipboardData.getData("text/plain");
    if (!looksLikeConnectionDetailsPaste(raw)) {
      return;
    }
    event.preventDefault();
    applyConnectionPaste(raw);
  };

  const handleBridgeUrlChange = (raw: string) => {
    setPasteError(null);
    const result = tryApplyConnectionFieldInput(raw, { bridgeUrl, token });
    if (result.ok) {
      setBridgeUrl(result.values.bridgeUrl);
      setToken(result.values.token);
      setNotice(CONNECTION_DETAILS_FILLED_NOTICE);
      return;
    }
    setBridgeUrl(result.values.bridgeUrl);
  };

  const handleTokenChange = (raw: string) => {
    setPasteError(null);
    const result = tryApplyConnectionTokenFieldInput(raw, { bridgeUrl, token });
    if (result.ok) {
      setBridgeUrl(result.values.bridgeUrl);
      setToken(result.values.token);
      setNotice(CONNECTION_DETAILS_FILLED_NOTICE);
      return;
    }
    setToken(result.values.token);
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
      setStatusMessage("Connected to Anchoris");
      onManageClose?.();
      emitConnectionState(true, true);
      setNotice("Connected to Anchoris");
      return;
    }
    setConnected(false);
    const message = result.message;
    setStatusMessage(message);
    emitConnectionState(false, Boolean(bridgeUrl.trim() && token.trim()));
    setNotice(message);
  };

  const disconnect = async () => {
    setNotice(null);
    setPasteError(null);
    await sendBackground({ type: "CLEAR_BRIDGE_CONFIG" });
    setBridgeUrl("");
    setToken("");
    setHasSavedConfig(false);
    setConnected(false);
    setStatusMessage("Anchoris is not connected.");
    emitConnectionState(false, false);
    setNotice("Disconnected. Preview capture is available without a connection.");
  };

  if (connected && !manageOpen) {
    return null;
  }

  return (
    <section className="popup__connection-card" aria-label="Anchoris connection">
      <p className="popup__connection-heading">Local Anchoris Connection</p>
      <p className={`popup__connection-status${connected ? " popup__connection-status--connected" : ""}`}>
        {statusMessage}
      </p>
      {!connected ? (
        <>
          <p className="popup__hint">Preview mode</p>
          <p className="popup__hint">Connect Anchoris to save captures directly to your workspace.</p>
          <p className="popup__hint">Paste connection details from Anchoris to fill both fields.</p>
        </>
      ) : (
        <p className="popup__hint">Captures will be saved to your local workspace.</p>
      )}
      <p className="popup__hint popup__connection-local-note">
        This connection stays on your Mac and is used only to save captures into Anchoris.
      </p>
      <label className="popup__field">
        <span>Bridge URL</span>
        <input
          type="text"
          inputMode="url"
          value={bridgeUrl}
          onChange={(event) => handleBridgeUrlChange(event.target.value)}
          onPaste={handleConnectionPaste}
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
          onChange={(event) => handleTokenChange(event.target.value)}
          onPaste={handleConnectionPaste}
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
      {connected && manageOpen ? (
        <button type="button" className="popup__link-btn" onClick={() => onManageClose?.()}>
          Hide connection details
        </button>
      ) : null}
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
      <button type="button" className="popup__link-btn" onClick={onManageConnection}>
        Manage connection
      </button>
    </div>
  );
}
