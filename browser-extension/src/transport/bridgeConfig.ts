export const BRIDGE_CONFIG_STORAGE_KEY = "anchoris:bridgeConfig";

export type BridgeConfig = {
  bridgeUrl: string;
  token: string;
};

export async function loadBridgeConfig(): Promise<BridgeConfig | null> {
  const stored = await chrome.storage.local.get(BRIDGE_CONFIG_STORAGE_KEY);
  const value = stored[BRIDGE_CONFIG_STORAGE_KEY];
  if (!value || typeof value !== "object") {
    return null;
  }
  const bridgeUrl = String((value as BridgeConfig).bridgeUrl ?? "").trim().replace(/\/$/, "");
  const token = String((value as BridgeConfig).token ?? "").trim();
  if (!bridgeUrl || !token) {
    return null;
  }
  if (!bridgeUrl.startsWith("http://127.0.0.1:")) {
    return null;
  }
  return { bridgeUrl, token };
}

export async function saveBridgeConfig(config: BridgeConfig): Promise<void> {
  await chrome.storage.local.set({
    [BRIDGE_CONFIG_STORAGE_KEY]: {
      bridgeUrl: config.bridgeUrl.trim().replace(/\/$/, ""),
      token: config.token.trim(),
    },
  });
}

export async function clearBridgeConfig(): Promise<void> {
  await chrome.storage.local.remove(BRIDGE_CONFIG_STORAGE_KEY);
}
