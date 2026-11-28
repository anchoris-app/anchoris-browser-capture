pub mod markdown;

use ego_tree::NodeRef;
use scraper::{ElementRef, Html, Node, Selector};

use std::fmt;
use url::Url;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CaptureError {
    InvalidSourceUrl,
    MissingBody,
    InsufficientReadableContent,
}

impl fmt::Display for CaptureError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(match self {
            Self::InvalidSourceUrl => "Provide an HTTP or HTTPS source URL.",
            Self::MissingBody => "Could not find the page body.",
            Self::InsufficientReadableContent => "The page has no readable content.",
        })
    }
}

impl std::error::Error for CaptureError {}

const REMOVED_TAGS: &[&str] = &[
    "script", "style", "noscript", "template", "iframe", "svg", "canvas", "form", "input",
    "button", "object", "embed", "applet", "base", "nav", "header", "footer", "aside", "dialog",
    "menu", "select", "textarea", "label", "option",
];

const BLOCK_TAGS: &[&str] = &[
    "article",
    "section",
    "div",
    "p",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "ul",
    "ol",
    "li",
    "dl",
    "dt",
    "dd",
    "figure",
    "figcaption",
    "details",
    "summary",
    "blockquote",
    "pre",
    "table",
    "caption",
    "tfoot",
    "thead",
    "tbody",
    "tr",
    "th",
    "td",
    "hr",
    "main",
    "address",
];

const KNOWN_INLINE_TAGS: &[&str] = &[
    "a", "span", "strong", "em", "b", "i", "u", "code", "mark", "small", "sub", "sup", "br", "img",
    "time", "abbr", "cite", "q", "del", "ins", "kbd", "samp", "var", "data",
];

#[derive(Debug, Clone)]
pub struct ExtractedPageMeta {
    pub title: String,
    pub author: Option<String>,
    pub published_at: Option<String>,
    pub canonical_url: Option<String>,
}

#[derive(Debug, Clone, Default)]
pub struct CleanDiagnostics {
    pub raw_heading_count: usize,
    pub cleaned_heading_count: usize,
    pub removed_element_count: usize,
    pub visible_text_chars: usize,
}

#[derive(Debug, Clone, Copy, Default)]
struct SerializeContext {
    preserve_whitespace: bool,
}

pub fn extract_page_meta(html: &str, fallback_title: &str) -> ExtractedPageMeta {
    let document = Html::parse_document(html);
    let title = extract_title(&document).unwrap_or_else(|| fallback_title.to_string());
    let author = extract_meta_content(&document, &["author", "article:author", "dc.creator"]);
    let published_at = extract_meta_content(
        &document,
        &[
            "article:published_time",
            "published_time",
            "date",
            "dc.date",
        ],
    );
    let canonical_url = extract_canonical(&document);
    ExtractedPageMeta {
        title,
        author,
        published_at,
        canonical_url,
    }
}

pub fn clean_capture_body_html(
    html: &str,
    source_url: &str,
    captured_at_iso: &str,
) -> Result<String, CaptureError> {
    clean_capture_body_html_with_diagnostics(html, source_url, captured_at_iso)
        .map(|(body, _)| body)
}

pub fn clean_capture_body_html_with_diagnostics(
    html: &str,
    source_url: &str,
    captured_at_iso: &str,
) -> Result<(String, CleanDiagnostics), CaptureError> {
    let document = Html::parse_document(html);
    let domain = Url::parse(source_url)
        .ok()
        .filter(|url| matches!(url.scheme(), "http" | "https"))
        .and_then(|url| url.host_str().map(str::to_owned))
        .ok_or(CaptureError::InvalidSourceUrl)?;
    let mut diagnostics = CleanDiagnostics {
        raw_heading_count: count_headings_in_document(&document),
        ..Default::default()
    };
    let main_html = extract_main_html(&document).ok_or_else(|| CaptureError::MissingBody)?;
    let sanitized = sanitize_fragment_html(&main_html, &mut diagnostics);
    if !substantial_content(&sanitized) {
        return Err(CaptureError::InsufficientReadableContent);
    }
    diagnostics.cleaned_heading_count = count_headings_in_fragment(&sanitized);
    diagnostics.visible_text_chars = visible_text_from_fragment(&sanitized).chars().count();
    let date_label = format_capture_date_label(captured_at_iso);
    let attribution = format!(
        r#"<p class="anchoris-capture-attribution">Captured from <a href="{}" class="pwo-external-link" rel="noopener noreferrer">{domain}</a> · {date_label}</p>"#,
        html_escape_attr(source_url),
        domain = html_escape_text(&domain),
        date_label = html_escape_text(&date_label),
    );
    Ok((format!("{attribution}\n{sanitized}"), diagnostics))
}

