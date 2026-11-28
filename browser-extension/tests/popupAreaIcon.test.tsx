import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { AreaSelectIcon, SelectAreaButton } from "../src/popup/AreaSelectIcon";

const iconMarkup = renderToStaticMarkup(<AreaSelectIcon />);
assert.ok(iconMarkup.includes("<svg"));
assert.ok(iconMarkup.includes('viewBox="0 0 16 16"'));
assert.ok(iconMarkup.includes('aria-hidden="true"'));

const enabledButton = renderToStaticMarkup(
  <SelectAreaButton disabled={false} onClick={() => undefined} />,
);
assert.ok(enabledButton.includes("popup__button--with-icon"));
assert.ok(enabledButton.includes("<svg"));
assert.ok(enabledButton.includes("Select area"));
assert.ok(!enabledButton.includes("disabled"));

const disabledButton = renderToStaticMarkup(
  <SelectAreaButton disabled onClick={() => undefined} />,
);
assert.ok(disabledButton.includes("disabled"));
assert.ok(disabledButton.includes("<svg"));
assert.ok(disabledButton.includes("Select area"));

console.log("popup area icon tests passed");
