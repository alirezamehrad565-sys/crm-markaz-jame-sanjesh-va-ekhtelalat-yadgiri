# پس‌پردازش docx: وصلهٔ فیلد شمارهٔ صفحه برای سازگاری WPS + حذف pgNumType خالی پوش
# الگوی references/toc.md § Page Number API (docx skill)
import re, sys, zipfile, shutil, tempfile, os

path = sys.argv[1]
tmp = tempfile.mkdtemp()
with zipfile.ZipFile(path) as z:
    z.extractall(tmp)

docp = os.path.join(tmp, "word", "document.xml")
doc = open(docp, encoding="utf-8").read()

# ۱) حذف pgNumType خالی (پوش)
doc = doc.replace("<w:pgNumType/>", "")

# ۲) نگاشت هر sectPr به قالب شمارهٔ صفحه‌اش و فوترش
sect_blocks = re.findall(r"<w:sectPr[^>]*>.*?</w:sectPr>", doc, re.S)
rels = open(os.path.join(tmp, "word", "_rels", "document.xml.rels"), encoding="utf-8").read()
rid_to_target = dict(re.findall(r'Id="([^"]+)"[^>]*Target="([^"]+)"', rels))

plan = []  # (footer_file, fmt)
for blk in sect_blocks:
    fmt = None
    m = re.search(r'<w:pgNumType[^>]*w:fmt="([^"]+)"', blk)
    if m:
        fmt = m.group(1)
    for rid in re.findall(r'<w:footerReference[^>]*r:id="([^"]+)"', blk):
        target = rid_to_target.get(rid, "")
        if target and fmt:
            plan.append((os.path.basename(target), fmt))

open(docp, "w", encoding="utf-8").write(doc)

for fname, fmt in plan:
    fp = os.path.join(tmp, "word", fname)
    if not os.path.exists(fp):
        continue
    xml = open(fp, encoding="utf-8").read()
    switch = "ROMAN" if "oman" in fmt else "arabic"
    xml2 = re.sub(
        r"(<w:instrText[^>]*>)\s*PAGE\s*(</w:instrText>)",
        r"\1 PAGE \\* " + switch + r" \\* MERGEFORMAT \2",
        xml,
    )
    open(fp, "w", encoding="utf-8").write(xml2)
    print("patched", fname, "->", switch)

# ۳) بسته‌بندی دوباره
out = path + ".tmp"
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for root, _, files in os.walk(tmp):
        for f in files:
            full = os.path.join(root, f)
            z.write(full, os.path.relpath(full, tmp))
shutil.move(out, path)
shutil.rmtree(tmp)
print("OK", path)
