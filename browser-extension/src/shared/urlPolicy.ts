import {
  UNSUPPORTED_URL_HOSTS,
  UNSUPPORTED_URL_PATH_PREFIXES,
  UNSUPPORTED_URL_PREFIXES,
} from "./constants";

export function isSupportedCaptureUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) {
    return false;
  }

  const lower = trimmed.toLowerCase();
  for (const prefix of UNSUPPORTED_URL_PREFIXES) {
    if (lower.startsWith(prefix)) {
      return false;
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return false;
  }

  const host = parsed.hostname.toLowerCase();
  for (const blockedHost of UNSUPPORTED_URL_HOSTS) {
    if (host === blockedHost || host.endsWith(`.${blockedHost}`)) {
      if (blockedHost === "chrome.google.com") {
        const path = parsed.pathname.toLowerCase();
        for (const prefix of UNSUPPORTED_URL_PATH_PREFIXES) {
          if (path.startsWith(prefix)) {
            return false;
          }
        }
      } else {
        return false;
      }
    }
  }

  return true;
}

export function hostnameFromUrl(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}