fn extract_title(document: &Html) -> Option<String> {
    if let Ok(sel) = Selector::parse("title") {
        if let Some(el) = document.select(&sel).next() {
            let t = el.text().collect::<String>().trim().to_string();
            if !t.is_empty() {
                return Some(t);
            }
        }
    }
    if let Ok(sel) = Selector::parse("h1") {
        if let Some(el) = document.select(&sel).next() {
            let t = el.text().collect::<String>().trim().to_string();
            if !t.is_empty() {
                return Some(t);
            }
        }
    }
    None
}

fn extract_meta_content(document: &Html, names: &[&str]) -> Option<String> {
    let sel = Selector::parse("meta").ok()?;
    for el in document.select(&sel) {
        let name = el
            .value()
            .attr("name")
            .or_else(|| el.value().attr("property"))
            .map(|s| s.to_ascii_lowercase());
        if let Some(n) = name {
            if names.iter().any(|want| *want == n) {
                if let Some(content) = el
                    .value()
                    .attr("content")
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                {
                    return Some(content.to_string());
                }
            }
        }
    }
    None
}

fn extract_canonical(document: &Html) -> Option<String> {
    let sel = Selector::parse("link[rel=canonical]").ok()?;
    for el in document.select(&sel) {
        if let Some(href) = el
            .value()
            .attr("href")
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            if href.starts_with("http://") || href.starts_with("https://") {
                return Some(href.to_string());
            }
        }
    }
    None
}

fn extract_main_html(document: &Html) -> Option<String> {
    for selector in ["main", "[role=\"main\"]"] {
        if let Ok(sel) = Selector::parse(selector) {
            if let Some(el) = document.select(&sel).next() {
                let raw = el.inner_html();
                if !raw.trim().is_empty() {
                    return Some(raw);
                }
            }
        }
    }

    if let Ok(sel) = Selector::parse("article") {
        let articles: Vec<ElementRef<'_>> = document.select(&sel).collect();
        let top: Vec<ElementRef<'_>> = articles
            .iter()
            .copied()
            .filter(|article| !articles.iter().any(|other| is_ancestor(*other, *article)))
            .collect();
        if !top.is_empty() {
            let combined = top
                .iter()
                .map(|article| article.inner_html())
                .filter(|chunk| !chunk.trim().is_empty())
                .collect::<Vec<_>>()
                .join("\n");
            if !combined.trim().is_empty() {
                return Some(combined);
            }
        }
    }

    if let Ok(sel) = Selector::parse("body") {
        if let Some(body) = document.select(&sel).next() {
            let raw = body.inner_html();
            if !raw.trim().is_empty() {
                return Some(raw);
            }
        }
    }
    None
}

fn is_ancestor(ancestor: ElementRef<'_>, descendant: ElementRef<'_>) -> bool {
    if ancestor.id() == descendant.id() {
        return false;
    }
    let mut current = descendant.parent();
    while let Some(node) = current {
        if let Some(el) = ElementRef::wrap(node) {
            if el.id() == ancestor.id() {
                return true;
            }
        }
        current = node.parent();
    }
    false
}

fn substantial_content(html: &str) -> bool {
    let text = visible_text_from_fragment(html);
    !text.trim().is_empty() || html.contains("<h") || html.contains("<p") || html.contains("<li")
}

