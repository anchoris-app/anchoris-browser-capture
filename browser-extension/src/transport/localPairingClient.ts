const PAIRING_BASE_URL = "http://127.0.0.1:17654";
const POLL_INTERVAL_MS = 1000;
const PAIRING_TIMEOUT_MS = 120_000;

export type LocalPairingErrorCode =
  | "APP_NOT_RUNNING"
  | "APP_NOT_FOUND"
  | "PAIRING_DECLINED"
  | "PAIRING_EXPIRED"
  | "PAIRING_TIMEOUT"
  | "PAIRING_PORT_UNAVAILABLE"
  | "WORKSPACE_NOT_READY"
  | "APP_NOT_READY"
  | "UNKNOWN";

export type LocalPairingError = {
  code: LocalPairingErrorCode;
  message: string;
};

export type DiscoverResult =
  | { ok: true }
  | { ok: false; error: LocalPairingError };

export type PairingRequestResult =
  | { ok: true; pairingId: string; expiresAt: string }
  | { ok: false; error: LocalPairingError };

export type PairingPollResult =
  | { ok: true; status: "pending" }
  | { ok: true; status: "approved"; bridgeUrl: string; token: string }
  | { ok: false; status: "denied" | "expired" | "error"; error: LocalPairingError };

type PairingStatusResponse = {
  ok?: boolean;
  status?: string;
  bridgeUrl?: string;
  token?: string;
  error?: { code?: string; message?: string };
};

let activeAbort: AbortController | null = null;

export function cancelActivePairing(): void {
  activeAbort?.abort();
  activeAbort = null;
}

async function pairingFetch(
  path: string,
  init?: RequestInit,
  signal?: AbortSignal,
): Promise<Response | null> {
  try {
    return await fetch(`${PAIRING_BASE_URL}${path}`, {
      ...init,
      signal,
    });
  } catch {
    return null;
  }
}

function mapDiscoverFailure(): LocalPairingError {
  return {
    code: "APP_NOT_FOUND",
    message: "Could not find Anchoris on this Mac.",
  };
}

function mapStatusError(body: PairingStatusResponse | null): LocalPairingError {
  const code = body?.error?.code;
  if (code === "WORKSPACE_NOT_READY") {
    return {
      code: "WORKSPACE_NOT_READY",
      message: "Anchoris is not ready. Open a workspace and try again.",
    };
  }
  if (code === "APP_NOT_READY") {
    return {
      code: "APP_NOT_RUNNING",
      message: "Anchoris is not running. Open Anchoris and try again.",
    };
  }
  return {
    code: "UNKNOWN",
    message: body?.error?.message ?? "Could not connect to Anchoris.",
  };
}

export async function discoverAnchoris(signal?: AbortSignal): Promise<DiscoverResult> {
  const response = await pairingFetch("/v1/discover", { method: "GET" }, signal);
  if (!response) {
    return { ok: false, error: mapDiscoverFailure() };
  }
  if (response.status === 0) {
    return { ok: false, error: mapDiscoverFailure() };
  }
  if (!response.ok) {
    if (response.status === 503) {
      const body = (await response.json().catch(() => null)) as PairingStatusResponse | null;
      return { ok: false, error: mapStatusError(body) };
    }
    return {
      ok: false,
      error: {
        code: "PAIRING_PORT_UNAVAILABLE",
        message: "Could not reach Anchoris pairing. Try manual connection.",
      },
    };
  }
  const body = (await response.json().catch(() => null)) as { ok?: boolean } | null;
  if (!body?.ok) {
    return { ok: false, error: mapDiscoverFailure() };
  }
  return { ok: true };
}

