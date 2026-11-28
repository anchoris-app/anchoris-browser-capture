# Contributing

A useful first contribution is a reproducible capture problem. Open a public page, try one capture mode, and tell us what disappeared or changed. A tiny HTML page that demonstrates the same problem is especially helpful. Use synthetic text or a public URL you can share. Remove client information, credentials, and pairing details.

A good report can tell us why a detail mattered to the work, such as a caption that explains a chart. That helps Anchoris preserve the context someone will need when they return. [Why this matters to Anchoris](https://anchoris.app/about?utm_source=github&utm_medium=referral&utm_campaign=browser_capture&utm_content=contributing) · [Anchoris on GitHub](https://github.com/anchoris-app).

If you are converting a saved HTML file, [report a conversion problem](https://github.com/anchoris-app/anchoris-browser-capture/issues/new?template=html-to-markdown.yml) with a small example you can share publicly.

## Working on a fix

1. Open or pick an issue and describe the expected result. For a feature, check with the maintainer before building it.
2. Fork the repository, create a branch, and make a focused change. For a capture bug, add a small HTML fixture or regression assertion alongside the fix.
3. Run `pnpm install --frozen-lockfile` and `pnpm check` (Node.js 24, pnpm 10.33.0, and stable Rust). Open a pull request with the reproduction, the change, and the checks you ran.
4. The maintainer reviews the change and, after a release, posts the version on the original report.

## Rights for contributions

You keep copyright in your contribution. To let Anchoris maintain both the public noncommercial edition and its commercial licensing program, code contributions require the following grant. Include the acknowledgment below in your pull request when you intend to grant these rights. A bug report without contributed code or other proposed repository content does not require this grant.

> I have the right to submit this contribution. I grant Anchoris a non-exclusive, worldwide, perpetual, irrevocable, royalty-free copyright license to use, reproduce, modify, distribute, and sublicense my contribution under the public project license and under separate commercial terms.

If someone else owns rights in the proposed contribution, identify those parts and their terms before submitting. Please email sayhi@anchoris.app privately about security-sensitive findings or licensing questions.