fn sanitize_fragment_html(html: &str, diagnostics: &mut CleanDiagnostics) -> String {
    let wrapped = format!("<!DOCTYPE html><html><body>{html}</body></html>");
    let document = Html::parse_document(&wrapped);
    let Ok(body_sel) = Selector::parse("body") else {
        return String::new();
    };
    let Some(body) = document.select(&body_sel).next() else {
        return String::new();
    };
    serialize_children(body, SerializeContext::default(), diagnostics)
}

fn serialize_children(
    parent: ElementRef<'_>,
    ctx: SerializeContext,
    diagnostics: &mut CleanDiagnostics,
) -> String {
    let mut parts = Vec::new();
    for child in parent.children() {
        if let Some(part) = serialize_node(child, ctx, diagnostics) {
            if !part.is_empty() {
                parts.push(part);
            }
        }
    }
    join_content_parts(parts)
}

fn serialize_node(
    node: NodeRef<'_, Node>,
    ctx: SerializeContext,
    diagnostics: &mut CleanDiagnostics,
) -> Option<String> {
    match node.value() {
        Node::Text(text) => {
            let normalized = if ctx.preserve_whitespace {
                text.to_string()
            } else {
                normalize_text_node(text)
            };
            if normalized.is_empty() {
                None
            } else {
                Some(html_escape_text(&normalized))
            }
        }
        Node::Element(_) => {
            let el = ElementRef::wrap(node)?;
            if should_remove_element(&el) {
                diagnostics.removed_element_count += 1;
                return None;
            }
            let tag = el.value().name();
            if tag.eq_ignore_ascii_case("br") {
                return Some("<br />".to_string());
            }
            if tag.eq_ignore_ascii_case("img") {
                return serialize_img(el);
            }
            if !is_known_html_tag(tag) {
                let child_ctx = child_context_for(tag, ctx);
                return Some(serialize_children(el, child_ctx, diagnostics));
            }
            let child_ctx = child_context_for(tag, ctx);
            let inner = if tag.eq_ignore_ascii_case("pre") || tag.eq_ignore_ascii_case("code") {
                serialize_children_raw(el, child_ctx, diagnostics)
            } else {
                serialize_children(el, child_ctx, diagnostics)
            };
            if inner.trim().is_empty() && !is_preserved_empty_tag(tag) {
                return None;
            }
            let attrs = safe_attributes(&el);
            let tag_name = tag.to_ascii_lowercase();
            Some(format!("<{tag_name}{attrs}>{inner}</{tag_name}>"))
        }
        _ => None,
    }
}

fn serialize_children_raw(
    parent: ElementRef<'_>,
    ctx: SerializeContext,
    diagnostics: &mut CleanDiagnostics,
) -> String {
    let mut out = String::new();
    for child in parent.children() {
        if let Some(part) = serialize_node(child, ctx, diagnostics) {
            out.push_str(&part);
        }
    }
    out
}

fn child_context_for(tag: &str, ctx: SerializeContext) -> SerializeContext {
    if tag.eq_ignore_ascii_case("pre") {
        SerializeContext {
            preserve_whitespace: true,
        }
    } else {
        ctx
    }
}

fn should_remove_element(el: &ElementRef<'_>) -> bool {
    let tag = el.value().name();
    if REMOVED_TAGS
        .iter()
        .any(|removed| tag.eq_ignore_ascii_case(removed))
    {
        return true;
    }
    if is_hidden(el) {
        return true;
    }
    if is_chrome_element(el) {
        return true;
    }
    false
}

fn is_hidden(el: &ElementRef<'_>) -> bool {
    if el.value().attr("hidden").is_some() {
        return true;
    }
    if el.value().attr("aria-hidden") == Some("true") {
        return true;
    }
    if let Some(class) = el.value().attr("class") {
        let normalized = class.to_ascii_lowercase();
        if normalized.contains("sr-only")
            || normalized.contains("screen-reader")
            || normalized.contains("visually-hidden")
        {
            return true;
        }
    }
    false
}

