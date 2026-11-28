export type ParsedBridgeConnection = {
  bridgeUrl?: string;
  token?: string;
};

const LOOPBACK_URL_PATTERN = /^http:\/\/127\.0\.0\.1:\d+\/?$/i;
const TOKEN_PATTERN = /^[a-f0-9]{32,}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function stripClipboardText(input: string): string {
  return input.replace(/^\uFEFF/, "").trim();
}

export function looksLikeConnectionDetailsPaste(input: string): boolean {
  const trimmed = stripClipboardText(input);
  if (!trimmed) {
    return false;
  }
  if (trimmed.startsWith("{")) {
    return true;
  }
  if (trimmed.includes('"bridgeUrl"') || trimmed.includes('"token"')) {
    return true;
  }
  const singleLine = trimmed.split(/\r?\n/).map((line) => line.trim()).find(Boolean) ?? "";
  return LOOPBACK_URL_PATTERN.test(singleLine.replace(/\/$/, "")) || TOKEN_PATTERN.test(singleLine);
}

export function parseBridgeConnectionPaste(input: string): ParsedBridgeConnection | null {
  const trimmed = stripClipboardText(input);
  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith("{") || trimmed.includes('"bridgeUrl"') || trimmed.includes('"token"')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (!isRecord(parsed)) {
        return null;
      }
      const bridgeUrl = typeof parsed.bridgeUrl === "string" ? parsed.bridgeUrl.trim() : "";
      const token = typeof parsed.token === "string" ? parsed.token.trim() : "";
      if (!bridgeUrl && !token) {
        return null;
      }
      if (bridgeUrl && !LOOPBACK_URL_PATTERN.test(bridgeUrl.replace(/\/$/, ""))) {
        return null;
      }
      if (token && !TOKEN_PATTERN.test(token)) {
        return null;
      }
      return {
        bridgeUrl: bridgeUrl || undefined,
        token: token || undefined,
      };
    } catch {
      return null;
    }
  }

  const singleLine = trimmed.split(/\r?\n/).map((line) => line.trim()).find(Boolean) ?? "";
  if (LOOPBACK_URL_PATTERN.test(singleLine.replace(/\/$/, ""))) {
    return { bridgeUrl: singleLine.replace(/\/$/, "") };
  }
  if (TOKEN_PATTERN.test(singleLine)) {
    return { token: singleLine };
  }

  return null;
}
