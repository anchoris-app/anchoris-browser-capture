#!/usr/bin/env node
import { execSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const distDir = join(root, "dist");
const outputPath = join(root, "anchoris-browser-extension.zip");

if (!existsSync(join(distDir, "manifest.json"))) {
  console.error("browser-extension/dist is missing. Run pnpm extension:build first.");
  process.exit(1);
}

rmSync(outputPath, { force: true });
execSync("zip -r ../anchoris-browser-extension.zip .", { cwd: distDir, stdio: "inherit" });
console.log(`Created ${outputPath}`);