fn is_chrome_element(el: &ElementRef<'_>) -> bool {
    let tag = el.value().name();
    if matches!(
        tag.to_ascii_lowercase().as_str(),
        "nav" | "header" | "footer" | "aside" | "dialog" | "menu"
    ) {
        return true;
    }
    match el.value().attr("role") {
        Some(role) => matches!(
            role.to_ascii_lowercase().as_str(),
            "navigation" | "banner" | "contentinfo" | "toolbar" | "menubar" | "dialog" | "search"
        ),
        None => false,
    }
}

fn serialize_img(el: ElementRef<'_>) -> Option<String> {
    let src = el.value().attr("src")?.trim();
    if src.is_empty() || !is_web_reference(src) {
        return None;
    }
    let alt = el
        .value()
        .attr("alt")
        .map(html_escape_attr)
        .unwrap_or_default();
    Some(format!(
        r#"<img src="{}" alt="{alt}" />"#,
        html_escape_attr(src)
    ))
}

fn safe_attributes(el: &ElementRef<'_>) -> String {
    let tag = el.value().name();
    let allowed = if tag.eq_ignore_ascii_case("a") {
        &["href", "title", "rel"][..]
    } else if tag.eq_ignore_ascii_case("img") {
        &["src", "alt", "title"][..]
    } else if tag.eq_ignore_ascii_case("time") {
        &["datetime"][..]
    } else if tag.eq_ignore_ascii_case("td") || tag.eq_ignore_ascii_case("th") {
        &["colspan", "rowspan"][..]
    } else {
        &[][..]
    };
    let mut out = String::new();
    for key in allowed {
        if let Some(value) = el
            .value()
            .attr(key)
            .map(str::trim)
            .filter(|v| !v.is_empty())
        {
            if !matches!(*key, "href" | "src") || is_web_reference(value) {
                out.push(' ');
                out.push_str(key);
                out.push_str("=\"");
                out.push_str(&html_escape_attr(value));
                out.push('"');
            }
        }
    }
    out
}

fn is_web_reference(value: &str) -> bool {
    if value.chars().any(char::is_control) || value.contains('\\') {
        return false;
    }
    match Url::parse(value) {
        Ok(url) => matches!(url.scheme(), "http" | "https" | "mailto"),
        Err(url::ParseError::RelativeUrlWithoutBase) => true,
        Err(_) => false,
    }
}

fn is_known_html_tag(tag: &str) -> bool {
    BLOCK_TAGS
        .iter()
        .any(|known| tag.eq_ignore_ascii_case(known))
        || KNOWN_INLINE_TAGS
            .iter()
            .any(|known| tag.eq_ignore_ascii_case(known))
}

fn is_preserved_empty_tag(tag: &str) -> bool {
    tag.eq_ignore_ascii_case("hr") || tag.eq_ignore_ascii_case("br")
}

fn join_content_parts(parts: Vec<String>) -> String {
    let mut out = String::new();
    for (index, part) in parts.iter().enumerate() {
        if index > 0 {
            let prev = &parts[index - 1];
            if is_block_fragment(prev) || is_block_fragment(part) {
                if !out.ends_with('\n') {
                    out.push('\n');
                }
            } else if needs_inline_separator(prev, part) {
                if !out.ends_with(' ') && !part.starts_with(' ') {
                    out.push(' ');
                }
            }
        }
        out.push_str(part);
    }
    out
}

fn is_block_fragment(fragment: &str) -> bool {
    let trimmed = fragment.trim();
    trimmed.starts_with("<h")
        || trimmed.starts_with("<p")
        || trimmed.starts_with("<div")
        || trimmed.starts_with("<section")
        || trimmed.starts_with("<article")
        || trimmed.starts_with("<ul")
        || trimmed.starts_with("<ol")
        || trimmed.starts_with("<li")
        || trimmed.starts_with("<blockquote")
        || trimmed.starts_with("<pre")
        || trimmed.starts_with("<table")
        || trimmed.starts_with("<figure")
        || trimmed.starts_with("<details")
        || trimmed.starts_with("<dl")
}

