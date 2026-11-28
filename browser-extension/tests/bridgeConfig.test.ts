import assert from "node:assert/strict";
import {
  clearBridgeConfig,
  loadBridgeConfig,
  saveBridgeConfig,
  BRIDGE_CONFIG_STORAGE_KEY,
} from "../src/transport/bridgeConfig";

const storage = new Map<string, unknown>();

(globalThis as typeof globalThis & { chrome: typeof chrome }).chrome = {
  storage: {
    local: {
      async get(key: string) {
        return { [key]: storage.get(key) };
      },
      async set(values: Record<string, unknown>) {
        for (const [key, value] of Object.entries(values)) {
          storage.set(key, value);
        }
      },
      async remove(key: string) {
        storage.delete(key);
      },
    },
  },
} as unknown as typeof chrome;

void (async () => {
  storage.clear();
  assert.equal(await loadBridgeConfig(), null);

  await saveBridgeConfig({
    bridgeUrl: "http://127.0.0.1:49152",
    token: "secret-token",
  });
  const loaded = await loadBridgeConfig();
  assert.deepEqual(loaded, {
    bridgeUrl: "http://127.0.0.1:49152",
    token: "secret-token",
  });
  assert.ok(storage.has(BRIDGE_CONFIG_STORAGE_KEY));

  await clearBridgeConfig();
  assert.equal(await loadBridgeConfig(), null);

  await saveBridgeConfig({
    bridgeUrl: "https://evil.example",
    token: "secret-token",
  });
  assert.equal(await loadBridgeConfig(), null);

  console.log("bridgeConfig tests passed");
})();
