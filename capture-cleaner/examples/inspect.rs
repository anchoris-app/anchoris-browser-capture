use anchoris_capture_cleaner::{clean_capture_body_html, extract_page_meta};
use serde_json::json;
use std::{env, error::Error, fs};

fn main() -> Result<(), Box<dyn Error>> {
    let args: Vec<String> = env::args().skip(1).collect();
    let [file, source_url, captured_at] = args.as_slice() else {
        return Err("Usage: inspect <local.html> <source-url> <capture-date>".into());
    };
    let html = fs::read_to_string(file)?;
    let meta = extract_page_meta(&html, "Untitled");
    let body = clean_capture_body_html(&html, source_url, captured_at)?;
    let capture = json!({
        "title": meta.title, "author": meta.author, "publishedAt": meta.published_at,
        "canonicalUrl": meta.canonical_url, "sourceUrl": source_url, "capturedAt": captured_at,
        "bodyHtml": body
    });
    println!("{}", serde_json::to_string_pretty(&capture)?);
    Ok(())
}