fn needs_inline_separator(prev: &str, next: &str) -> bool {
    if is_block_fragment(prev) || is_block_fragment(next) {
        return false;
    }
    if is_inline_html_fragment(prev) && is_inline_html_fragment(next) {
        return true;
    }
    let Some(prev_char) = last_text_char(prev) else {
        return false;
    };
    let Some(next_char) = first_text_char(next) else {
        return false;
    };
    prev_char.is_alphanumeric() && next_char.is_alphanumeric()
}

fn is_inline_html_fragment(fragment: &str) -> bool {
    let trimmed = fragment.trim_start();
    trimmed.starts_with("<span")
        || trimmed.starts_with("<a")
        || trimmed.starts_with("<strong")
        || trimmed.starts_with("<em")
        || trimmed.starts_with("<code")
        || trimmed.starts_with("<mark")
        || trimmed.starts_with("<small")
        || trimmed.starts_with("<abbr")
        || trimmed.starts_with("<cite")
        || trimmed.starts_with("<q")
        || trimmed.starts_with("<data")
}

fn last_text_char(fragment: &str) -> Option<char> {
    let mut in_tag = false;
    let mut last = None;
    for ch in fragment.chars() {
        if ch == '<' {
            in_tag = true;
            continue;
        }
        if ch == '>' {
            in_tag = false;
            continue;
        }
        if !in_tag && !ch.is_whitespace() {
            last = Some(ch);
        }
    }
    last
}

fn first_text_char(fragment: &str) -> Option<char> {
    let mut in_tag = false;
    for ch in fragment.chars() {
        if ch == '<' {
            in_tag = true;
            continue;
        }
        if ch == '>' {
            in_tag = false;
            continue;
        }
        if !in_tag && !ch.is_whitespace() {
            return Some(ch);
        }
    }
    None
}

fn normalize_text_node(raw: &str) -> String {
    let mut out = String::new();
    let mut prev_space = false;
    for ch in raw.chars() {
        let Some(clean) = filter_text_char(ch) else {
            continue;
        };
        if clean.is_whitespace() {
            if !prev_space && !out.is_empty() {
                out.push(' ');
                prev_space = true;
            }
        } else {
            out.push(clean);
            prev_space = false;
        }
    }
    out
}

fn filter_text_char(ch: char) -> Option<char> {
    if ch.is_control() && ch != '\n' && ch != '\t' {
        return None;
    }
    if ('\u{e000}'..='\u{f8ff}').contains(&ch) {
        return None;
    }
    if matches!(
        ch,
        '\u{02c4}' | '\u{02c5}' | '\u{25b2}' | '\u{25bc}' | '\u{25b3}' | '\u{25bd}'
    ) {
        return None;
    }
    Some(ch)
}

fn visible_text_from_fragment(html: &str) -> String {
    let wrapped = format!("<!DOCTYPE html><html><body>{html}</body></html>");
    let document = Html::parse_document(&wrapped);
    let Ok(body_sel) = Selector::parse("body") else {
        return String::new();
    };
    document
        .select(&body_sel)
        .next()
        .map(|el| el.text().collect::<String>())
        .unwrap_or_default()
}

fn count_headings_in_document(document: &Html) -> usize {
    let Ok(sel) = Selector::parse("h1, h2, h3, h4, h5, h6") else {
        return 0;
    };
    document.select(&sel).count()
}

fn count_headings_in_fragment(html: &str) -> usize {
    let fragment = Html::parse_fragment(html);
    let Ok(sel) = Selector::parse("h1, h2, h3, h4, h5, h6") else {
        return 0;
    };
    fragment.select(&sel).count()
}

