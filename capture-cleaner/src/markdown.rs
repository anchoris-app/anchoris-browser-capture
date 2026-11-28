//! Convert sanitized readable HTML into Markdown.

use std::path::Path;

use scraper::{ElementRef, Html, Node, Selector};

fn is_dangerous_url(raw: &str) -> bool {
    let trimmed: String = raw.trim().chars().filter(|c| !c.is_control()).collect();
    if trimmed.is_empty() {
        return true;
    }
    if trimmed.starts_with('#') {
        return false;
    }
    if trimmed.starts_with("//") {
        return true;
    }
    let lower = trimmed.to_ascii_lowercase();
    if lower.starts_with("javascript:")
        || lower.starts_with("vbscript:")
        || lower.starts_with("data:")
        || lower.starts_with("file:")
    {
        return true;
    }
    if let Some(colon) = lower.find(':') {
        let scheme = &lower[..colon];
        if !scheme.is_empty()
            && scheme
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || c == '+' || c == '-' || c == '.')
            && !lower.starts_with("http:")
            && !lower.starts_with("https:")
            && !lower.starts_with("mailto:")
        {
            return true;
        }
    }
    false
}

const SKIP_TAGS: &[&str] = &[
    "script", "style", "noscript", "template", "svg", "head", "meta", "link", "base", "iframe",
    "object", "embed", "form", "input", "button", "select", "textarea", "label", "fieldset",
    "legend", "nav", "footer", "header",
];

const BLOCK_CONTAINER_TAGS: &[&str] = &[
    "div", "section", "article", "main", "figure", "tbody", "thead", "tfoot", "body", "html",
];

const SKIP_CLASS_TOKENS: &[&str] = &["anchoris-capture-attribution"];

const NOISE_CLASS_TOKENS: &[&str] = &[
    "site-header",
    "site-footer",
    "page-header",
    "page-footer",
    "global-nav",
    "navbar",
    "nav-bar",
    "main-nav",
];

pub fn infer_document_title(html: &str, fallback_stem: &str) -> String {
    let document = Html::parse_document(html);
    if let Ok(sel) = Selector::parse("title") {
        if let Some(el) = document.select(&sel).next() {
            let t = normalize_ws(el.text().collect::<String>().as_str());
            if !t.is_empty() {
                return t;
            }
        }
    }
    if let Ok(sel) = Selector::parse("h1") {
        if let Some(el) = document.select(&sel).next() {
            let t = normalize_ws(el.text().collect::<String>().as_str());
            if !t.is_empty() {
                return t;
            }
        }
    }
    let stem = fallback_stem.trim();
    if stem.is_empty() {
        "Untitled".to_string()
    } else {
        stem.to_string()
    }
}

pub fn html_body_to_markdown(html: &str, html_path: &Path) -> String {
    let document = Html::parse_document(html);
    let root = document
        .select(&Selector::parse("body").unwrap())
        .next()
        .or_else(|| document.select(&Selector::parse("html").unwrap()).next());
    let Some(root) = root else {
        return String::new();
    };

    let mut blocks: Vec<String> = Vec::new();
    append_blocks_from_element(&root, html_path, &mut blocks);
    blocks.join("\n\n")
}

fn append_blocks_from_element(el: &ElementRef, html_path: &Path, blocks: &mut Vec<String>) {
    for child in el.children() {
        match child.value() {
            Node::Text(t) => {
                let text = normalize_ws(t.text.as_ref());
                if !text.is_empty() {
                    push_block(blocks, text);
                }
            }
            Node::Element(_) => {
                if let Some(child_el) = ElementRef::wrap(child) {
                    append_block_node(&child_el, html_path, blocks);
                }
            }
            _ => {}
        }
    }
}

