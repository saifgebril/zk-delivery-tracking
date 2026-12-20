"""Builds ProductTracking_Presentation.pptx (16:9, dark theme, speaker notes).

Run from anywhere:  python docs/slides/build_slides.py
Needs only python-pptx.
"""
from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.dml import MSO_LINE
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Inches, Pt

HERE = Path(__file__).resolve().parent
ASSETS = HERE / "assets"
OUT = HERE / "ProductTracking_Presentation.pptx"

# Palette (matches the dApp)
BG = "0f1420"
CARD = "1b2233"
CARD_LINE = "2c3654"
BLUE = "6b8cff"
GREEN = "3ecf8e"
AMBER = "f5b942"
AMBER_BG = "3a2e12"
RED = "ff6b6b"
RED_BG = "3a1a1f"
WHITE = "f1f4fb"
MUTED = "a9b3cc"
SANS = "Segoe UI"
MONO = "Consolas"


def rgb(h):
    return RGBColor.from_string(h.upper())


prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)
BLANK = prs.slide_layouts[6]


def new_slide(title=None, notes=""):
    s = prs.slides.add_slide(BLANK)
    s.background.fill.solid()
    s.background.fill.fore_color.rgb = rgb(BG)
    if title:
        bar = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.5), Inches(0.42), Inches(0.09), Inches(0.72))
        fill(bar, BLUE)
        text(s, 0.75, 0.3, 11.9, 0.95, [[(title, 36, WHITE, True)]], anchor="m")
    s.notes_slide.notes_text_frame.text = notes
    return s


def fill(shape, color, line=None, line_w=1.0, dash=False):
    shape.fill.solid()
    shape.fill.fore_color.rgb = rgb(color)
    if line:
        shape.line.color.rgb = rgb(line)
        shape.line.width = Pt(line_w)
        if dash:
            shape.line.dash_style = MSO_LINE.DASH
    else:
        shape.line.fill.background()
    shape.shadow.inherit = False


def box(s, x, y, w, h, color=CARD, line=CARD_LINE, radius=0.08, dash=False, shape=None):
    shp = s.shapes.add_shape(shape or MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h))
    if shape is None:
        shp.adjustments[0] = radius
    fill(shp, color, line, dash=dash)
    return shp


def _bullet(p, color):
    pPr = p._p.get_or_add_pPr()
    pPr.set("marL", "342900")
    pPr.set("indent", "-342900")
    for tag in ("a:buClr", "a:buChar"):
        for old in pPr.findall(qn(tag)):
            pPr.remove(old)
    clr = pPr.makeelement(qn("a:buClr"), {})
    srgb = clr.makeelement(qn("a:srgbClr"), {"val": color.upper()})
    clr.append(srgb)
    pPr.append(clr)
    pPr.append(pPr.makeelement(qn("a:buChar"), {"char": "•"}))


def text(s, x, y, w, h, paras, align="l", anchor="t", bullets=False, bullet_color=BLUE,
         space_after=6, margin=0.05, fill_color=None):
    """paras: list of paragraphs; a paragraph is a list of runs (text, size, color, bold[, font])."""
    tb = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = Inches(margin)
    tf.margin_top = tf.margin_bottom = Inches(0.03)
    tf.vertical_anchor = {"t": MSO_ANCHOR.TOP, "m": MSO_ANCHOR.MIDDLE, "b": MSO_ANCHOR.BOTTOM}[anchor]
    for i, runs in enumerate(paras):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = {"l": PP_ALIGN.LEFT, "c": PP_ALIGN.CENTER, "r": PP_ALIGN.RIGHT}[align]
        p.space_after = Pt(space_after)
        if bullets:
            _bullet(p, bullet_color)
        for run in runs:
            t, size, color, bold = run[:4]
            r = p.add_run()
            r.text = t
            r.font.size = Pt(size)
            r.font.bold = bold
            r.font.color.rgb = rgb(color)
            r.font.name = run[4] if len(run) > 4 else SANS
    return tb


def bullets(s, x, y, w, h, items, size=20, color=WHITE, bullet_color=BLUE, space_after=8):
    return text(s, x, y, w, h, [[(t, size, color, False)] for t in items],
                bullets=True, bullet_color=bullet_color, space_after=space_after)


def todo(s, x, y, w, h, msg, size=18):
    b = box(s, x, y, w, h, AMBER_BG, AMBER, radius=0.12)
    tf = b.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    tf.margin_left = tf.margin_right = Inches(0.12)
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.CENTER
    r = p.add_run()
    r.text = msg
    r.font.size = Pt(size)
    r.font.bold = True
    r.font.color.rgb = rgb(AMBER)
    r.font.name = SANS
    return b


