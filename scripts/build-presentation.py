"""Builds docs/StockPilot-Presentation.pptx (Deliverable 19).

Speaker notes are taken from the script table in docs/19-presentation.md.
Run `npm run report` first so the diagram images exist. Requires: pip install python-pptx
"""
import re
from pathlib import Path

from PIL import Image
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.util import Inches, Pt, Emu

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
IMG = DOCS / "images"
DIA = IMG / "diagrams"

NAVY = RGBColor(0x0C, 0x16, 0x29)
BLUE = RGBColor(0x25, 0x63, 0xEB)
VIOLET = RGBColor(0x62, 0x50, 0xD6)
INK = RGBColor(0x0F, 0x17, 0x2A)
GREY = RGBColor(0x47, 0x55, 0x69)
LIGHT = RGBColor(0xF4, 0xF6, 0xFA)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
RED = RGBColor(0xA5, 0x2A, 0x2A)
GREEN = RGBColor(0x0A, 0x6B, 0x0A)
FONT = "Segoe UI"

# Speaker notes and presenters from the script table
notes, presenters = {}, {}
for line in (DOCS / "19-presentation.md").read_text(encoding="utf-8").splitlines():
    m = re.match(r"\|\s*(\d+)\s*\|\s*[^|]+\|\s*([^|]+?)\s*\|\s*\"(.+)\"\s*\|\s*$", line)
    if m:
        notes[int(m.group(1))] = m.group(3)
        presenters[int(m.group(1))] = m.group(2)

prs = Presentation()
prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)
BLANK = prs.slide_layouts[6]
W, H = prs.slide_width, prs.slide_height


def text(slide, x, y, w, h, content, size=16, color=INK, bold=False, align=PP_ALIGN.LEFT, font=FONT, anchor=MSO_ANCHOR.TOP):
    """content: str or list of str / (str, dict) runs-per-paragraph."""
    tb = slide.shapes.add_textbox(x, y, w, h)
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = anchor
    tf.margin_left = tf.margin_right = Inches(0.05)
    paras = content if isinstance(content, list) else [content]
    for i, p in enumerate(paras):
        para = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        para.alignment = align
        opts = {}
        if isinstance(p, tuple):
            p, opts = p
        run = para.add_run()
        run.text = p
        run.font.name = opts.get("font", font)
        run.font.size = Pt(opts.get("size", size))
        run.font.bold = opts.get("bold", bold)
        run.font.color.rgb = opts.get("color", color)
        para.space_after = Pt(opts.get("space", 6))
    return tb


def rect(slide, x, y, w, h, fill, line=None, shape=MSO_SHAPE.RECTANGLE):
    s = slide.shapes.add_shape(shape, x, y, w, h)
    s.fill.solid()
    s.fill.fore_color.rgb = fill
    if line:
        s.line.color.rgb = line
        s.line.width = Pt(1)
    else:
        s.line.fill.background()
    s.shadow.inherit = False
    return s


