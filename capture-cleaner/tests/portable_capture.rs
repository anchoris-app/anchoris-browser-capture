use anchoris_capture_cleaner::{clean_capture_body_html, extract_page_meta, CaptureError};

const PAGE: &str = include_str!("../examples/research.html");
const SOURCE: &str = "https://example.org/notes";

#[test]
fn keeps_the_evidence_and_its_source() {
    let meta = extract_page_meta(PAGE, "Untitled");
    assert_eq!(meta.title, "Keeping a field notebook");
    assert_eq!(meta.author.as_deref(), Some("Example Research Group"));
    assert_eq!(meta.published_at.as_deref(), Some("2026-05-12"));
    assert_eq!(
        meta.canonical_url.as_deref(),
        Some("https://example.org/research/notebook")
    );
    let body = clean_capture_body_html(PAGE, SOURCE, "2026-11-28").unwrap();
    for part in [
        SOURCE,
        "<figcaption>The recycled sheet is on the left.</figcaption>",
        "<caption>Water test</caption>",
        "<td>8 min</td>",
    ] {
        assert!(body.contains(part), "Missing {part}");
    }
    assert!(!body.contains("Menu"));
}

#[test]
fn preserves_literal_markup_as_text() {
    let body = clean_capture_body_html(
        "<main><p>Copy this example: &lt;button&gt;Save&lt;/button&gt; &amp; close.</p></main>",
        SOURCE,
        "2026-11-二八",
    )
    .unwrap();
    assert!(body.contains("&lt;button&gt;Save&lt;/button&gt; &amp; close."));
}

#[test]
fn requires_a_web_source() {
    assert_eq!(
        clean_capture_body_html(PAGE, "notes.pdf", "2026-11-28"),
        Err(CaptureError::InvalidSourceUrl)
    );
}
