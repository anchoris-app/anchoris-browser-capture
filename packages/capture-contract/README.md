# Anchoris capture contract

This package defines what the Anchoris browser extension can send to the Anchoris Mac workspace. The types describe the payload for page, selection, and area captures. The validation and adapter tests show what the receiver expects.

I want to know exactly what a tool receives when I give it a passage I’m reading. This part of Anchoris makes that question concrete. You can inspect the fields for selected text, rendered HTML, the original URL, and the destination project in the [payload types](src/types.ts). The [validation rules](src/validation.ts) and [tests](tests) show what is accepted.

[Try a local payload preview](../../README.md#try-it-from-source) · [Explore Anchoris](https://anchoris.app/product?utm_source=github&utm_medium=referral&utm_campaign=browser_capture&utm_content=contract_product) · [Why I built it](https://anchoris.app/about?utm_source=github&utm_medium=referral&utm_campaign=browser_capture&utm_content=contract_founder) · [Anchoris on GitHub](https://github.com/anchoris-app)

This component shares the repository’s [source license and commercial-use policy](../../README.md#license-and-everyday-use).
