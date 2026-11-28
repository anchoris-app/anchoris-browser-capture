import { BROWSER_CAPTURE_SCHEMA_VERSION } from "./version";
import type {
  BrowserCapturePayloadV1,
  CaptureValidationIssue,
  CaptureValidationResult,
} from "./types";

export const BROWSER_CAPTURE_LIMITS = {
  maxRenderedHtmlBytes: 5 * 1024 * 1024,
  maxSelectedHtmlBytes: 2 * 1024 * 1024,
  maxAreaHtmlBytes: 2 * 1024 * 1024,
  maxAreaTextBytes: 512 * 1024,
  maxAreaSelectorChars: 2_000,
  maxProjectIdDigits: 128,
  maxAssets: 500,
  maxTitleChars: 1_000,
  maxUrlChars: 8_192,
} as const;

const HTTP_URL_PATTERN = /^https?:\/\/.+/i;

function byteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isIsoDateString(value: string): boolean {
  const parsed = Date.parse(value);
  return Number.isFinite(parsed);
}

function isValidHttpUrl(value: string): boolean {
  if (value.length === 0 || value.length > BROWSER_CAPTURE_LIMITS.maxUrlChars) {
    return false;
  }
  if (!HTTP_URL_PATTERN.test(value)) {
    return false;
  }
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function hasControlCharacters(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 32 || code === 127) {
      return true;
    }
  }
  return false;
}

function validateDestinationProjectId(
  issues: CaptureValidationIssue[],
  destination: unknown,
): void {
  if (destination === undefined) {
    return;
  }
  if (!isRecord(destination)) {
    pushIssue(issues, {
      code: "INVALID_DESTINATION",
      field: "destination",
      message: "destination must be an object when provided.",
    });
    return;
  }

  const projectId = destination.projectId;
  if (projectId === undefined) {
    return;
  }

  if (typeof projectId === "number") {
    if (!Number.isInteger(projectId) || projectId <= 0) {
      pushIssue(issues, {
        code: "INVALID_PROJECT_ID",
        field: "destination.projectId",
        message: "destination.projectId must be a positive integer when provided.",
      });
    }
    return;
  }

  if (typeof projectId !== "string") {
    pushIssue(issues, {
      code: "INVALID_PROJECT_ID",
      field: "destination.projectId",
      message: "destination.projectId must be a positive integer when provided.",
    });
    return;
  }

  const trimmed = projectId.trim();
  if (!trimmed) {
    pushIssue(issues, {
      code: "INVALID_PROJECT_ID",
      field: "destination.projectId",
      message: "destination.projectId must not be empty when provided.",
    });
    return;
  }
  if (trimmed.length > BROWSER_CAPTURE_LIMITS.maxProjectIdDigits) {
    pushIssue(issues, {
      code: "INVALID_PROJECT_ID",
      field: "destination.projectId",
      message: `destination.projectId exceeds ${BROWSER_CAPTURE_LIMITS.maxProjectIdDigits} characters.`,
    });
    return;
  }
  if (hasControlCharacters(trimmed)) {
    pushIssue(issues, {
      code: "INVALID_PROJECT_ID",
      field: "destination.projectId",
      message: "destination.projectId must not contain control characters.",
    });
    return;
  }
  if (!/^\d+$/.test(trimmed)) {
    pushIssue(issues, {
      code: "INVALID_PROJECT_ID",
      field: "destination.projectId",
      message: "destination.projectId must contain only digits when provided as a string.",
    });
  }
}

function pushIssue(
  issues: CaptureValidationIssue[],
  issue: CaptureValidationIssue,
): void {
  issues.push(issue);
}