pub(crate) fn format_capture_date_label(iso: &str) -> String {
    let trimmed = iso.trim();
    let Some(date_part) = trimmed.get(..10) else {
        return trimmed.to_string();
    };
    let parts: Vec<&str> = date_part.split('-').collect();
    if parts.len() != 3 {
        return trimmed.to_string();
    }
    let Ok(year) = parts[0].parse::<i32>() else {
        return trimmed.to_string();
    };
    let Ok(month) = parts[1].parse::<u32>() else {
        return trimmed.to_string();
    };
    let Ok(day) = parts[2].parse::<u32>() else {
        return trimmed.to_string();
    };
    let month_name = match month {
        1 => "January",
        2 => "February",
        3 => "March",
        4 => "April",
        5 => "May",
        6 => "June",
        7 => "July",
        8 => "August",
        9 => "September",
        10 => "October",
        11 => "November",
        12 => "December",
        _ => return trimmed.to_string(),
    };
    format!("{month_name} {day}, {year}")
}

fn html_escape_text(raw: &str) -> String {
    raw.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
}

fn html_escape_attr(raw: &str) -> String {
    html_escape_text(raw).replace('"', "&quot;")
}

#[cfg(test)]
mod tests {
    use super::*;

    fn clean_fixture(name: &str) -> (String, CleanDiagnostics) {
        clean_capture_body_html_with_diagnostics(
            fixture_html(name),
            "https://example.com/page",
            "2026-06-17T12:00:00Z",
        )
        .expect("clean")
    }

