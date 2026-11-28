import { copyFileSync, mkdirSync, readFileSync, renameSync } from "node:fs";
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { build, defineConfig, type Plugin } from "vite";

const root = resolve(__dirname);
const dist = resolve(root, "dist");
const captureContractEntry = resolve(root, "../packages/capture-contract/src/index.ts");

function copyManifestPlugin(): Plugin {
  return {
    name: "copy-manifest",
    closeBundle() {
      mkdirSync(dist, { recursive: true });
      copyFileSync(resolve(root, "manifest.json"), resolve(dist, "manifest.json"));
    },
  };
}

function buildContentIifePlugin(
  name: string,
  entry: string,
  outputFileName: string,
  bundleGlobalName: string,
): Plugin {
  return {
    name: `build-${name}-iife`,
    apply: "build",
    async closeBundle() {
      await build({
        configFile: false,
        root,
        build: {
          outDir: "dist",
          emptyOutDir: false,
          lib: {
            entry: resolve(root, entry),
            formats: ["iife"],
            name: bundleGlobalName,
            fileName: () => outputFileName.replace(/\.js$/, ""),
          },
          rollupOptions: {
            output: {
              inlineDynamicImports: true,
              extend: false,
            },
          },
        },
        resolve: {
          alias: {
            "@anchoris/capture-contract": captureContractEntry,
          },
        },
      });

      const builtPath = resolve(dist, outputFileName.replace(/\.js$/, ""));
      const outputPath = resolve(dist, outputFileName);
      renameSync(builtPath, outputPath);

      const output = readFileSync(outputPath, "utf8");
      if (/^\s*import\s/m.test(output) || output.includes('from"./chunks/')) {
        throw new Error(`${outputFileName} must be a standalone IIFE without ES module imports.`);
      }
      if (output.includes("this.") && output.includes("Bundle=this.")) {
        throw new Error(`${outputFileName} must not rely on this.* bundle bootstrap.`);
      }
    },
  };
}

export default defineConfig({
  root,
  base: "./",
  publicDir: resolve(root, "public"),
  plugins: [
    react(),
    copyManifestPlugin(),
    buildContentIifePlugin("capture-page", "src/content/capturePage.ts", "capturePage.js", "AnchorisCapturePageBundle"),
    buildContentIifePlugin("area-picker", "src/content/areaPicker.ts", "areaPicker.js", "AnchorisAreaPickerBundle"),
  ],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        popup: resolve(root, "popup.html"),
        background: resolve(root, "src/background/index.ts"),
      },
      output: {
        entryFileNames: "[name].js",
        chunkFileNames: "chunks/[name]-[hash].js",
        assetFileNames: "assets/[name][extname]",
      },
    },
  },
});