export function validateBrowserCapturePayload(
  input: unknown,
): CaptureValidationResult {
  const issues: CaptureValidationIssue[] = [];

  if (!isRecord(input)) {
    return {
      ok: false,
      issues: [{ code: "NOT_OBJECT", message: "Payload must be an object." }],
    };
  }

  if (input.schemaVersion !== BROWSER_CAPTURE_SCHEMA_VERSION) {
    pushIssue(issues, {
      code: "INVALID_SCHEMA_VERSION",
      field: "schemaVersion",
      message: `Expected schemaVersion ${BROWSER_CAPTURE_SCHEMA_VERSION}.`,
    });
  }

  if (input.source !== "browser-extension") {
    pushIssue(issues, {
      code: "INVALID_SOURCE",
      field: "source",
      message: 'Expected source "browser-extension".',
    });
  }

  const mode = input.mode;
  if (mode !== "page" && mode !== "selection" && mode !== "area") {
    pushIssue(issues, {
      code: "INVALID_MODE",
      field: "mode",
      message: 'Mode must be "page", "selection", or "area".',
    });
  }

  const sourceUrl = typeof input.sourceUrl === "string" ? input.sourceUrl.trim() : "";
  if (!isValidHttpUrl(sourceUrl)) {
    pushIssue(issues, {
      code: "INVALID_URL",
      field: "sourceUrl",
      message: "sourceUrl must be a valid http(s) URL.",
    });
  }

  if (input.canonicalUrl !== undefined) {
    const canonicalUrl =
      typeof input.canonicalUrl === "string" ? input.canonicalUrl.trim() : "";
    if (canonicalUrl && !isValidHttpUrl(canonicalUrl)) {
      pushIssue(issues, {
        code: "INVALID_URL",
        field: "canonicalUrl",
        message: "canonicalUrl must be a valid http(s) URL when provided.",
      });
    }
  }

  const title = typeof input.title === "string" ? input.title.trim() : "";
  if (!title) {
    pushIssue(issues, {
      code: "EMPTY_TITLE",
      field: "title",
      message: "title must not be empty.",
    });
  } else if (title.length > BROWSER_CAPTURE_LIMITS.maxTitleChars) {
    pushIssue(issues, {
      code: "TITLE_TOO_LONG",
      field: "title",
      message: `title exceeds ${BROWSER_CAPTURE_LIMITS.maxTitleChars} characters.`,
    });
  }

  const renderedHtml = typeof input.renderedHtml === "string" ? input.renderedHtml : "";
  if (!renderedHtml.trim()) {
    pushIssue(issues, {
      code: "EMPTY_HTML",
      field: "renderedHtml",
      message: "renderedHtml must not be empty.",
    });
  } else if (byteLength(renderedHtml) > BROWSER_CAPTURE_LIMITS.maxRenderedHtmlBytes) {
    pushIssue(issues, {
      code: "HTML_TOO_LARGE",
      field: "renderedHtml",
      message: `renderedHtml exceeds ${BROWSER_CAPTURE_LIMITS.maxRenderedHtmlBytes} bytes.`,
    });
  }

  if (input.selectedHtml !== undefined) {
    const selectedHtml =
      typeof input.selectedHtml === "string" ? input.selectedHtml : "";
    if (byteLength(selectedHtml) > BROWSER_CAPTURE_LIMITS.maxSelectedHtmlBytes) {
      pushIssue(issues, {
        code: "SELECTED_HTML_TOO_LARGE",
        field: "selectedHtml",
        message: `selectedHtml exceeds ${BROWSER_CAPTURE_LIMITS.maxSelectedHtmlBytes} bytes.`,
      });
    }
  }

  if (mode === "selection") {
    const selectedText =
      typeof input.selectedText === "string" ? input.selectedText.trim() : "";
    const selectedHtml =
      typeof input.selectedHtml === "string" ? input.selectedHtml.trim() : "";
    if (!selectedText && !selectedHtml) {
      pushIssue(issues, {
        code: "SELECTION_EMPTY",
        field: "selectedText",
        message: "Selection mode requires selectedText or selectedHtml.",
      });
    }
  }

  if (mode === "area") {
    const area = input.area;
    if (!isRecord(area)) {
      pushIssue(issues, {
        code: "AREA_MISSING",
        field: "area",
        message: "Area mode requires an area object.",
      });
    } else {
      const areaHtml = typeof area.html === "string" ? area.html : "";
      if (!areaHtml.trim()) {
        pushIssue(issues, {
          code: "AREA_HTML_EMPTY",
          field: "area.html",
          message: "area.html must not be empty for area mode.",
        });
      } else if (byteLength(areaHtml) > BROWSER_CAPTURE_LIMITS.maxAreaHtmlBytes) {
        pushIssue(issues, {
          code: "AREA_HTML_TOO_LARGE",
          field: "area.html",
          message: `area.html exceeds ${BROWSER_CAPTURE_LIMITS.maxAreaHtmlBytes} bytes.`,
        });
      }

      if (area.text !== undefined) {
        const areaText = typeof area.text === "string" ? area.text : "";
        if (byteLength(areaText) > BROWSER_CAPTURE_LIMITS.maxAreaTextBytes) {
          pushIssue(issues, {
            code: "AREA_TEXT_TOO_LARGE",
            field: "area.text",
            message: `area.text exceeds ${BROWSER_CAPTURE_LIMITS.maxAreaTextBytes} bytes.`,
          });
        }
      }

      if (area.selector !== undefined) {
        const selector = typeof area.selector === "string" ? area.selector : "";
        if (selector.length > BROWSER_CAPTURE_LIMITS.maxAreaSelectorChars) {
          pushIssue(issues, {
            code: "AREA_SELECTOR_TOO_LONG",
            field: "area.selector",
            message: `area.selector exceeds ${BROWSER_CAPTURE_LIMITS.maxAreaSelectorChars} characters.`,
          });
        }
      }

      if (area.rect !== undefined) {
        if (!isRecord(area.rect)) {
          pushIssue(issues, {
            code: "AREA_RECT_INVALID",
            field: "area.rect",
            message: "area.rect must be an object when provided.",
          });
        } else {
          for (const key of ["x", "y", "width", "height"] as const) {
            const value = area.rect[key];
            if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
              pushIssue(issues, {
                code: "AREA_RECT_INVALID",
                field: `area.rect.${key}`,
                message: `area.rect.${key} must be a non-negative finite number.`,
              });
            }
          }
        }
      }
    }
  }

  const capturedAt =
    typeof input.capturedAt === "string" ? input.capturedAt.trim() : "";
  if (!capturedAt || !isIsoDateString(capturedAt)) {
    pushIssue(issues, {
      code: "INVALID_CAPTURED_AT",
      field: "capturedAt",
      message: "capturedAt must be a valid ISO date string.",
    });
  }

  if (input.assets !== undefined) {
    if (!Array.isArray(input.assets)) {
      pushIssue(issues, {
        code: "TOO_MANY_ASSETS",
        field: "assets",
        message: "assets must be an array when provided.",
      });
    } else if (input.assets.length > BROWSER_CAPTURE_LIMITS.maxAssets) {
      pushIssue(issues, {
        code: "TOO_MANY_ASSETS",
        field: "assets",
        message: `assets exceeds ${BROWSER_CAPTURE_LIMITS.maxAssets} items.`,
      });
    }
  }

  validateDestinationProjectId(issues, input.destination);

  if (issues.length > 0) {
    return { ok: false, issues };
  }

  return {
    ok: true,
    payload: input as unknown as BrowserCapturePayloadV1,
  };
}
