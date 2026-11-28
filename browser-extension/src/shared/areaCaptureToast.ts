export function areaCaptureSuccessToast(openPopupOk?: boolean): string {
  return openPopupOk
    ? "Area captured."
    : "Area captured. Open Anchoris extension to preview.";
}