def label_box(s, x, y, w, h, paras, color=CARD, line=CARD_LINE, align="c", anchor="m"):
    """Shape that carries its own text (keeps text inside the shape bounds)."""
    b = box(s, x, y, w, h, color, line)
    tf = b.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = {"t": MSO_ANCHOR.TOP, "m": MSO_ANCHOR.MIDDLE}[anchor]
    tf.margin_left = tf.margin_right = Inches(0.1)
    tf.margin_top = tf.margin_bottom = Inches(0.05)
    for i, runs in enumerate(paras):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = {"l": PP_ALIGN.LEFT, "c": PP_ALIGN.CENTER}[align]
        p.space_after = Pt(2)
        for run in runs:
            t, size, c, bold = run[:4]
            r = p.add_run()
            r.text = t
            r.font.size = Pt(size)
            r.font.bold = bold
            r.font.color.rgb = rgb(c)
            r.font.name = run[4] if len(run) > 4 else SANS
    return b


def arrow(s, x, y, w, h, color=BLUE):
    a = s.shapes.add_shape(MSO_SHAPE.RIGHT_ARROW, Inches(x), Inches(y), Inches(w), Inches(h))
    fill(a, color)
    return a


def pill(s, x, y, w, h, msg, color, bg, size=18):
    b = box(s, x, y, w, h, bg, color, radius=0.5)
    tf = b.text_frame
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    tf.margin_left = tf.margin_right = Inches(0.05)
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.CENTER
    r = p.add_run()
    r.text = msg
    r.font.size = Pt(size)
    r.font.bold = True
    r.font.color.rgb = rgb(color)
    r.font.name = SANS
    return b


def picture_cropped(s, name, box_px, x, y, w):
    """Place a screenshot cropped to box_px = (left, top, right, bottom) in source pixels."""
    from PIL import Image
    path = ASSETS / name
    iw, ih = Image.open(path).size
    l, t, r, b = box_px
    pic = s.shapes.add_picture(str(path), Inches(x), Inches(y), width=Inches(w))
    pic.crop_left, pic.crop_right = l / iw, (iw - r) / iw
    pic.crop_top, pic.crop_bottom = t / ih, (ih - b) / ih
    h = w * (b - t) / (r - l)
    pic.width, pic.height = Inches(w), Inches(h)
    pic.line.color.rgb = rgb(CARD_LINE)
    pic.line.width = Pt(1)
    return h


# ---------------------------------------------------------------- slide 1
s = new_slide(notes=(
    "Good morning. My project is a Product Tracking System. It's a smart contract that moves a product from Created to Shipped to Delivered, and logs every change on the blockchain. I added two extras: the buyer confirms delivery with a zero-knowledge proof, and there's a web app that works with MetaMask."))
text(s, 0.9, 1.5, 11.5, 1.3, [[("Product Tracking System", 54, WHITE, True)]], anchor="m")
text(s, 0.9, 2.85, 11.5, 1.2,
     [[("A blockchain product lifecycle with zero-knowledge delivery confirmation", 28, BLUE, False)]])
text(s, 0.9, 4.15, 11.5, 0.6, [[("CCY4103 Blockchain and Applications  |  Project 4", 22, MUTED, False)]])
text(s, 0.9, 5.0, 11.5, 0.75, [[("Saif Ossama Ibrahim  |  231006443", 24, WHITE, True)]], anchor="m")
for i, (t, c) in enumerate([("Solidity", BLUE), ("Circom + Groth16", GREEN), ("React + ethers", AMBER)]):
    pill(s, 0.9 + i * 3.0, 6.2, 2.75, 0.6, t, c, CARD, 18)

# ---------------------------------------------------------------- slide 2
s = new_slide("The problem, and why blockchain", notes=(
    "A product passes through the seller, a courier and the buyer, and each one keeps their own records, which can be changed or argued about. A blockchain gives one shared history that nobody can rewrite, with the rules enforced by code. But the hard question is: who can say 'delivered', and how do we know the buyer really got the box? That's what my ZK part solves."))
box(s, 0.5, 1.5, 6.0, 4.1)
text(s, 0.75, 1.62, 5.5, 0.6, [[("The problem", 26, AMBER, True)]])
bullets(s, 0.75, 2.3, 5.5, 3.3, [
    "Seller, courier and buyer each keep their own records",
    "Records can be edited or disputed",
    "No shared, trusted history",
    "\"Delivered\" is easy to claim, hard to prove",
], bullet_color=AMBER)
box(s, 6.83, 1.5, 6.0, 4.1)
text(s, 7.08, 1.62, 5.5, 0.6, [[("Why blockchain", 26, GREEN, True)]])
bullets(s, 7.08, 2.3, 5.5, 3.3, [
    "Append-only history: every change is an event",
    "Rules enforced by contract code, not by trust",
    "Anyone can verify, nobody can rewrite",
], bullet_color=GREEN)
label_box(s, 0.5, 5.85, 12.33, 1.1, [[
    ("Delivery-confirmation problem: ", 22, AMBER, True),
    ("who may say \"delivered\", and how do we know the buyer really holds the box?", 22, WHITE, False)]],
    color=CARD, line=AMBER)