export async function requestPairing(
  extensionId: string,
  signal?: AbortSignal,
): Promise<PairingRequestResult> {
  const nonce = crypto.randomUUID();
  const response = await pairingFetch(
    "/v1/pairing/request",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client: "anchoris-browser-extension",
        extensionId,
        browser: detectBrowserName(),
        nonce,
      }),
    },
    signal,
  );
  if (!response) {
    return { ok: false, error: mapDiscoverFailure() };
  }
  if (response.status === 503) {
    const body = (await response.json().catch(() => null)) as PairingStatusResponse | null;
    return { ok: false, error: mapStatusError(body) };
  }
  if (!response.ok) {
    return {
      ok: false,
      error: {
        code: "PAIRING_PORT_UNAVAILABLE",
        message: "Could not reach Anchoris pairing. Try manual connection.",
      },
    };
  }
  const body = (await response.json().catch(() => null)) as {
    ok?: boolean;
    pairingId?: string;
    expiresAt?: string;
  } | null;
  if (!body?.ok || !body.pairingId) {
    return { ok: false, error: mapStatusError(body) };
  }
  return {
    ok: true,
    pairingId: body.pairingId,
    expiresAt: body.expiresAt ?? "",
  };
}

export async function pollPairingStatus(
  pairingId: string,
  signal?: AbortSignal,
): Promise<PairingPollResult> {
  const response = await pairingFetch(
    `/v1/pairing/status?pairingId=${encodeURIComponent(pairingId)}`,
    { method: "GET" },
    signal,
  );
  if (!response) {
    return {
      ok: false,
      status: "error",
      error: mapDiscoverFailure(),
    };
  }
  const body = (await response.json().catch(() => null)) as PairingStatusResponse | null;
  const status = body?.status ?? "error";
  if (status === "pending") {
    return { ok: true, status: "pending" };
  }
  if (status === "approved" && body?.bridgeUrl && body?.token) {
    return {
      ok: true,
      status: "approved",
      bridgeUrl: body.bridgeUrl,
      token: body.token,
    };
  }
  if (status === "denied") {
    return {
      ok: false,
      status: "denied",
      error: {
        code: "PAIRING_DECLINED",
        message: "Connection request declined.",
      },
    };
  }
  if (status === "expired") {
    return {
      ok: false,
      status: "expired",
      error: {
        code: "PAIRING_EXPIRED",
        message: "Connection request expired. Try again.",
      },
    };
  }
  return {
    ok: false,
    status: "error",
    error: mapStatusError(body),
  };
}

export async function runOneClickPairing(extensionId: string): Promise<
  | { ok: true; bridgeUrl: string; token: string }
  | { ok: false; error: LocalPairingError }
> {
  cancelActivePairing();
  const abort = new AbortController();
  activeAbort = abort;
  const started = Date.now();

  const discovered = await discoverAnchoris(abort.signal);
  if (!discovered.ok) {
    activeAbort = null;
    return discovered;
  }

  const requested = await requestPairing(extensionId, abort.signal);
  if (!requested.ok) {
    activeAbort = null;
    return requested;
  }

  while (Date.now() - started < PAIRING_TIMEOUT_MS) {
    if (abort.signal.aborted) {
      activeAbort = null;
      return {
        ok: false,
        error: {
          code: "PAIRING_TIMEOUT",
          message: "Pairing cancelled.",
        },
      };
    }
    const polled = await pollPairingStatus(requested.pairingId, abort.signal);
    if (polled.ok && polled.status === "approved") {
      activeAbort = null;
      return {
        ok: true,
        bridgeUrl: polled.bridgeUrl,
        token: polled.token,
      };
    }
    if (!polled.ok) {
      activeAbort = null;
      return { ok: false, error: polled.error };
    }
    await sleep(POLL_INTERVAL_MS, abort.signal);
  }

  activeAbort = null;
  return {
    ok: false,
    error: {
      code: "PAIRING_TIMEOUT",
      message: "Timed out waiting for Anchoris approval.",
    },
  };
}

export function cancelPairing(): void {
  cancelActivePairing();
}

function detectBrowserName(): string {
  const ua = navigator.userAgent;
  if (ua.includes("Edg/")) return "Edge";
  if (ua.includes("Chrome/")) return "Chrome";
  if (ua.includes("Firefox/")) return "Firefox";
  return "Browser";
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = window.setTimeout(() => resolve(), ms);
    signal?.addEventListener(
      "abort",
      () => {
        window.clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  }).catch(() => undefined);
}
