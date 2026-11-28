import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const capturePageBundle = readFileSync(
  resolve(process.cwd(), "dist/capturePage.js"),
  "utf8",
);

assert.ok(capturePageBundle.length > 0, "capturePage.js must exist in dist");
assert.ok(
  !/^\s*import\s/m.test(capturePageBundle),
  "capturePage.js must not use ES module imports",
);
assert.ok(
  !capturePageBundle.includes('from"./chunks/'),
  "capturePage.js must not depend on external chunks",
);
assert.ok(
  !capturePageBundle.includes("this.AnchorisCapturePageBundle"),
  "capturePage.js must not bootstrap via this.AnchorisCapturePageBundle",
);
assert.ok(
  capturePageBundle.includes("globalThis.__ANCHORIS_CAPTURE__"),
  "capturePage.js must register globalThis.__ANCHORIS_CAPTURE__",
);

const areaPickerBundle = readFileSync(
  resolve(process.cwd(), "dist/areaPicker.js"),
  "utf8",
);
assert.ok(areaPickerBundle.length > 0, "areaPicker.js must exist in dist");
assert.ok(
  !/^\s*import\s/m.test(areaPickerBundle),
  "areaPicker.js must not use ES module imports",
);
assert.ok(
  areaPickerBundle.includes("globalThis.__ANCHORIS_START_AREA_PICKER__"),
  "areaPicker.js must register area picker bootstrap",
);

console.log("buildOutput tests passed");
