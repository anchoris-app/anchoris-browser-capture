export const CAPTURE_PROJECT_STORAGE_KEY = "anchoris:captureProjectId";

export async function loadSelectedProjectId(): Promise<number | null> {
  const stored = await chrome.storage.local.get(CAPTURE_PROJECT_STORAGE_KEY);
  const value = stored[CAPTURE_PROJECT_STORAGE_KEY];
  if (typeof value === "number" && Number.isInteger(value) && value > 0) {
    return value;
  }
  return null;
}

export async function saveSelectedProjectId(projectId: number | null): Promise<void> {
  if (projectId == null || projectId <= 0) {
    await chrome.storage.local.remove(CAPTURE_PROJECT_STORAGE_KEY);
    return;
  }
  await chrome.storage.local.set({ [CAPTURE_PROJECT_STORAGE_KEY]: projectId });
}
