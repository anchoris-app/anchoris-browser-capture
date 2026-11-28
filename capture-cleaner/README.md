# Anchoris Capture Cleaner

This Rust crate contains the HTML cleaning and page metadata extraction used as the starting point for Anchoris desktop captures. Pass in page HTML, an HTTP(S) source URL, and a capture date. The cleaner does its work in memory. The example reads one local file and writes JSON to standard output.

## Why this is part of Anchoris

Anchoris helps people return to scattered material and understand it in context. A chart can illustrate the problem. Its numbers may survive a capture even when the caption identifying who was counted disappears. The cleaner keeps the caption with the figure and the source URL with the page. The sample below lets you check both.

[See how web capture works in Anchoris](https://anchoris.app/product?utm_source=github&utm_medium=referral&utm_campaign=capture_cleaner&utm_content=product) · [Why I built Anchoris](https://anchoris.app/about?utm_source=github&utm_medium=referral&utm_campaign=capture_cleaner&utm_content=founder) · [Anchoris on GitHub](https://github.com/anchoris-app)

## Run a capture

From this directory, with stable Rust installed:

```sh
cargo run --locked --example inspect -- examples/research.html https://example.org/notes 2026-11-28
cargo test --locked
```

Look for the original source URL, the canonical URL declared by the sample, the figure caption, and the table under `bodyHtml`. A page can omit the author, date or canonical URL. Missing values appear as `null`. Relative image and link references stay relative. The cleaner does not download linked resources, bundle images, execute page scripts or render a live website.

## Use the library

- `extract_page_meta(html, fallback_title)` reads the page title, author, declared publication date, and canonical URL.
- `clean_capture_body_html(html, source_url, captured_at)` returns the attributed HTML fragment or a `CaptureError`.
- `clean_capture_body_html_with_diagnostics` also returns heading, text and removal counts.

The cleaner works on a saved HTML snapshot. Render external content in a suitably isolated viewer. The extension, desktop storage and desktop rendering have separate responsibilities.

## Contribute a case

Add a minimal HTML file in `tests/fixtures/` with a focused assertion. A useful report contains the smallest snippet you can share and one sentence describing what the reader needs to see. See the [contribution terms](../CONTRIBUTING.md) and [license](../LICENSE.md).