# ---------------------------------------------------------------- slide 4
s = new_slide("State machine and the one transition rule", notes=(
    'A product can only move one step forward. The seller ships it, and the buyer confirms with a proof. All the checking is in one function, _advance, with one rule: the new status must be the current one plus one. That blocks going back, skipping a step, and repeating one.'))
sx = [0.5, 5.37, 10.23]
for i, (n, c, who) in enumerate([("Created", BLUE, "0"), ("Shipped", AMBER, "1"), ("Delivered", GREEN, "2")]):
    label_box(s, sx[i], 1.5, 2.6, 1.3, [[(n, 28, c, True)], [("status = " + who, 18, MUTED, False)]],
              color=CARD, line=c)
for i, (a, b2) in enumerate([("shipProduct", "(seller)"), ("confirmDelivery", "(buyer + proof)")]):
    ax = sx[i] + 2.6
    text(s, ax, 1.42, 2.27, 0.8, [[(a, 18, WHITE, True)], [(b2, 18, MUTED, False)]], align="c", space_after=0)
    arrow(s, ax + 0.2, 2.2, 1.87, 0.5, BLUE)
label_box(s, 0.5, 3.25, 12.33, 1.0, [[
    ("require( uint8(new) == uint8(current) + 1 )", 26, WHITE, True, MONO)]], color="131a2b", line=BLUE)
text(s, 0.5, 4.38, 12.3, 0.5, [[("Blocked transitions (revert):", 20, RED, True)]])
for i, (t, sub) in enumerate([("Delivered -> Shipped", "backward"), ("Created -> Delivered", "skipping a stage"),
                              ("Shipped -> Shipped", "repeating a stage")]):
    x = 0.5 + i * 4.2
    label_box(s, x, 4.95, 3.93, 1.15, [[(t, 22, WHITE, True)], [(sub, 18, MUTED, False)]],
              color=RED_BG, line=RED)
    pill(s, x + 3.43, 4.68, 0.45, 0.45, "X", RED, BG, 16)
text(s, 0.5, 6.3, 12.3, 0.6, [[("One check inside _advance covers all three.", 20, MUTED, False)]], align="c")

# ---------------------------------------------------------------- slide 5
s = new_slide("Zero-knowledge delivery code", notes=(
    "Why not just put a code in the box and have the buyer send it? Because everything on a blockchain is public, so anyone could copy the code and confirm first. Instead, when the product is created, we only store the Poseidon hash of a secret, called the commitment. The secret goes in the box as a QR code. The buyer's browser then makes a proof that says 'I know the secret' without showing it, and the Verifier contract checks it."))
nodes = [
    ("Seller", "makes secret, stores Poseidon(secret) on-chain", BLUE),
    ("QR in the box", "secret printed, never on-chain", AMBER),
    ("Buyer browser", "builds the proof locally", GREEN),
    ("Contract", "confirmDelivery(id, proof)", BLUE),
    ("Verifier", "checks the proof, true or false", GREEN),
]
nw, gap = 2.15, 0.395
for i, (n, d, c) in enumerate(nodes):
    x = 0.5 + i * (nw + gap)
    label_box(s, x, 1.5, nw, 2.2, [[(n, 22, c, True)], [(d, 18, WHITE, False)]], color=CARD, line=c)
    if i < 4:
        arrow(s, x + nw + 0.04, 2.35, gap - 0.08, 0.4, MUTED)
box(s, 0.5, 4.05, 6.0, 2.4)
text(s, 0.7, 4.12, 5.6, 0.55, [[("Why not just send the secret?", 24, RED, True)]])
bullets(s, 0.7, 4.75, 5.6, 2.1, [
    "Everything on a blockchain is public",
    "Anyone could copy it and confirm first",
], size=20, bullet_color=RED)
box(s, 6.83, 4.05, 6.0, 2.4)
text(s, 7.03, 4.12, 5.6, 0.55, [[("Commit, then prove", 24, GREEN, True)]])
bullets(s, 7.03, 4.75, 5.6, 2.1, [
    "commitment = Poseidon(secret)",
    "Proof: \"I know the secret\"",
    "Secret is never revealed",
], size=20, bullet_color=GREEN)