fn append_block_node(el: &ElementRef, html_path: &Path, blocks: &mut Vec<String>) {
    if should_skip_element(el) {
        return;
    }
    let tag = el.value().name();
    if SKIP_TAGS.contains(&tag) {
        return;
    }

    match tag {
        "h1" => push_block(blocks, format_heading(1, el, html_path)),
        "h2" => push_block(blocks, format_heading(2, el, html_path)),
        "h3" => push_block(blocks, format_heading(3, el, html_path)),
        "h4" => push_block(blocks, format_heading(4, el, html_path)),
        "h5" => push_block(blocks, format_heading(5, el, html_path)),
        "h6" => push_block(blocks, format_heading(6, el, html_path)),
        "p" => {
            if paragraph_is_cta_noise(el) {
                return;
            }
            if paragraph_is_link_cluster(el) {
                append_link_cluster_blocks(el, html_path, blocks);
            } else {
                let inline = inline_markdown(el, html_path);
                push_block(blocks, split_dense_link_paragraph(&inline));
            }
        }
        "a" => push_block(blocks, inline_markdown(el, html_path)),
        "blockquote" => push_block(blocks, format_blockquote(el, html_path)),
        "pre" => push_block(blocks, format_pre(el)),
        "ul" => push_block(blocks, format_list(el, html_path, false, 0)),
        "ol" => push_block(blocks, format_list(el, html_path, true, 0)),
        "table" => push_block(blocks, format_table(el, html_path)),
        "hr" => push_block(blocks, "---".to_string()),
        "img" => {
            if let Some(line) = image_markdown(el, html_path) {
                push_block(blocks, line);
            }
        }
        "li" => push_block(blocks, format_list_item(el, html_path, 0)),
        "br" => {}
        tag if BLOCK_CONTAINER_TAGS.contains(&tag) => {
            if is_direct_link_cluster(el) {
                append_link_cluster_blocks(el, html_path, blocks);
            } else {
                append_blocks_from_element(el, html_path, blocks);
            }
        }
        _ => {
            if has_block_children(el) {
                append_blocks_from_element(el, html_path, blocks);
            } else {
                let inline = inline_markdown(el, html_path);
                push_block(blocks, inline);
            }
        }
    }
}

fn has_block_children(el: &ElementRef) -> bool {
    for child in el.children() {
        let Some(child_el) = ElementRef::wrap(child) else {
            continue;
        };
        let tag = child_el.value().name();
        if matches!(
            tag,
            "h1" | "h2"
                | "h3"
                | "h4"
                | "h5"
                | "h6"
                | "p"
                | "div"
                | "section"
                | "article"
                | "main"
                | "ul"
                | "ol"
                | "li"
                | "blockquote"
                | "pre"
                | "table"
                | "hr"
        ) {
            return true;
        }
    }
    false
}

fn format_heading(level: u8, el: &ElementRef, html_path: &Path) -> String {
    let text = inline_markdown(el, html_path);
    if text.trim().is_empty() {
        return String::new();
    }
    format!("{} {}", "#".repeat(level as usize), text.trim())
}

fn format_blockquote(el: &ElementRef, html_path: &Path) -> String {
    let text = inline_markdown(el, html_path);
    text.lines()
        .map(|line| line.trim())
        .filter(|line| !line.is_empty())
        .map(|line| format!("> {line}"))
        .collect::<Vec<_>>()
        .join("\n")
}

fn format_pre(el: &ElementRef) -> String {
    let code = el.text().collect::<String>();
    let trimmed = code.trim_end_matches('\n');
    format!("```\n{trimmed}\n```")
}

fn format_list(el: &ElementRef, html_path: &Path, ordered: bool, indent: usize) -> String {
    let prefix_indent = "  ".repeat(indent);
    let mut lines: Vec<String> = Vec::new();
    let mut index = 0usize;
    for child in el.children() {
        let Some(li) = ElementRef::wrap(child) else {
            continue;
        };
        if li.value().name() != "li" {
            continue;
        }
        index += 1;
        let marker = if ordered {
            format!("{}. ", index)
        } else {
            "- ".to_string()
        };
        let inline = inline_markdown(&li, html_path);
        if inline.trim().is_empty() {
            continue;
        }
        lines.push(format!("{prefix_indent}{marker}{}", inline.trim()));
        for nested in li.children() {
            if let Some(child_el) = ElementRef::wrap(nested) {
                let child_tag = child_el.value().name();
                if child_tag == "ul" || child_tag == "ol" {
                    let nested_list =
                        format_list(&child_el, html_path, child_tag == "ol", indent + 1);
                    if !nested_list.trim().is_empty() {
                        lines.push(nested_list);
                    }
                }
            }
        }
    }
    lines.join("\n")
}

fn format_list_item(el: &ElementRef, html_path: &Path, indent: usize) -> String {
    let prefix_indent = "  ".repeat(indent);
    let inline = inline_markdown(el, html_path);
    if inline.trim().is_empty() {
        return String::new();
    }
    format!("{prefix_indent}- {}", inline.trim())
}

