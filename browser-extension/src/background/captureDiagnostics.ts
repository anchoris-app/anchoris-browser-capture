import { LOG_PREFIX } from "../shared/constants";

export type CaptureDiagnostic = {
  stage: string;
  mode?: string;
  hasHandler?: boolean;
  resultType?: string;
  ok?: boolean;
  errorCode?: string;
  errorMessage?: string;
  validationErrors?: string[];
  titleLength?: number;
  htmlLength?: number;
  textLength?: number;
  renderedHtmlLength?: number;
  areaHtmlLength?: number;
  areaTextLength?: number;
  assetCount?: number;
  sourceUrl?: string;
  tagName?: string;
  selector?: string;
  injectionCount?: number;
  hasInjectionResult?: boolean;
};

export function logCaptureDiagnostic(detail: CaptureDiagnostic): void {
  console.info(LOG_PREFIX, detail);
}

export function summarizePayloadForLog(payload: {
  sourceUrl?: string;
  title?: string;
  renderedHtml?: string;
  assets?: unknown[];
}): Pick<CaptureDiagnostic, "sourceUrl" | "titleLength" | "htmlLength" | "textLength" | "assetCount"> {
  const renderedHtml = payload.renderedHtml ?? "";
  return {
    sourceUrl: payload.sourceUrl,
    titleLength: payload.title?.length ?? 0,
    htmlLength: renderedHtml.length,
    textLength: renderedHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().length,
    assetCount: Array.isArray(payload.assets) ? payload.assets.length : 0,
  };
}
