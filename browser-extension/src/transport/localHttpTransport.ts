import type { BrowserCapturePayloadV1 } from "@anchoris/capture-contract";
import { LOG_PREFIX } from "../shared/constants";
import type { BridgeConfig } from "./bridgeConfig";
import { loadBridgeConfig } from "./bridgeConfig";
import type { TransportResult, TransportStatus } from "./developmentPreview";

const BRIDGE_VERSION = "1";
const REQUEST_TIMEOUT_MS = 10_000;

export type LocalHttpErrorCode =
  | "NOT_CONNECTED"
  | "APP_NOT_RUNNING"
  | "UNAUTHORIZED"
  | "INVALID_PAYLOAD"
  | "PAYLOAD_TOO_LARGE"
  | "SAVE_FAILED"
  | "OPEN_FAILED"
  | "NETWORK_ERROR"
  | "TIMEOUT";

export type BridgeHealthResponse = {
  ok: boolean;
  app?: string;
  bridgeVersion?: number;
  workspaceReady?: boolean;
};

export type BridgeCaptureSuccessResponse = {
  ok: true;
  captureId?: string;
  path?: string;
  title?: string;
  opened?: boolean;
  projectAttachWarning?: string;
};

export type BridgeProjectItem = {
  id: number;
  name: string;
  updatedAt: number;
};

export type BridgeProjectsResponse = {
  ok: boolean;
  projects?: BridgeProjectItem[];
};

export type BridgeOpenSuccessResponse = {
  ok: true;
  path?: string;
  captureId?: string;
  opened?: boolean;
};

export type BridgeErrorResponse = {
  ok: false;
  error?: {
    code?: string;
    message?: string;
  };
};

function mapBridgeErrorCode(code: string | undefined): LocalHttpErrorCode {
  switch (code) {
    case "UNAUTHORIZED":
      return "UNAUTHORIZED";
    case "INVALID_PAYLOAD":
    case "UNSUPPORTED_SCHEMA":
      return "INVALID_PAYLOAD";
    case "PAYLOAD_TOO_LARGE":
      return "PAYLOAD_TOO_LARGE";
    case "WORKSPACE_NOT_READY":
      return "APP_NOT_RUNNING";
    case "INVALID_PATH":
      return "OPEN_FAILED";
    default:
      return "SAVE_FAILED";
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = REQUEST_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function authHeaders(config: BridgeConfig): Record<string, string> {
  return {
    Authorization: `Bearer ${config.token}`,
    "X-Anchoris-Bridge-Version": BRIDGE_VERSION,
  };
}

export async function testBridgeConnection(
  config: BridgeConfig,
): Promise<{ ok: true; workspaceReady: boolean } | { ok: false; code: LocalHttpErrorCode; message: string }> {
  try {
    const response = await fetchWithTimeout(`${config.bridgeUrl}/v1/health`, {
      method: "GET",
      headers: authHeaders(config),
    });
    if (!response.ok) {
      return {
        ok: false,
        code: response.status === 401 ? "UNAUTHORIZED" : "APP_NOT_RUNNING",
        message:
          response.status === 401
            ? "Connection expired. Reconnect Anchoris."
            : "Anchoris is not running. Open Anchoris and try again.",
      };
    }
    const body = (await response.json()) as BridgeHealthResponse;
    if (!body.ok) {
      return { ok: false, code: "APP_NOT_RUNNING", message: "Anchoris bridge is unavailable." };
    }
    return { ok: true, workspaceReady: Boolean(body.workspaceReady) };
  } catch (error) {
    const code: LocalHttpErrorCode =
      error instanceof DOMException && error.name === "AbortError" ? "TIMEOUT" : "NETWORK_ERROR";
    return {
      ok: false,
      code,
      message:
        code === "TIMEOUT"
          ? "Connection to Anchoris timed out."
          : "Anchoris is not running. Open Anchoris and try again.",
    };
  }
}

export async function fetchBridgeProjects(
  config: BridgeConfig,
): Promise<{ ok: true; projects: BridgeProjectItem[] } | { ok: false; message: string }> {
  try {
    const response = await fetchWithTimeout(`${config.bridgeUrl}/v1/projects`, {
      method: "GET",
      headers: authHeaders(config),
    });
    const body = (await response.json()) as BridgeProjectsResponse | BridgeErrorResponse;
    if (!response.ok || !("ok" in body) || !body.ok) {
      return { ok: false, message: "Projects unavailable" };
    }
    return { ok: true, projects: body.projects ?? [] };
  } catch {
    return { ok: false, message: "Projects unavailable" };
  }
}

export async function revokeBridgePairing(
  config: BridgeConfig,
): Promise<{ ok: true } | { ok: false }> {
  try {
    const response = await fetchWithTimeout(`${config.bridgeUrl}/v1/pairing/revoke`, {
      method: "POST",
      headers: {
        ...authHeaders(config),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ reason: "user_disconnect" }),
    });
    if (!response.ok) {
      return { ok: false };
    }
    const body = (await response.json()) as { ok?: boolean };
    return body.ok ? { ok: true } : { ok: false };
  } catch {
    return { ok: false };
  }
}

export async function openCaptureInAnchoris(
  config: BridgeConfig,
  input: { path: string; captureId?: string },
): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const response = await fetchWithTimeout(`${config.bridgeUrl}/v1/open`, {
      method: "POST",
      headers: {
        ...authHeaders(config),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        path: input.path,
        captureId: input.captureId,
      }),
    });
    const body = (await response.json()) as BridgeOpenSuccessResponse | BridgeErrorResponse;
    if (response.ok && "ok" in body && body.ok) {
      return { ok: true };
    }
    return {
      ok: false,
      message: "Saved, but Anchoris could not open the file. Open Anchoris and check Captures.",
    };
  } catch {
    return {
      ok: false,
      message: "Saved, but Anchoris could not open the file. Open Anchoris and check Captures.",
    };
  }
}