fn format_table(el: &ElementRef, html_path: &Path) -> String {
    let Ok(row_sel) = Selector::parse("tr") else {
        return String::new();
    };
    let Ok(cell_sel) = Selector::parse("th, td") else {
        return String::new();
    };
    let rows: Vec<Vec<String>> = el
        .select(&row_sel)
        .map(|row| {
            row.select(&cell_sel)
                .map(|cell| {
                    inline_markdown(&cell, html_path)
                        .replace('\n', " ")
                        .trim()
                        .to_string()
                })
                .collect()
        })
        .filter(|cells: &Vec<String>| !cells.is_empty())
        .collect();
    if rows.is_empty() {
        return String::new();
    }
    let mut out = String::new();
    if let Some(caption) = el
        .child_elements()
        .find(|child| child.value().name() == "caption")
    {
        let title = inline_markdown(&caption, html_path);
        if !title.is_empty() {
            out.push_str(&title);
            out.push_str("\n\n");
        }
    }
    for (row_index, row) in rows.iter().enumerate() {
        out.push('|');
        for cell in row {
            out.push(' ');
            out.push_str(&cell.replace('|', "\\|"));
            out.push_str(" |");
        }
        out.push('\n');
        if row_index == 0 {
            out.push('|');
            for _ in row {
                out.push_str(" --- |");
            }
            out.push('\n');
        }
    }
    out.trim_end().to_string()
}

fn is_direct_link_cluster(el: &ElementRef) -> bool {
    let mut links = 0usize;
    let mut substantive = 0usize;
    for child in el.children() {
        match child.value() {
            Node::Text(t) => {
                if !normalize_ws(t.text.as_ref()).is_empty() {
                    substantive += 1;
                }
            }
            Node::Element(_) => {
                if let Some(child_el) = ElementRef::wrap(child) {
                    match child_el.value().name() {
                        "a" => links += 1,
                        "br" => {}
                        _ => substantive += 1,
                    }
                }
            }
            _ => {}
        }
    }
    links >= 2 && substantive == 0
}

fn paragraph_is_link_cluster(el: &ElementRef) -> bool {
    let Ok(sel) = Selector::parse("a") else {
        return false;
    };
    let anchors: Vec<_> = el.select(&sel).collect();
    if anchors.len() < 2 {
        return false;
    }
    let full_text = normalize_ws(&el.text().collect::<String>());
    if full_text.is_empty() {
        return false;
    }
    let anchor_text = anchors
        .iter()
        .map(|a| normalize_ws(&a.text().collect::<String>()))
        .filter(|t| !t.is_empty())
        .collect::<Vec<_>>()
        .join(" ");
    anchor_text.len() * 100 / full_text.len().max(1) >= 45
}

fn paragraph_is_cta_noise(el: &ElementRef) -> bool {
    let Ok(sel) = Selector::parse("a") else {
        return false;
    };
    let anchors: Vec<_> = el.select(&sel).collect();
    if anchors.is_empty() {
        return false;
    }
    let full_text = normalize_ws(&el.text().collect::<String>()).to_ascii_lowercase();
    if full_text.is_empty() {
        return false;
    }
    let cta_markers = [
        "install chrome extension",
        "learn about browser capture",
        "download for mac",
        "get started",
        "sign up",
        "log in",
    ];
    let anchor_text = anchors
        .iter()
        .map(|a| normalize_ws(&a.text().collect::<String>()).to_ascii_lowercase())
        .collect::<Vec<_>>()
        .join(" ");
    if anchors.len() >= 2 && cta_markers.iter().any(|m| anchor_text.contains(m)) {
        return true;
    }
    if anchors.len() >= 2 && anchor_text.len() * 100 / full_text.len().max(1) >= 45 {
        return false;
    }
    false
}

fn append_link_cluster_blocks(el: &ElementRef, html_path: &Path, blocks: &mut Vec<String>) {
    for child in el.children() {
        let Some(child_el) = ElementRef::wrap(child) else {
            continue;
        };
        if child_el.value().name() == "a" {
            push_block(blocks, inline_markdown(&child_el, html_path));
        }
    }
}

fn split_dense_link_paragraph(text: &str) -> String {
    let trimmed = text.trim();
    if trimmed.matches("](").count() < 2 {
        return trimmed.to_string();
    }
    let mut out = String::new();
    let mut rest = trimmed;
    while let Some(start) = rest.find('[') {
        if start > 0 {
            if !out.is_empty() {
                out.push('\n');
            }
            out.push_str(rest[..start].trim());
        }
        rest = &rest[start..];
        let Some(end) = rest.find(')') else {
            if !out.is_empty() {
                out.push('\n');
            }
            out.push_str(rest.trim());
            break;
        };
        if !out.is_empty() {
            out.push('\n');
        }
        out.push_str(rest[..=end].trim());
        rest = &rest[end + 1..];
    }
    if !rest.trim().is_empty() {
        if !out.is_empty() {
            out.push('\n');
        }
        out.push_str(rest.trim());
    }
    out.trim().to_string()
}

