export { BROWSER_CAPTURE_SCHEMA_VERSION } from "./version";
export type {
  BrowserCaptureAreaInfo,
  BrowserCaptureAreaRect,
  BrowserCaptureAssetKind,
  BrowserCaptureAssetV1,
  BrowserCaptureMode,
  BrowserCapturePayloadV1,
  CaptureValidationIssue,
  CaptureValidationIssueCode,
  CaptureValidationResult,
  ExistingCapturePayload,
} from "./types";
export {
  BROWSER_CAPTURE_LIMITS,
  validateBrowserCapturePayload,
} from "./validation";
export { browserPayloadToExistingCapturePayload } from "./adapter";
