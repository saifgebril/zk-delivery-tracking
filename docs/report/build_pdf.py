"""Renders report.html + report.css to report.pdf (A4) with PyMuPDF's HTML engine."""
from pathlib import Path

import pymupdf

HERE = Path(__file__).parent
html = (HERE / "report.html").read_text(encoding="utf-8")
css = (HERE / "report.css").read_text(encoding="utf-8")

story = pymupdf.Story(html=html, user_css=css, archive=pymupdf.Archive(str(HERE)))
page_rect = pymupdf.paper_rect("a4")
content_rect = page_rect + (50, 50, -50, -50)  # ~1.8 cm margins

writer = pymupdf.DocumentWriter(str(HERE / "report.pdf"))


def place_all(s):
    # Lay a story out over as many pages as it needs; return the page count.
    more, count = True, 0
    while more:
        device = writer.begin_page(page_rect)
        more, _ = s.place(content_rect)
        s.draw(device)
        writer.end_page()
        count += 1
    return count


pages = place_all(story)
# The appendix starts on its own page and is not counted in the 4-5 page body.
appendix_html = (HERE / "appendix.html").read_text(encoding="utf-8")
appendix_pages = place_all(pymupdf.Story(html=appendix_html, user_css=css, archive=pymupdf.Archive(str(HERE))))
writer.close()

# Footer: body pages are numbered, appendix pages are labelled.
doc = pymupdf.open(str(HERE / "report.pdf"))
for i, page in enumerate(doc, start=1):
    label = f"Page {i} of {pages}" if i <= pages else "Appendix A"
    page.insert_text((page_rect.width / 2 - 15, page_rect.height - 25), label,
                     fontsize=8, color=(0.4, 0.4, 0.4))
doc.saveIncr()
doc.close()

# The HTML engine stores images uncompressed (~58 MB); a lossless re-save brings it to ~1.5 MB.
tmp = HERE / "report_tmp.pdf"
big = pymupdf.open(str(HERE / "report.pdf"))
big.set_metadata({"title": "Product Tracking System with Zero-Knowledge Delivery Confirmation", "author": "Saif Ossama Ibrahim", "subject": "CCY4103 Project 4", "creator": "", "producer": "", "keywords": ""})
big.save(str(tmp), garbage=4, deflate=True, deflate_images=True, deflate_fonts=True)
big.close()
(HERE / "report.pdf").write_bytes(tmp.read_bytes())  # overwrite in place: works even if a viewer has it open
tmp.unlink()
print(f"report.pdf written: {pages} body pages + {appendix_pages} appendix page(s)")