fn push_block(blocks: &mut Vec<String>, text: String) {
    let trimmed = text.trim();
    if trimmed.is_empty() {
        return;
    }
    blocks.push(trimmed.to_string());
}

fn inline_markdown(el: &ElementRef, html_path: &Path) -> String {
    let mut parts: Vec<String> = Vec::new();
    collect_inline(el, html_path, &mut parts);
    join_inline_parts(&parts)
}

fn collect_inline(el: &ElementRef, html_path: &Path, out: &mut Vec<String>) {
    for child in el.children() {
        match child.value() {
            Node::Text(t) => {
                let text = normalize_ws(t.text.as_ref());
                if !text.is_empty() {
                    out.push(text);
                }
            }
            Node::Element(e) => {
                let tag = e.name();
                if SKIP_TAGS.contains(&tag) {
                    continue;
                }
                let Some(child_el) = ElementRef::wrap(child) else {
                    continue;
                };
                if should_skip_element(&child_el) {
                    continue;
                }
                match tag {
                    "strong" | "b" => {
                        let inner = inline_markdown(&child_el, html_path);
                        if !inner.trim().is_empty() {
                            out.push(format!("**{}**", inner.trim()));
                        }
                    }
                    "em" | "i" => {
                        let inner = inline_markdown(&child_el, html_path);
                        if !inner.trim().is_empty() {
                            out.push(format!("*{}*", inner.trim()));
                        }
                    }
                    "code" => {
                        let inner = child_el.text().collect::<String>();
                        let trimmed = inner.trim();
                        if !trimmed.is_empty() {
                            out.push(format!("`{trimmed}`"));
                        }
                    }
                    "a" => {
                        let href = child_el.value().attr("href").unwrap_or("").trim();
                        let label = inline_markdown(&child_el, html_path);
                        if label.trim().is_empty() {
                            continue;
                        }
                        if href.is_empty() || is_dangerous_url(href) {
                            out.push(label.trim().to_string());
                        } else {
                            out.push(format!("[{}]({})", label.trim(), href));
                        }
                    }
                    "img" => {
                        if let Some(line) = image_markdown(&child_el, html_path) {
                            out.push(line);
                        }
                    }
                    "br" => out.push("\n".to_string()),
                    "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "p" | "div" | "section"
                    | "article" | "ul" | "ol" | "li" | "table" | "pre" | "blockquote" => {}
                    _ => collect_inline(&child_el, html_path, out),
                }
            }
            _ => {}
        }
    }
}

fn join_inline_parts(parts: &[String]) -> String {
    let mut out = String::new();
    for part in parts {
        let piece = part.trim();
        if piece.is_empty() {
            continue;
        }
        if !out.is_empty() && needs_space_before_join(&out, piece) {
            out.push(' ');
        }
        out.push_str(piece);
    }
    out.split('\n')
        .map(|line| line.trim_end())
        .collect::<Vec<_>>()
        .join("\n")
}

fn needs_space_before_join(existing: &str, next: &str) -> bool {
    let prev = existing.chars().last();
    let first = next.chars().next();
    match (prev, first) {
        (Some(p), Some(n)) => {
            if p.is_whitespace() || n.is_whitespace() {
                return false;
            }
            if (p == ')' || p == ']') && n.is_alphanumeric() {
                return true;
            }
            if p.is_alphabetic()
                && n.is_alphabetic()
                && p.is_ascii_lowercase()
                && n.is_ascii_uppercase()
            {
                return true;
            }
            if p.is_alphanumeric() && (n.is_alphanumeric() || n == '[') {
                return true;
            }
            if (p == '.' || p == '!' || p == '?' || p == ':') && n.is_alphanumeric() {
                return true;
            }
            false
        }
        _ => false,
    }
}

fn image_markdown(el: &ElementRef, html_path: &Path) -> Option<String> {
    let src = el.value().attr("src")?.trim();
    if src.is_empty() || !is_safe_relative_image_src(src) {
        return None;
    }
    let alt = el
        .value()
        .attr("alt")
        .map(normalize_ws)
        .filter(|a| !a.is_empty())
        .unwrap_or_else(|| "image".to_string());
    let resolved = resolve_image_ref(src, html_path)?;
    Some(format!("![{alt}]({resolved})"))
}

