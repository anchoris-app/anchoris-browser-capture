# Anchoris HTML to Markdown

Turn an HTML file on your computer into a Markdown note you can open in another editor. You can use this part of Anchoris with any saved HTML file, without the browser extension or the Mac app.

## Try a local file

From the root of this repository with stable Rust installed, run:

```sh
cargo run --locked --manifest-path capture-cleaner/Cargo.toml --example markdown -- capture-cleaner/examples/research.html
```

The sample compares two types of paper. Look for the heading, the sentence under the figure, and the water-test table. To convert another file, replace the final argument with its path. Output goes to the terminal. To save it, redirect into a new Markdown file beside the HTML to keep relative links working.

The converter reads the HTML locally. It keeps common headings, paragraphs, links, lists, quotes and tables. A relative image reference is kept when its file exists under the HTML file’s directory. Linked resources are never fetched by the converter. Your Markdown editor may follow links when you use it.

## Why it belongs to Anchoris

You should be able to take your research with you, including the details that explain a source. This is the conversion code adapted from the Anchoris Mac workspace. [Read the founder’s letter](https://anchoris.app/about?utm_source=github&utm_medium=referral&utm_campaign=html_to_markdown#why-i-built-anchoris) · [Explore Anchoris](https://anchoris.app/product?utm_source=github&utm_medium=referral&utm_campaign=html_to_markdown) · [Community](https://github.com/anchoris-app)

## Help improve a conversion

A useful first contribution is a few lines of invented HTML and the Markdown you want to get back. For instance, does a table with a blank cell still put the next value under the right heading? [Read the implementation and tests](../capture-cleaner/src/markdown.rs) and run the conversion tests:

```sh
cargo test --locked --manifest-path capture-cleaner/Cargo.toml markdown::tests
```

Source available under [PolyForm Noncommercial 1.0.0](../LICENSE.md). To reuse the code commercially outside the license’s permitted purposes, obtain separate written permission from [Anchoris](mailto:sayhi@anchoris.app). [Contribution terms](../CONTRIBUTING.md).