# ---------------------------------------------------------------- slide 8
s = new_slide("Testing", notes=(
    "Thirteen Hardhat tests all pass: the normal flow, bad inputs, edge cases like shipping twice, and the ZK attacks. I also ran six manual tests in Remix VM, all passing. On the right, the buyer's valid proof works, and the seller sending the same proof gets 'Not the buyer'."))
stats = [("13 / 13", "Hardhat tests pass", GREEN), ("417", "circuit constraints", BLUE),
         ("~253.5k", "gas for confirmDelivery", AMBER)]
for i, (big, small, c) in enumerate(stats):
    label_box(s, 0.5 + i * 4.19, 1.5, 3.95, 1.75, [[(big, 44, c, True)], [(small, 20, WHITE, False)]],
              color=CARD, line=c)
box(s, 0.5, 3.5, 6.0, 3.4)
text(s, 0.7, 3.57, 5.6, 0.55, [[("What the tests cover", 24, BLUE, True)]])
bullets(s, 0.7, 4.2, 5.6, 2.7, [
    "Valid: full lifecycle with a real proof",
    "Invalid: strangers, bad inputs",
    "Edge: ship twice, unknown id",
    "ZK attacks: wrong secret, copied proof, replay",
], size=19, space_after=6)
box(s, 6.83, 3.5, 6.0, 3.4)
text(s, 7.03, 3.57, 5.6, 0.55, [[("Remix VM: 6 / 6 manual tests pass", 24, AMBER, True)]])
text(s, 7.03, 4.1, 5.6, 0.35, [[("Buyer confirms with a valid proof", 15, GREEN, True)]])
h1 = picture_cropped(s, "remix_valid.png", (470, 625, 1200, 740), 7.03, 4.45, 5.6)
text(s, 7.03, 4.55 + h1, 5.6, 0.35, [[("Seller submits the same proof", 15, RED, True)]])
picture_cropped(s, "remix_seller.png", (470, 422, 1200, 521), 7.03, 4.9 + h1, 5.6)

# ---------------------------------------------------------------- slide 10
s = new_slide("Live demo and questions", notes=(
    "Now the live demo on Sepolia. The seller creates a product, downloads the QR code and ships it. Then I switch to the buyer, upload the QR code, the browser makes the proof, and the product becomes Delivered. The contract address is on the slide. Thank you, I'm happy to take questions."))
text(s, 0.9, 1.4, 11.5, 1.1, [[("Thank you", 54, WHITE, True)]], anchor="m")
text(s, 0.9, 2.55, 11.5, 0.6, [[("Live demo: create, ship, confirm with a proof", 26, BLUE, False)]])
text(s, 0.9, 3.5, 11.5, 0.5, [[("Sepolia contract address", 20, MUTED, False)]])
text(s, 0.9, 4.0, 11.5, 0.6, [[("0xca8500286674f6130c32A5CaA047b5730a1BB99e", 26, WHITE, True)]])
text(s, 0.9, 4.75, 11.5, 0.5, [[("sepolia.etherscan.io/address/0xca8500286674f6130c32A5CaA047b5730a1BB99e", 18, BLUE, False)]])
text(s, 0.9, 5.3, 11.5, 0.5, [[("Product #1 delivered with a ZK proof: tx 0x612ce5ae...cbe1", 18, MUTED, False)]])
text(s, 0.9, 5.85, 8.0, 0.4, [[("Deployed in Remix: Groth16Verifier, then ProductTracking(verifier address)", 15, GREEN, True)]])
picture_cropped(s, "remix_deploy.png", (470, 800, 1900, 905), 0.9, 6.3, 8.0)
text(s, 9.6, 5.9, 3.2, 0.9, [[("Questions?", 32, GREEN, True)]], anchor="m")

# ---------------------------------------------------------------- backup: security (only if asked)
s = new_slide("Backup: attacks it stops", notes=(
    "Backup slide, only if asked about security."))
bullets(s, 0.75, 1.6, 12.0, 4.2, [
    "Copied proof: only works for the buyer's address",
    "Replay: already Delivered, call reverts",
    "Other product: productId is in the proof",
    "Seller fakes delivery: only the buyer can confirm",
], size=24, bullet_color=GREEN, space_after=14)
text(s, 0.75, 5.9, 12.0, 0.6, [[("Limitation: ", 20, AMBER, True),
    ("trusted setup made locally. Production: multi-party ceremony", 20, MUTED, False)]])

cp = prs.core_properties
cp.author = cp.last_modified_by = "Saif Ossama Ibrahim"
cp.title = "Product Tracking System"
cp.comments = ""
cp.subject = "CCY4103 Project 4"
prs.save(OUT)
print("saved", OUT, "slides:", len(prs.slides))
