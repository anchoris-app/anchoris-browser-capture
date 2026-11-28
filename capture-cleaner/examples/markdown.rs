use std::{env, fs, path::PathBuf, process::ExitCode};

use anchoris_capture_cleaner::markdown::html_body_to_markdown;

fn main() -> ExitCode {
    let mut args = env::args_os().skip(1);
    let Some(path) = args.next().map(PathBuf::from) else {
        eprintln!("Usage: markdown <local-html-file>");
        return ExitCode::FAILURE;
    };
    if args.next().is_some() {
        eprintln!("Expected one HTML file.");
        return ExitCode::FAILURE;
    }
    match fs::read_to_string(&path) {
        Ok(html) => {
            let note = html_body_to_markdown(&html, &path);
            if note.is_empty() {
                eprintln!("No readable content in this file.");
                return ExitCode::FAILURE;
            }
            println!("{note}");
            ExitCode::SUCCESS
        }
        Err(err) => {
            eprintln!("Could not read HTML: {err}");
            ExitCode::FAILURE
        }
    }
}
