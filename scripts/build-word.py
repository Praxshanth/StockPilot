"""Build docs/Final-Report.docx from the Markdown deliverables (python-docx).

Mermaid blocks are replaced by the PNGs exported by `npm run report`
(docs/images/diagrams/<doc>-<n>.png). Run `npm run report` first.
"""
import re
from datetime import date
from pathlib import Path
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
TEAM = "Aryan Prasad Hegde · Prashanth Gopinath · Dinah Talatu Matankari · Smitha Rajappa"

doc = Document()
sec = doc.sections[0]
sec.left_margin = sec.right_margin = Inches(0.9)
doc.styles["Normal"].font.name = "Calibri"
doc.styles["Normal"].font.size = Pt(10.5)

INLINE = re.compile(r"(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`)")


def add_runs(p, text, size=None):
    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)  # links -> text
    for part in INLINE.split(text):
        if not part:
            continue
        if part.startswith("**") and part.endswith("**"):
            r = p.add_run(part[2:-2]); r.bold = True
        elif part.startswith("`") and part.endswith("`"):
            r = p.add_run(part[1:-1]); r.font.name = "Consolas"
        elif part.startswith("*") and part.endswith("*") and len(part) > 2:
            r = p.add_run(part[1:-1]); r.italic = True
        else:
            r = p.add_run(part)
        if size:
            r.font.size = Pt(size)


def shade(cell, color):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear"); shd.set(qn("w:color"), "auto"); shd.set(qn("w:fill"), color)
    tcPr.append(shd)


def add_table(rows):
    rows = [r for r in rows if not re.match(r"^\|[\s:|-]+\|$", r.strip())]
    cells = [[c.strip() for c in r.strip().strip("|").split("|")] for r in rows]
    n = max(len(c) for c in cells)
    t = doc.add_table(rows=len(cells), cols=n)
    t.style = "Table Grid"
    for i, row in enumerate(cells):
        for j in range(n):
            cell = t.cell(i, j)
            cell.text = ""
            p = cell.paragraphs[0]
            add_runs(p, row[j] if j < len(row) else "", size=9)
            if i == 0:
                for r in p.runs:
                    r.bold = True
                shade(cell, "E8EEF9")
    doc.add_paragraph()


def add_image(path, width=6.3):
    if path.exists():
        doc.add_picture(str(path), width=Inches(width))
        doc.paragraphs[-1].alignment = WD_ALIGN_PARAGRAPH.CENTER
    else:
        doc.add_paragraph(f"[missing image: {path.name}]")


def render(md_path):
    stem = md_path.stem
    lines = md_path.read_text(encoding="utf-8").splitlines()
    i, mermaid_n = 0, 0
    while i < len(lines):
        line = lines[i]
        if line.startswith("```"):
            lang = line[3:].strip()
            block = []
            i += 1
            while i < len(lines) and not lines[i].startswith("```"):
                block.append(lines[i]); i += 1
            i += 1
            if lang == "mermaid":
                mermaid_n += 1
                add_image(DOCS / "images" / "diagrams" / f"{stem}-{mermaid_n}.png")
            else:
                p = doc.add_paragraph()
                r = p.add_run("\n".join(block)); r.font.name = "Consolas"; r.font.size = Pt(8.5)
            continue
        if line.startswith("|"):
            tbl = []
            while i < len(lines) and lines[i].startswith("|"):
                tbl.append(lines[i]); i += 1
            add_table(tbl)
            continue
        m = re.match(r"^(#{1,6})\s+(.*)", line)
        if m:
            level = min(len(m.group(1)), 4)
            h = doc.add_heading(level=level)
            add_runs(h, m.group(2))
        elif re.match(r"^\s*!\[", line):
            m2 = re.match(r"^\s*!\[[^\]]*\]\(([^)]+)\)", line)
            if m2:
                add_image(DOCS / m2.group(1))
        elif re.match(r"^\s*[-*]\s+", line):
            p = doc.add_paragraph(style="List Bullet")
            add_runs(p, re.sub(r"^\s*[-*]\s+", "", line))
        elif re.match(r"^\s*\d+\.\s+", line):
            p = doc.add_paragraph(style="List Number")
            add_runs(p, re.sub(r"^\s*\d+\.\s+", "", line))
        elif line.startswith(">"):
            p = doc.add_paragraph()
            p.paragraph_format.left_indent = Inches(0.3)
            add_runs(p, line.lstrip("> ").strip())
            for r in p.runs:
                r.font.color.rgb = RGBColor(0x33, 0x41, 0x55)
        elif line.strip() in ("---", "***"):
            pass
        elif line.strip():
            p = doc.add_paragraph()
            add_runs(p, line.strip())
        i += 1


# Cover page
p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_before = Pt(150)
r = p.add_run("PROJECT REPORT · SUMMER 2026"); r.bold = True; r.font.color.rgb = RGBColor(0x25, 0x63, 0xEB)
p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run("Agentic AI-assisted Inventory Management System"); r.bold = True; r.font.size = Pt(26)
p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run("StockPilot — automating store inventory management from purchase request to put-away"); r.font.size = Pt(13)
p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_before = Pt(40)
p.add_run("Team: " + TEAM)
p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.add_run(date.today().strftime("%B %d, %Y"))
doc.add_page_break()

files = sorted(DOCS.glob("[0-9][0-9]*.md"))
doc.add_heading("Contents", level=1)
for f in files:
    first = f.read_text(encoding="utf-8").splitlines()[0].lstrip("# ").strip()
    doc.add_paragraph(first, style="List Number" if False else None)
doc.add_page_break()

for n, f in enumerate(files):
    render(f)
    if n < len(files) - 1:
        doc.add_page_break()

out = DOCS / "Final-Report.docx"
doc.save(out)
print(f"Wrote {out.relative_to(ROOT)} ({len(files)} deliverables).")
