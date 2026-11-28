import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(process.cwd());
const manifest = JSON.parse(readFileSync(resolve(root, "manifest.json"), "utf8")) as {
  icons?: Record<string, string>;
  action?: { default_icon?: Record<string, string> };
};

assert.ok(manifest.icons, "manifest must define icons");
for (const size of ["16", "32", "48", "128"]) {
  const iconPath = manifest.icons?.[size];
  assert.ok(iconPath, `manifest icons.${size} must be set`);
  assert.ok(existsSync(resolve(root, "public", iconPath)), `missing ${iconPath}`);
  assert.match(iconPath, /^icons\/icon-\d+\.png$/);
}

assert.ok(manifest.action?.default_icon, "action.default_icon must be set");
assert.equal(manifest.action?.default_icon?.["48"], "icons/icon-48.png");

const appSource = readFileSync(resolve(root, "src/popup/App.tsx"), "utf8");
assert.match(appSource, /anchoris-mark-small\.svg/);
assert.doesNotMatch(appSource, /popup__brand-mark[^-]/);
assert.doesNotMatch(appSource, />\s*A\s*</);

const brandSvg = readFileSync(resolve(root, "public/brand/anchoris-mark-small.svg"), "utf8");
assert.match(brandSvg, /<svg/);

console.log("extensionIcons tests passed");
