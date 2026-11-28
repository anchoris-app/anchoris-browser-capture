export const LOG_PREFIX = "[Anchoris Capture]";

export const UNSUPPORTED_URL_PREFIXES = [
  "chrome://",
  "chrome-extension://",
  "edge://",
  "about:",
  "devtools://",
  "view-source:",
  "chrome-search://",
  "chrome-untrusted://",
] as const;

export const UNSUPPORTED_URL_HOSTS = [
  "chrome.google.com",
] as const;

export const UNSUPPORTED_URL_PATH_PREFIXES = [
  "/webstore",
] as const;

/** Payload JSON larger than this cannot be copied from the popup. */
export const POPUP_COPY_PAYLOAD_MAX_BYTES = 512 * 1024;