def picture(slide, path, x, y, w, h, crop_tall=False, border=True):
    """Fit image in the box (centered). crop_tall: crop the bottom of tall screenshots to fill the box."""
    iw, ih = Image.open(path).size
    box_ratio, img_ratio = w / h, iw / ih
    if crop_tall and img_ratio < box_ratio:
        pic = slide.shapes.add_picture(str(path), x, y, width=w)
        keep = (iw / box_ratio) / ih
        pic.crop_bottom = 1 - keep
        pic.height = h
    else:
        if img_ratio > box_ratio:
            pw, ph = w, int(w / img_ratio)
        else:
            pw, ph = int(h * img_ratio), h
        pic = slide.shapes.add_picture(str(path), x + (w - pw) // 2, y + (h - ph) // 2, pw, ph)
    if border:
        pic.line.color.rgb = RGBColor(0xE4, 0xE8, 0xEF)
        pic.line.width = Pt(0.75)
    return pic


def base(n, title, kicker):
    s = prs.slides.add_slide(BLANK)
    rect(s, 0, 0, W, H, WHITE)
    rect(s, 0, 0, Inches(0.18), H, BLUE)
    text(s, Inches(0.55), Inches(0.35), Inches(9), Inches(0.35), kicker.upper(), size=12, color=BLUE, bold=True)
    text(s, Inches(0.55), Inches(0.65), Inches(12.2), Inches(0.8), title, size=30, bold=True, color=NAVY)
    text(s, Inches(0.55), Inches(7.02), Inches(8), Inches(0.3), f"StockPilot · Agentic AI-assisted Inventory Management", size=10, color=GREY)
    text(s, Inches(9.3), Inches(7.02), Inches(3.6), Inches(0.3), f"Presenter: {presenters.get(n, '')}   ·   {n}", size=10, color=GREY, align=PP_ALIGN.RIGHT)
    if n in notes:
        s.notes_slide.notes_text_frame.text = f"[{presenters[n]}] {notes[n]}"
    return s


def bullets(slide, x, y, w, h, items, size=17):
    paras = []
    for it in items:
        if isinstance(it, tuple):
            paras.append(it)
        else:
            paras.append(("•  " + it, {"size": size, "space": 10}))
    return text(slide, x, y, w, h, paras, size=size)


# 1 — Title
s = prs.slides.add_slide(BLANK)
rect(s, 0, 0, W, H, NAVY)
rect(s, 0, Inches(5.9), W, Inches(0.06), BLUE)
mark = rect(s, Inches(0.9), Inches(1.3), Inches(0.7), Inches(0.7), BLUE, shape=MSO_SHAPE.ROUNDED_RECTANGLE)
text(s, Inches(1.8), Inches(1.33), Inches(6), Inches(0.7), "StockPilot", size=30, bold=True, color=WHITE)
text(s, Inches(0.9), Inches(2.5), Inches(11.5), Inches(1.6), "Agentic AI-assisted Inventory Management System", size=44, bold=True, color=WHITE)
text(s, Inches(0.9), Inches(4.15), Inches(11), Inches(1), "Automating store inventory from purchase request to put-away — the AI agent does the work, people stay in control",
     size=20, color=RGBColor(0xC4, 0xCE, 0xE2))
text(s, Inches(0.9), Inches(6.2), Inches(11.5), Inches(0.5), "Team: Aryan Prasad Hegde  ·  Prashanth Gopinath  ·  Dinah Talatu Matankari  ·  Smitha Rajappa        Summer 2026 project",
     size=16, color=RGBColor(0x9F, 0xB0, 0xCC))
s.notes_slide.notes_text_frame.text = f"[{presenters.get(1, 'Aryan Prasad Hegde')}] {notes.get(1, '')}"

# 2 — Context
s = base(2, "Context: the store manager owns inventory end-to-end", "Deliverable 1 · Context")
bullets(s, Inches(0.55), Inches(1.55), Inches(12), Inches(1.3), [
    "Large retail chain · thousands of SKUs · goal: never out of stock, never over-stocked",
    "Store manager responsible from raising the purchase request to physically storing received goods",
])
steps = ["Monitor stock", "Decide needs", "Raise & approve request", "Place PO", "Track order", "Receive items", "Assign storage", "Confirm storage", "Update inventory"]
bw, gap, top = Inches(1.32), Inches(0.08), Inches(3.2)
for i, st in enumerate(steps):
    x = Inches(0.55) + i * (bw + gap)
    b = rect(s, x, top, bw, Inches(1.25), LIGHT if i not in (2, 5, 7) else RGBColor(0xEE, 0xF4, 0xFF), line=RGBColor(0xCF, 0xD6, 0xE2), shape=MSO_SHAPE.ROUNDED_RECTANGLE)
    text(s, x, top + Inches(0.12), bw, Inches(0.4), f"P{i + 1}", size=13, bold=True, color=BLUE, align=PP_ALIGN.CENTER)
    text(s, x, top + Inches(0.48), bw, Inches(0.75), st, size=14, bold=True, color=NAVY, align=PP_ALIGN.CENTER)
text(s, Inches(0.55), Inches(4.75), Inches(12), Inches(1.6), [
    ("Data used: product master · supplier master & lead times · inventory by location · 30-day sales · storage locations & capacity · purchase requests & orders · supplier messages · stock transactions", {"size": 15, "color": GREY}),
    ("Research done with Gen AI (Claude / Copilot) — prompts listed in Deliverable 1", {"size": 15, "color": GREY, "bold": True}),
])

# 3 — Problem
s = base(3, "Problem: manual, reactive, error-prone", "Deliverable 2 · Systems proposal")
bullets(s, Inches(0.55), Inches(1.6), Inches(6.6), Inches(5), [
    "Low stock noticed late — empty shelves, lost sales",
    "Order quantities are guesswork — stock-outs or excess",
    "Purchase orders typed by hand, supplier emails sit in an inbox",
    "Delays discovered only when goods don't arrive",
    "Short / damaged deliveries not recorded or claimed",
    "Goods stored wherever there's space; records updated in batches",
], size=17)
for i, (big, small) in enumerate([("≈ 50%", "fewer stock-outs"), ("< 5 min", "to approve an order (was up to 1 h)"), ("100%", "of shortages claimed from suppliers"), ("Same day", "alert for supplier delays")]):
    y = Inches(1.6) + i * Inches(1.27)
    rect(s, Inches(7.6), y, Inches(5.2), Inches(1.1), RGBColor(0xEE, 0xF4, 0xFF), shape=MSO_SHAPE.ROUNDED_RECTANGLE)
    text(s, Inches(7.8), y + Inches(0.12), Inches(1.9), Inches(0.9), big, size=26, bold=True, color=BLUE, anchor=MSO_ANCHOR.MIDDLE)
    text(s, Inches(9.75), y + Inches(0.12), Inches(3), Inches(0.9), small, size=15, color=NAVY, anchor=MSO_ANCHOR.MIDDLE)

# 4 — BPMN
s = base(4, "To-be process (BPMN 2.0): Replenish-to-Store", "Deliverable 3 · Business process model")
picture(s, DIA / "bpmn-replenish-to-store.png", Inches(0.45), Inches(1.5), Inches(12.45), Inches(5.0), border=False)
text(s, Inches(0.55), Inches(6.5), Inches(12), Inches(0.4), "Lanes: AI Agent · Store Manager · Inventory System · Warehouse Staff · Supplier pool via message flows. The only human gateway before money is spent: Approve?", size=13, color=GREY)

# 5 — Context diagram & use cases
s = base(5, "System context and use cases", "Deliverables 4 & 5")
picture(s, DIA / "04-context-diagram-1.png", Inches(0.45), Inches(1.5), Inches(6.2), Inches(5.3))
picture(s, DIA / "05-use-cases-1.png", Inches(6.85), Inches(1.5), Inches(6.0), Inches(5.3))

# 6 — Data & class model
s = base(6, "Data dictionary → class diagram", "Deliverables 6, 7 & 9")
text(s, Inches(0.55), Inches(1.55), Inches(5.6), Inches(4.4), [
    ("Data-structure notation (excerpt)", {"size": 15, "bold": True, "color": NAVY}),
    ("PURCHASE ORDER = @PO ID + Supplier ID + Order Date\n  + Expected Delivery + PO Status + Total Amount\n  + Delay Flag + (AI Summary) + (PO Email)\n  + 1{PO Line}n + {Order Event}\n\nPO Status = [\"Sent\" | \"Confirmed\" | \"In Transit\"\n  | \"Delivered\" | \"Received\" | \"Completed\"\n  | \"Cancelled\"]", {"size": 13, "font": "Consolas", "color": INK}),
    ("13 classes · 24 user stories with Given/When/Then acceptance criteria", {"size": 14, "color": GREY, "bold": True}),
])
picture(s, DIA / "07-class-diagram-1.png", Inches(6.3), Inches(1.5), Inches(6.6), Inches(5.35))

# 7 — What the AI does
s = base(7, "Maximum use of the LLM: 10 of 15 activities are agentic", "Deliverable 10 · Agentic AI vs. in-house")
rows = [("AI Agent (autonomous)", VIOLET, ["Monitor stock after every sale and hourly", "Choose products & quantities, explain why", "Create / update the draft purchase request", "Write & send purchase-order emails", "Read supplier emails → status, ETA, delay", "Summarize orders, flag risk", "Draft discrepancy claims", "Recommend storage locations"]),
        ("People", GREEN, ["Store manager approves spend", "Staff count delivered goods", "Staff scan & confirm put-away"]),
        ("In-house system", BLUE, ["System of record (database)", "Create POs, post stock atomically", "Validate every AI answer (guardrails)", "Login, roles, audit trail, scheduler"])]
x = Inches(0.55)
for (head, col, items), wdt in zip(rows, [Inches(4.9), Inches(3.4), Inches(3.9)]):
    rect(s, x, Inches(1.55), wdt, Inches(0.55), col, shape=MSO_SHAPE.ROUNDED_RECTANGLE)
    text(s, x, Inches(1.58), wdt, Inches(0.5), head, size=16, bold=True, color=WHITE, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
    bullets(s, x, Inches(2.25), wdt, Inches(4.5), items, size=15)
    x += wdt + Inches(0.15)

# 8 — Prompts
s = base(8, "Prompts: one role, facts as JSON, hard rules, JSON out", "Deliverable 10 · Agentic AI prompts")
text(s, Inches(0.55), Inches(1.55), Inches(7.4), Inches(5.3), [
    ("Supplier-message agent (system prompt, abridged)", {"size": 14, "bold": True, "color": NAVY}),
    ("You are the order-tracking agent of a retail store. Read a\nfree-text message from a supplier about one purchase order\nand extract structured facts.\n- status: \"Confirmed\" | \"In Transit\" | \"Delivered\" | null\n- expected_delivery: YYYY-MM-DD, resolving relative dates\n- delayed: true if a delay or later date is reported\n- summary: one sentence for the store manager\nRespond ONLY with JSON.", {"size": 13, "font": "Consolas"}),
    ("Input: \"…shipment is delayed — new delivery date is in 2 days.\"", {"size": 13, "color": GREY}),
    ("Output: {\"status\": null, \"expected_delivery\": \"2026-10-28\", \"delayed\": true, …}", {"size": 13, "font": "Consolas", "color": VIOLET}),
])
bullets(s, Inches(8.2), Inches(1.6), Inches(4.7), Inches(5), [
    "6 task prompts + master Copilot agent instructions",
    "Numbers computed by tools — no arithmetic hallucination",
    "Rules in the prompt are also enforced in code",
    "Every run logged; rules-engine fallback if the LLM is down",
], size=16)

# 9 — In-house design
s = base(9, "In-house system: architecture and major sequence", "Deliverables 11 & 12")
picture(s, DIA / "11-in-house-system-1.png", Inches(0.45), Inches(1.45), Inches(12.45), Inches(2.75))
text(s, Inches(0.55), Inches(4.3), Inches(12), Inches(0.4), "Sequence — Approve purchase request & place orders (full diagram in report, D12)", size=15, bold=True, color=NAVY)
seq_steps = ["Manager opens cart → API authenticates, checks role", "Edits validated: cart is Draft, quantity 1–100,000",
             "Approve → confirm dialog → approveCart(cartId, user)", "ONE transaction: a PO per supplier, lines, events, cart Approved",
             "For each PO: AIAgent.draftSupplierEmail → LLM → {subject, body}", "System checks email has PO number + every SKU, else template",
             "Email saved on PO and sent to supplier (simulated)", "UI shows created POs and opens Order Tracking"]
text(s, Inches(0.55), Inches(4.75), Inches(6.1), Inches(2.2), [(f"{i + 1}. {t}", {"size": 14, "space": 4}) for i, t in enumerate(seq_steps[:4])])
text(s, Inches(6.8), Inches(4.75), Inches(6.1), Inches(2.2), [(f"{i + 5}. {t}", {"size": 14, "space": 4}) for i, t in enumerate(seq_steps[4:])])

# 10 — Database, class, contracts
s = base(10, "Database, complete class diagram, method contracts", "Deliverables 14, 15 & 16")
picture(s, DIA / "14-database-design-1.png", Inches(0.45), Inches(1.5), Inches(6.6), Inches(3.6))
text(s, Inches(0.55), Inches(5.2), Inches(6.5), Inches(1.7), [
    ("13 tables · PK/FK · CHECK constraints (quantities ≥ 0, valid statuses, zone = storage type)", {"size": 14, "color": GREY}),
    ("Contracts + Structured English for: autoMonitor · approveCart · processSupplierMessage · receiveOrder · confirmStorage", {"size": 14, "color": NAVY, "bold": True}),
])
text(s, Inches(7.3), Inches(1.55), Inches(5.6), Inches(5.3), [
    ("confirmStorage — Structured English (excerpt)", {"size": 14, "bold": True, "color": NAVY}),
    ("IF scannedSku ≠ line.sku THEN RAISE\n   \"barcode does not match\"\nIF location.type ≠ product.storageType\n   THEN RAISE \"wrong zone\"\nIF qty > location.freeCapacity\n   THEN RAISE \"insufficient space\"\nBEGIN TRANSACTION\n   inventory(product, location) += qty\n   INSERT receipt transaction\n   mark line stored, log event\nCOMMIT\nIF all lines stored THEN PO = Completed", {"size": 13, "font": "Consolas"}),
])

# 11 — Demo manager
s = base(11, "Prototype: the agent drafts, the manager approves", "Deliverable 17 · Built with vibe coding (Claude Code)")
picture(s, IMG / "02-dashboard.png", Inches(0.45), Inches(1.5), Inches(6.2), Inches(5.35), crop_tall=True)
picture(s, IMG / "04-cart.png", Inches(6.85), Inches(1.5), Inches(6.0), Inches(5.35), crop_tall=True)

# 12 — Demo supplier & warehouse
s = base(12, "Prototype: supplier emails, receiving, put-away", "Deliverable 17")
picture(s, IMG / "06-order-supplier-message.png", Inches(0.45), Inches(1.5), Inches(6.2), Inches(5.35), crop_tall=True)
picture(s, IMG / "08-putaway.png", Inches(6.85), Inches(1.5), Inches(6.0), Inches(5.35), crop_tall=True)

# 13 — Results
s = base(13, "Results: whole process automated and tested", "Deliverables 17, 18 & 20")
checks = ["Monitor stock (after sale + hourly)", "AI cart with reasons", "Review, edit, approve", "PO per supplier + AI email", "AI reads supplier emails, flags delays",
          "Receiving + AI discrepancy claim", "AI storage recommendation", "Barcode-checked put-away", "Instant inventory update"]
text(s, Inches(0.55), Inches(1.55), Inches(6.2), Inches(5.2), [(f"✔  {c}", {"size": 16, "color": GREEN, "space": 8}) for c in checks] +
     [("Automated end-to-end test passes, incl. wrong password, wrong role, invalid quantity, wrong barcode", {"size": 13, "color": GREY})])
for i, (big, small) in enumerate([("3 phases", "Analysis → Design → Build, 20 deliverables"), ("6 tasks", "performed by the AI agent"), ("0 orders", "placed without manager approval"), ("1-click", "rules fallback keeps store running if LLM is down")]):
    y = Inches(1.6) + i * Inches(1.27)
    rect(s, Inches(7.3), y, Inches(5.5), Inches(1.1), RGBColor(0xF3, 0xF1, 0xFD), shape=MSO_SHAPE.ROUNDED_RECTANGLE)
    text(s, Inches(7.5), y + Inches(0.1), Inches(1.9), Inches(0.9), big, size=24, bold=True, color=VIOLET, anchor=MSO_ANCHOR.MIDDLE)
    text(s, Inches(9.45), y + Inches(0.1), Inches(3.3), Inches(0.9), small, size=15, color=NAVY, anchor=MSO_ANCHOR.MIDDLE)

# 14 — Close
s = prs.slides.add_slide(BLANK)
rect(s, 0, 0, W, H, NAVY)
text(s, Inches(0.9), Inches(1.6), Inches(11.5), Inches(1.2), "The agent does the routine work.\nPeople keep control.", size=40, bold=True, color=WHITE)
text(s, Inches(0.9), Inches(3.6), Inches(11.5), Inches(1.6), [
    ("Recommendation: 4-week pilot in one store — measure stock-outs, inventory level and manager time.", {"size": 20, "color": RGBColor(0xC4, 0xCE, 0xE2)}),
    ("Then: connect supplier email / EDI and barcode scanners, roll out to more stores.", {"size": 20, "color": RGBColor(0xC4, 0xCE, 0xE2)}),
])
text(s, Inches(0.9), Inches(5.6), Inches(11.5), Inches(0.8), "Thank you — questions?", size=30, bold=True, color=RGBColor(0x93, 0xB4, 0xFF))
s.notes_slide.notes_text_frame.text = f"[{presenters.get(14, 'Smitha Rajappa')}] {notes.get(14, '')}"

out = DOCS / "StockPilot-Presentation.pptx"
prs.save(out)
print(f"Wrote {out.relative_to(ROOT)} ({len(prs.slides)} slides, {len(notes)} speaker notes).")
