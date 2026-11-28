<img src="browser-extension/public/brand/anchoris-mark-small.svg" alt="" width="64" align="right">

# Anchoris Browser Capture

Browser Capture is the official web clipper for **Anchoris**, a local-first workspace for Mac. Save a page, a passage, or a figure as local HTML alongside your notes and PDFs. When you return to the project, you can open the capture and follow it back to its source.

This repository contains the source-available Chromium extension, its capture data format, and the Rust code that turns a saved page into readable HTML. The desktop app is developed separately.

[Anchoris on GitHub](https://github.com/anchoris-app) · [Explore Anchoris](https://anchoris.app/product?utm_source=github&utm_medium=referral&utm_campaign=browser_capture&utm_content=readme_product) · [Get the Mac app](https://anchoris.app/download?utm_source=github&utm_medium=referral&utm_campaign=browser_capture&utm_content=readme_download) · [Install the Chrome extension](https://chromewebstore.google.com/detail/anchoris-browser-capture/hejmghiipjgjgaklnjhdibnbagonfgeo)

## Where Browser Capture fits in Anchoris

The founder’s starting point was a concern about privacy in the AI era. As more of our lives and work move onto platforms run by large companies, people should still have a space of their own that they can trust. Anchoris also addresses a practical problem with work spread across tools. A source might be in a browser tab and the project notes in a different app. It is easy to lose the connection between them.

Browser Capture brings one part of that work back together. The extension sends a passage and its source to the Anchoris workspace on your Mac. You can read the code to see what gets sent and open the resulting HTML alongside the project it belongs to.

The founder’s note also explains why people should have the chance to experience a product’s value before being asked to subscribe. [Read why Anchoris was built](https://anchoris.app/about?utm_source=github&utm_medium=referral&utm_campaign=browser_capture&utm_content=readme_founder).

## Try it on a real project

Say you're writing a brief about how long research files should stay accessible. Try saving a passage from [Ink & Switch's local-first essay](https://www.inkandswitch.com/essay/local-first/) to keep with your draft.

1. Open a workspace in Anchoris on your Mac. In the extension, click **Connect to Anchoris** and approve the request on your Mac.
2. In the essay, select a paragraph from **The Long Now**. Open the extension, choose your project, and click **Capture selection**.
3. Click **Open in Anchoris** to see the saved passage in your workspace. When you return to the brief, the passage and its source are there to check.

If you just want to inspect the extension, you can [try a local preview without the Mac app](#try-it-from-source).

## Help shape Anchoris

**What did you clip, and what did you need a week later?** If you write, research, or do client work, one example from a project can help shape what we build. You can take part with any tool you already use. [Share your example](https://github.com/anchoris-app/anchoris-browser-capture/issues/2).

- **Trying the extension?** Tell us where your [first capture](https://github.com/anchoris-app/anchoris-browser-capture/issues/1) got confusing, or [report a page that clipped incorrectly](https://github.com/anchoris-app/anchoris-browser-capture/issues/new?template=capture.yml).
- **Want to write code?** Help check that a clipped figure keeps its caption. [First contributor task](https://github.com/anchoris-app/anchoris-browser-capture/issues/3) · [Contribution terms and review process](CONTRIBUTING.md).
- **Want to help build Anchoris itself?** If you'd like to work on interaction design, local-first engineering, or how people pick up unfinished work, tell me what you'd like to explore. [Email the creator](mailto:sayhi@anchoris.app?subject=Building%20Anchoris).

## Try it from source

Install Node.js 24 and pnpm 10.33.0. From the repository root, run:

```sh
pnpm install --frozen-lockfile
pnpm build
```

In Chrome, go to `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and choose `browser-extension/dist`. Pin **Anchoris Browser Capture** to the toolbar.

Open [Example Domain](https://example.com/) in an ordinary tab. Click the extension and choose **Capture page**. With the desktop app disconnected, look for **Capture prepared**, then **Preview payload**. Inspect the title and source URL. Try selecting a sentence and capturing the selection. To try **Select area**, click it and then click a section on the page. Browser settings and extension store pages cannot be captured.

To save into a project, open a workspace in the [Anchoris Mac app](https://anchoris.app/download). Click **Connect to Anchoris** in the extension and approve the pairing on your Mac. Capture a page and open the saved item in Anchoris.

## Try the capture cleaner on a sample page

The [Rust cleaner](capture-cleaner) extracts the title, author, publication date, canonical URL, and readable HTML from a page. Its example runs on a local file and prints the result as JSON. Try it with a figure, its caption, and a table:

```sh
cd capture-cleaner
cargo run --locked --example inspect -- examples/research.html https://example.org/notes 2026-11-28
```

The output keeps the URL you supplied distinct from the canonical URL declared by the page. [Run the tests or contribute a small example](capture-cleaner/README.md).

## Turn a saved page into a Markdown note

Keep a readable copy with your project even if you use another editor. Try this from the repository root with stable Rust:

```sh
cd capture-cleaner
cargo run --locked --example markdown -- examples/research.html
```

Look for the figure caption and the water-test table in the output. Everything is read locally. [Anchoris HTML to Markdown — examples, source and focused tests](html-to-markdown/).

## What the extension can access

The manifest requests `activeTab`, `scripting`, `storage`, and access to the local bridge on `127.0.0.1`. Capture starts with a user action. Preview data stays in browser session storage. When paired, the extension can send a capture to the desktop app on the same Mac. Source links and image URLs can refer to the original website.

- [Manifest](browser-extension/manifest.json) and [capture code](browser-extension/src/content)
- [Preview and desktop delivery](browser-extension/src/transport)
- [Data types and validation](packages/capture-contract/src)

## Development

`pnpm check` runs type checks, builds the extension, and runs the contract, browser, and Rust cleaner tests (stable Rust required). `pnpm dev` starts a watch build. Reload the unpacked extension after rebuilding.

To report a page that clips incorrectly, [open a capture report](https://github.com/anchoris-app/anchoris-browser-capture/issues/new?template=capture.yml) with a public example and what you expected to see. [Contribution guide](CONTRIBUTING.md).

## License and everyday use

The extension, capture contract, and Rust cleaner in this repository are **source available** under the [PolyForm Noncommercial License 1.0.0](LICENSE.md). Its listed permitted purposes and organization exceptions apply. Third-party dependencies retain their own licenses.

**Using the official extension at work.** You can install the official Anchoris extension and use it for your own work under the [product terms](https://anchoris.app/terms). For example, a consultant can clip sources for a client report without requesting a source-code license.

**Using this code commercially.** To incorporate Anchoris code into a commercial product, a hosted service, or an internal business tool outside the public license's permitted purposes, obtain separate written permission first. Email **sayhi@anchoris.app**, describe the components you want to use, and say whether the result will be used internally or distributed. An inquiry alone does not grant permission.

The public repository covers the browser extension, its data contract, and the capture cleaner. The Anchoris desktop application is distributed separately.