    fn fixture_html(name: &str) -> &'static str {
        match name {
            "multi-section-ssr" => include_str!("../tests/fixtures/multi-section-ssr.html"),
            "custom-elements" => include_str!("../tests/fixtures/custom-elements.html"),
            "adjacent-inline-labels" => {
                include_str!("../tests/fixtures/adjacent-inline-labels.html")
            }
            "svg-and-icon-noise" => include_str!("../tests/fixtures/svg-and-icon-noise.html"),
            "hidden-responsive-content" => {
                include_str!("../tests/fixtures/hidden-responsive-content.html")
            }
            "article-plus-sections" => include_str!("../tests/fixtures/article-plus-sections.html"),
            "marketing-site-structure" => {
                include_str!("../tests/fixtures/marketing-site-structure.html")
            }
            "minimal-inline-spans" => include_str!("../tests/fixtures/minimal-inline-spans.html"),
            _ => panic!("unknown fixture {name}"),
        }
    }

    #[test]
    fn visible_text_from_fragment_counts_body_content() {
        let html = r#"<h1>Title</h1><p>Body paragraph one.</p><p>Body paragraph two.</p>"#;
        assert!(visible_text_from_fragment(html).chars().count() > 0);
    }

    #[test]
    fn visible_text_from_fragment_empty_shell_is_zero() {
        assert!(visible_text_from_fragment("<div id=\"root\"></div>")
            .trim()
            .is_empty());
    }

    #[test]
    fn clean_rejects_empty_shell_without_readable_text() {
        let raw = r#"<!DOCTYPE html><html><body><div id="root"></div><script>boot()</script></body></html>"#;
        let err = clean_capture_body_html_with_diagnostics(
            raw,
            "https://example.com/spa",
            "2026-06-17T12:00:00Z",
        )
        .expect_err("empty shell");
        assert_eq!(err, CaptureError::InsufficientReadableContent);
    }

    #[test]
    fn clean_diagnostics_visible_text_chars_positive_for_article_html() {
        let raw = r#"<!DOCTYPE html><html><body><article><h1>Title</h1><p>One.</p><p>Two.</p><p>Three.</p></article></body></html>"#;
        let (_, diag) = clean_capture_body_html_with_diagnostics(
            raw,
            "https://example.com/a",
            "2026-06-17T12:00:00Z",
        )
        .expect("clean");
        assert!(diag.visible_text_chars > 0);
    }

    #[test]
    fn clean_diagnostics_marketing_site_visible_text_positive() {
        let (_, diag) = clean_fixture("marketing-site-structure");
        assert!(diag.visible_text_chars > 10);
        assert!(diag.cleaned_heading_count >= 3);
        assert!(diag.raw_heading_count >= diag.cleaned_heading_count);
    }

    #[test]
    fn script_removed_from_clean_html() {
        let raw = r#"<!DOCTYPE html><html><body><article><script>alert(1)</script><p>Hello</p></article></body></html>"#;
        let out =
            clean_capture_body_html(raw, "https://example.com/a", "2026-06-17T12:00:00Z").unwrap();
        assert!(!out.to_ascii_lowercase().contains("<script"));
        assert!(out.contains("Hello"));
        assert!(out.contains("anchoris-capture-attribution"));
    }

    #[test]
    fn multi_section_ssr_retained() {
        let (out, diag) = clean_fixture("multi-section-ssr");
        assert!(out.contains("Section One"));
        assert!(out.contains("Section Two"));
        assert!(out.contains("Section Three"));
        assert!(diag.cleaned_heading_count >= 3);
    }

    #[test]
    fn custom_elements_unwrapped_with_content() {
        let (out, _) = clean_fixture("custom-elements");
        assert!(out.contains("Card title"));
        assert!(out.contains("Card body text"));
        assert!(!out.contains("feature-card"));
        assert!(out.contains("Alpha"));
        assert!(out.contains("Beta"));
    }

    #[test]
    fn minimal_inline_spans_preserved() {
        let (out, _) = clean_fixture("minimal-inline-spans");
        assert!(
            out.contains("A B") || (out.contains("A") && out.contains("B")),
            "out={out}"
        );
    }

    #[test]
    fn adjacent_inline_labels_spaced() {
        let (out, _) = clean_fixture("adjacent-inline-labels");
        assert!(out.contains("<span>File</span>"));
        assert!(out.contains("<span>Reference</span>"));
        assert!(out.contains("Web Link"));
        assert!(out.contains("Comment"));
        assert!(out.contains("</span> <span>"));
        assert!(!out.contains("ReferenceWeb Link"));
        assert!(!out.contains("Reference</span><span>Web"));
    }

    #[test]
    fn svg_and_icon_noise_removed() {
        let (out, diag) = clean_fixture("svg-and-icon-noise");
        assert!(!out.contains("SVG noise"));
        assert!(!out.contains("Web Link"));
        assert!(!out.contains("˅"));
        assert!(!out.contains("BA/U"));
        assert!(out.contains("Visible paragraph"));
        assert!(out.contains("After controls"));
        assert!(diag.removed_element_count >= 2);
    }

    #[test]
    fn hidden_and_aria_hidden_content_removed() {
        let (out, _) = clean_fixture("hidden-responsive-content");
        assert!(out.contains("Desktop copy"));
        assert!(out.contains("Final visible copy"));
        assert!(!out.contains("Mobile-only duplicate"));
        assert!(!out.contains("Hidden duplicate"));
        assert!(!out.contains("Screen reader duplicate"));
    }

    #[test]
    fn main_preferred_over_duplicate_articles() {
        let (out, _) = clean_fixture("article-plus-sections");
        assert!(out.contains("Main heading"));
        assert!(out.contains("Lead paragraph in main"));
        assert!(!out.contains("Second article"));
    }

    #[test]
    fn marketing_structure_keeps_main_sections() {
        let (out, diag) = clean_fixture("marketing-site-structure");
        assert!(!out.contains("Product"));
        assert!(!out.contains("Copyright"));
        assert!(out.contains("Hero"));
        assert!(out.contains("Features"));
        assert!(out.contains("Workflow"));
        assert!(diag.cleaned_heading_count >= 3);
        assert!(diag.raw_heading_count >= diag.cleaned_heading_count);
    }

    #[test]
    fn inline_sentence_spacing_not_broken() {
        let raw = r#"<!DOCTYPE html><html><body><article><p>This is <strong>important</strong>.</p></article></body></html>"#;
        let out =
            clean_capture_body_html(raw, "https://example.com/a", "2026-06-17T12:00:00Z").unwrap();
        assert!(out.contains("This is <strong>important</strong>."));
    }

    #[test]
    fn pre_whitespace_preserved() {
        let raw = r#"<!DOCTYPE html><html><body><article><pre>line one
line two</pre></article></body></html>"#;
        let out =
            clean_capture_body_html(raw, "https://example.com/a", "2026-06-17T12:00:00Z").unwrap();
        assert!(out.contains("line one\nline two"));
    }
}
