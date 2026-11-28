export const ANCHORIS_WEBSITE_URL = "https://anchoris.app";

export type ConnectionStatusPill = "connected" | "preview" | "not-connected";

export function shouldShowFullConnectionCard(connected: boolean, manageOpen: boolean): boolean {
  return !connected || manageOpen;
}

export function shouldCollapseConnectionForm(connected: boolean, manageOpen: boolean): boolean {
  return connected && !manageOpen;
}

export function shouldShowConnectionForm(connected: boolean, manageOpen: boolean): boolean {
  return !connected || manageOpen;
}

export function connectionStatusPill(
  connected: boolean,
  hasSavedConfig: boolean,
): ConnectionStatusPill {
  if (connected) return "connected";
  if (hasSavedConfig) return "not-connected";
  return "preview";
}

export function connectionStatusPillLabel(pill: ConnectionStatusPill): string {
  switch (pill) {
    case "connected":
      return "Connected";
    case "not-connected":
      return "Not connected";
    default:
      return "Preview mode";
  }
}

export function openAnchorisWebsite(
  createTab: (details: { url: string; active?: boolean }) => void,
): void {
  createTab({ url: ANCHORIS_WEBSITE_URL, active: true });
}

export function shouldShowDevelopmentPreview(
  savedToApp: boolean,
  devPanelOpen: boolean,
): "hidden" | "toggle" | "open" {
  if (!savedToApp) return "open";
  return devPanelOpen ? "open" : "toggle";
}