export class LocalHttpTransport {
  readonly kind = "local-http" as const;

  async getStatus(): Promise<TransportStatus> {
    const config = await loadBridgeConfig();
    if (!config) {
      return {
        connected: false,
        mode: "local-http",
        message: "Anchoris not connected",
      };
    }
    const health = await testBridgeConnection(config);
    if (!health.ok) {
      return {
        connected: false,
        mode: "local-http",
        message: health.message,
      };
    }
    return {
      connected: true,
      mode: "local-http",
      message: health.workspaceReady
        ? "Connected to Anchoris"
        : "Connected to Anchoris (workspace not ready)",
    };
  }

  async send(payload: BrowserCapturePayloadV1): Promise<TransportResult> {
    const config = await loadBridgeConfig();
    if (!config) {
      return {
        ok: false,
        code: "NOT_CONNECTED",
        message: "Anchoris not connected",
      };
    }

    try {
      const response = await fetchWithTimeout(`${config.bridgeUrl}/v1/capture`, {
        method: "POST",
        headers: {
          ...authHeaders(config),
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const body = (await response.json()) as BridgeCaptureSuccessResponse | BridgeErrorResponse;
      if (response.ok && "ok" in body && body.ok) {
        console.info(LOG_PREFIX, {
          stage: "bridge_capture_saved",
          mode: payload.mode,
          sourceUrl: payload.sourceUrl,
          captureId: body.captureId,
        });
        return {
          ok: true,
          captureId: body.captureId,
          path: body.path,
          title: body.title,
          opened: body.opened,
          projectAttachWarning: body.projectAttachWarning,
        };
      }

      const code = mapBridgeErrorCode("error" in body ? body.error?.code : undefined);
      const message =
        ("error" in body && body.error?.message) ||
        (code === "UNAUTHORIZED"
          ? "Connection expired. Reconnect Anchoris."
          : "Anchoris could not save this capture.");

      console.info(LOG_PREFIX, {
        stage: "bridge_capture_failed",
        mode: payload.mode,
        sourceUrl: payload.sourceUrl,
        errorCode: code,
      });

      return { ok: false, code, message };
    } catch (error) {
      const code: LocalHttpErrorCode =
        error instanceof DOMException && error.name === "AbortError" ? "TIMEOUT" : "NETWORK_ERROR";
      return {
        ok: false,
        code,
        message:
          code === "TIMEOUT"
            ? "Connection to Anchoris timed out."
            : "Anchoris is not running. Open Anchoris and try again.",
      };
    }
  }
}

export const localHttpTransport = new LocalHttpTransport();
