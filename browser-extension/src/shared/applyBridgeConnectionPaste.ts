import {
  parseBridgeConnectionPaste,
  type ParsedBridgeConnection,
} from "./parseBridgeConnectionPaste";

export const CONNECTION_DETAILS_FILLED_NOTICE = "Connection details filled.";
export const CONNECTION_DETAILS_PARSE_ERROR = "Could not read connection details.";

export type ConnectionFieldValues = {
  bridgeUrl: string;
  token: string;
};

export function mergeParsedConnectionFields(
  current: ConnectionFieldValues,
  parsed: ParsedBridgeConnection,
): ConnectionFieldValues {
  return {
    bridgeUrl: parsed.bridgeUrl ?? current.bridgeUrl,
    token: parsed.token ?? current.token,
  };
}

export function tryApplyConnectionPaste(
  raw: string,
  current: ConnectionFieldValues,
):
  | { ok: true; values: ConnectionFieldValues; filledBoth: boolean }
  | { ok: false; error: string } {
  const parsed = parseBridgeConnectionPaste(raw);
  if (!parsed) {
    return { ok: false, error: CONNECTION_DETAILS_PARSE_ERROR };
  }
  const values = mergeParsedConnectionFields(current, parsed);
  return {
    ok: true,
    values,
    filledBoth: Boolean(values.bridgeUrl.trim() && values.token.trim()),
  };
}

export function tryApplyConnectionFieldInput(
  raw: string,
  current: ConnectionFieldValues,
):
  | { ok: true; values: ConnectionFieldValues; filledBoth: boolean }
  | { ok: false; values: ConnectionFieldValues } {
  const parsed = parseBridgeConnectionPaste(raw);
  if (!parsed?.bridgeUrl || !parsed.token) {
    return { ok: false, values: { ...current, bridgeUrl: raw } };
  }
  const values = mergeParsedConnectionFields(current, parsed);
  return {
    ok: true,
    values,
    filledBoth: true,
  };
}

export function tryApplyConnectionTokenFieldInput(
  raw: string,
  current: ConnectionFieldValues,
):
  | { ok: true; values: ConnectionFieldValues; filledBoth: boolean }
  | { ok: false; values: ConnectionFieldValues } {
  const parsed = parseBridgeConnectionPaste(raw);
  if (!parsed?.bridgeUrl || !parsed.token) {
    return { ok: false, values: { ...current, token: raw } };
  }
  const values = mergeParsedConnectionFields(current, parsed);
  return {
    ok: true,
    values,
    filledBoth: true,
  };
}
