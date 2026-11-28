export type SelectionSnapshot = {
  selectedText: string;
  selectedHtml?: string;
};

export function readCurrentSelection(doc: Document): SelectionSnapshot {
  const selection = doc.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
    return { selectedText: "" };
  }

  const selectedText = selection.toString().trim();
  if (!selectedText) {
    return { selectedText: "" };
  }

  const range = selection.getRangeAt(0);
  const container = doc.createElement("div");
  container.appendChild(range.cloneContents());
  const selectedHtml = container.innerHTML.trim();

  return {
    selectedText,
    selectedHtml: selectedHtml || undefined,
  };
}

export function hasActiveSelection(doc: Document): boolean {
  const { selectedText } = readCurrentSelection(doc);
  return selectedText.length > 0;
}
