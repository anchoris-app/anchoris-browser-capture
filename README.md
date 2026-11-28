# Anchoris Browser Capture

Capture a whole web page, selected text, or a page region from a Chromium browser. Preview the result in the extension, or save it with its source URL in a local Anchoris project on your Mac.

## Try it from source

Install Node.js 24 and pnpm 10.33.0. From the repository root, run:

```sh
pnpm install --frozen-lockfile
pnpm build
```

In Chrome, go to `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and choose `browser-extension/dist`. Pin **Anchoris Browser Capture** to the toolbar.

Open [Example Domain](https://example.com/) in an ordinary tab. Click the extension and choose **Capture page**. With the desktop app disconnected, look for **Capture prepared**, then **Preview payload**. Inspect the title and source URL. Try selecting a sentence and capturing the selection. To try **Select area**, click it and then click a section on the page. Browser settings and extension store pages cannot be captured.

To save into a project, open a workspace in the [Anchoris Mac app](https://anchoris.app/download). Click **Connect to Anchoris** in the extension and approve the pairing on your Mac. Capture a page and open the saved item in Anchoris.

## What the extension can access

The manifest requests `activeTab`, `scripting`, `storage`, and access to the local bridge on `127.0.0.1`. Capture starts with a user action. Preview data stays in browser session storage. When paired, the extension can send a capture to the desktop app on the same Mac. Source links and image URLs can refer to the original website.

- [Manifest](browser-extension/manifest.json) and [capture code](browser-extension/src/content)
- [Preview and desktop delivery](browser-extension/src/transport)
- [Data types and validation](packages/capture-contract/src)

## Development

`pnpm check` runs type checks, builds the extension, and runs the contract and browser tests. `pnpm dev` starts a watch build. Reload the unpacked extension after rebuilding.

To report a page that clips incorrectly, open an issue with a public example, the capture mode, and what you expected to see. [Contribution guide](CONTRIBUTING.md).

## License and everyday use

The extension and capture contract in this repository are **source available** under the [PolyForm Noncommercial License 1.0.0](LICENSE.md). Its listed permitted purposes and organization exceptions apply. Third-party dependencies retain their own licenses.

**Using the official extension at work.** You can install the official Anchoris extension and use it for your own work under the [product terms](https://anchoris.app/terms). For example, a consultant can clip sources for a client report without requesting a source-code license.

**Using this code commercially.** To incorporate Anchoris code into a commercial product, a hosted service, or an internal business tool outside the public license's permitted purposes, obtain separate written permission first. Email **sayhi@anchoris.app**, describe the components you want to use, and say whether the result will be used internally or distributed. An inquiry alone does not grant permission.

The public repository covers the browser extension and its data contract. The Anchoris desktop application is distributed separately.
