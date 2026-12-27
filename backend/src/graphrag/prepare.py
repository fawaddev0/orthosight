"""Prepare one GraphRAG document per H3 section in the two source books."""

import argparse
import json
import re
import subprocess
import unicodedata
from collections import defaultdict
from collections.abc import Iterator
from pathlib import Path
from tempfile import NamedTemporaryFile
from uuid import NAMESPACE_URL, uuid5
from xml.etree import ElementTree

from markdown_it import MarkdownIt

WORKSPACE = Path(__file__).resolve().parent
PDF_SOURCE = WORKSPACE.parents[2] / "sources" / "rag"
BOOKS = ("exercises-kisner-colby", "shoulder-1")
MARKDOWN = MarkdownIt("commonmark")


def pdf_subheadings(path: Path) -> list[str]:
    """Recover H3 headings with the blue, 21-point style in Poppler's XML."""
    result = subprocess.run(
        ["pdftohtml", "-xml", "-i", "-stdout", str(path)],
        check=True,
        capture_output=True,
    )
    root = ElementTree.fromstring(result.stdout)
    h3_fonts = {
        spec.get("id")
        for spec in root.iter("fontspec")
        if (spec.get("size"), spec.get("color")) == ("21", "#005387")
    }

    headings: list[str] = []
    for page in root.findall("page"):
        previous: tuple[int, int] | None = None
        for node in page.findall("text"):
            if node.get("font") not in h3_fonts:
                previous = None
                continue
            top, left = int(node.attrib["top"]), int(node.attrib["left"])
            text = "".join(node.itertext()).strip()
            if previous and 0 < top - previous[0] <= 26 and abs(left - previous[1]) <= 3:
                headings[-1] += f" {text}"
            else:
                headings.append(text)
            previous = top, left
    return headings


def heading_key(title: str) -> str:
    title = re.sub(r"\s+VIDEO\s+\d.*$", "", title, flags=re.IGNORECASE)
    return "".join(
        char for char in unicodedata.normalize("NFKD", title).casefold()
        if char.isalnum()
    )


def records(path: Path, pdf: Path) -> Iterator[dict[str, str | int]]:
    markdown = path.read_text(encoding="utf-8-sig")
    lines = markdown.splitlines(keepends=True)
    tokens = MARKDOWN.parse(markdown)
    headings = [
        (token.map[0], tokens[index + 1].content.strip(), token.tag)
        for index, token in enumerate(tokens)
        if token.type == "heading_open" and token.level == 0 and token.map is not None
    ]
    sections = [(line, title) for line, title, tag in headings if tag == "h3"]
    if not sections:
        # Docling flattened these books' headings to H2. Match the PDF's H3s
        # against the Markdown in book order so repeated titles stay distinct.
        markdown_headings: dict[str, list[tuple[int, str]]] = defaultdict(list)
        for line, title, _ in headings:
            markdown_headings[heading_key(title)].append((line, title))
        previous_line = -1
        for title in pdf_subheadings(pdf):
            candidates = markdown_headings[heading_key(title)]
            if not candidates:
                raise ValueError(f"Could not find PDF H3 in {path.name}: {title}")
            section = next((item for item in candidates if item[0] > previous_line), candidates[0])
            candidates.remove(section)
            sections.append(section)
            previous_line = section[0]
        sections.sort()

    if not sections:
        raise ValueError(f"No H3 sections found in {path.name}")

    for index, (heading_line, title) in enumerate(sections):
        start = heading_line if index else 0
        stop = sections[index + 1][0] if index + 1 < len(sections) else len(lines)
        yield {
            "id": str(uuid5(NAMESPACE_URL, f"orthosight:shoulder:{path.name}:{heading_line + 1}")),
            "title": f"{path.name} > {title}",
            "text": "".join(lines[start:stop]).strip(),
            "source_line": start + 1,
        }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, nargs="?", default=WORKSPACE / "books_input")
    parser.add_argument("--pdf-source", type=Path, default=PDF_SOURCE)
    parser.add_argument("--root", type=Path, default=WORKSPACE)
    args = parser.parse_args()
    source: Path = args.source
    pdf_source: Path = args.pdf_source
    root: Path = args.root

    output = root / "input" / "shoulder.jsonl"
    output.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(mode="w", encoding="utf-8", dir=output.parent, delete=False) as temp:
        temporary_path = Path(temp.name)
        try:
            for book in BOOKS:
                count = 0
                for record in records(source / f"{book}.md", pdf_source / f"{book}.pdf"):
                    temp.write(json.dumps(record, ensure_ascii=False) + "\n")
                    count += 1
                print(f"{book}: {count} H3 sections")
            temp.close()
            temporary_path.replace(output)
        finally:
            temporary_path.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