fn resolve_image_ref(src: &str, html_path: &Path) -> Option<String> {
    let trimmed = src.trim();
    if trimmed.starts_with('#') || is_dangerous_url(trimmed) {
        return None;
    }
    if trimmed.contains("://") || trimmed.starts_with("//") {
        return None;
    }
    let parent = html_path.parent()?;
    let parent = if parent.as_os_str().is_empty() {
        Path::new(".")
    } else {
        parent
    };
    let base = parent.canonicalize().ok()?;
    let relative = trimmed.replace('\\', "/");
    if Path::new(&relative).is_absolute() {
        return None;
    }
    let image = base.join(&relative).canonicalize().ok()?;
    if !image.starts_with(base) || !image.is_file() {
        return None;
    }
    Some(relative)
}

fn is_safe_relative_image_src(src: &str) -> bool {
    let trimmed = src.trim();
    !trimmed.is_empty()
        && !trimmed.contains("://")
        && !trimmed.starts_with("//")
        && !trimmed.starts_with('#')
        && !is_dangerous_url(trimmed)
}

fn should_skip_element(el: &ElementRef) -> bool {
    if el.value().attr("hidden").is_some() {
        return true;
    }
    if el
        .value()
        .attr("aria-hidden")
        .is_some_and(|v| v.eq_ignore_ascii_case("true"))
    {
        return true;
    }
    if el
        .value()
        .attr("role")
        .is_some_and(|role| matches!(role, "navigation" | "banner" | "contentinfo"))
    {
        return true;
    }
    let class_attr = el.value().attr("class").unwrap_or("");
    if SKIP_CLASS_TOKENS
        .iter()
        .any(|token| class_attr.split_whitespace().any(|c| c == *token))
    {
        return true;
    }
    NOISE_CLASS_TOKENS.iter().any(|token| {
        class_attr
            .split_whitespace()
            .any(|c| c.eq_ignore_ascii_case(token))
    })
}

fn normalize_ws(s: &str) -> String {
    s.split_whitespace().collect::<Vec<_>>().join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use std::path::PathBuf;

    fn fixture(name: &str) -> String {
        fs::read_to_string(
            PathBuf::from(env!("CARGO_MANIFEST_DIR"))
                .join("tests/fixtures/markdown")
                .join(name),
        )
        .unwrap()
    }

    #[test]
    fn heading_and_paragraph_have_blank_line() {
        let html = fixture("basic.html");
        let md = html_body_to_markdown(&html, Path::new("/tmp/basic.html"));
        assert!(md.contains("## Section One"));
        assert!(md.contains("Paragraph with"));
        assert!(md.contains("# Welcome\n\nThis is a basic HTML document"));
        assert!(md.contains("This is a basic HTML document"));
    }

    #[test]
    fn sticky_inline_does_not_glue_words() {
        let html = fixture("sticky-inline.html");
        let md = html_body_to_markdown(&html, Path::new("/tmp/sticky.html"));
        assert!(!md.contains("SiliconNow"));
        assert!(!md.contains("CAPTURECapture"));
        assert!(!md.contains("default.Download"));
        assert!(!md.contains("TOGETHERAnchoris"));
        assert!(md.contains("private by default."));
        assert!(md.contains("[Download](https://example.com/download)"));
        assert!(md.contains("for Mac"));
        assert!(md.contains("**Silicon**"));
        assert!(md.contains("## WEB CAPTURE"));
    }

    #[test]
    fn cta_nav_fixture_avoids_sticky_phrases() {
        let html = fixture("cta-nav.html");
        let md = html_body_to_markdown(&html, Path::new("/tmp/cta.html"));
        assert!(!md.contains("Mac macOS"));
        assert!(!md.contains("SiliconNow"));
        assert!(!md.contains("Extension Learn"));
        assert!(!md.contains("default Install"), "md was: {md}");
        assert!(md.contains("Download for Mac"), "md was: {md}");
        assert!(md.contains("Silicon"), "md was: {md}");
    }

    #[test]
    fn table_retains_caption_empty_cells_and_literal_pipes() {
        let input = "<table><caption>Results</caption><tr><th>Sample</th><th>Time</th></tr><tr><td></td><td>A|B</td></tr></table>";
        let md = html_body_to_markdown(input, Path::new("sample.html"));
        assert_eq!(
            md,
            "Results\n\n| Sample | Time |\n| --- | --- |\n|  | A\\|B |"
        );
    }

    #[test]
    fn link_followed_by_text_has_separator() {
        let html =
            r#"<html><body><p>Go <a href="https://example.com/x">here</a> now</p></body></html>"#;
        let md = html_body_to_markdown(html, Path::new("/tmp/link.html"));
        assert!(md.contains("[here](https://example.com/x) now"));
    }
}
