# حذف ورود تکراری نخستِ فهرست — پاراگراف فیلد TOC فقط begin+instr+separate بماند
import re, sys, zipfile, shutil, tempfile, os

path = sys.argv[1]
tmp = tempfile.mkdtemp()
with zipfile.ZipFile(path) as z:
    z.extractall(tmp)

docp = os.path.join(tmp, "word", "document.xml")
doc = open(docp, encoding="utf-8").read()

m = re.search(r"<w:p>(?:(?!</w:p>).)*?TOC \\h(?:(?!</w:p>).)*?</w:p>", doc, re.S)
if not m:
    print("TOC field paragraph not found")
else:
    para = m.group(0)
    fixed = re.sub(r"<w:hyperlink[^>]*>.*?</w:hyperlink>", "", para, flags=re.S)
    if fixed != para:
        doc = doc[: m.start()] + fixed + doc[m.end():]
        open(docp, "w", encoding="utf-8").write(doc)
        print("removed inline first TOC entry (hyperlink+PAGEREF)")
    else:
        print("no inline hyperlink entry found")

out = path + ".tmp"
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for root, _, files in os.walk(tmp):
        for f in files:
            full = os.path.join(root, f)
            z.write(full, os.path.relpath(full, tmp))
shutil.move(out, path)
shutil.rmtree(tmp)
print("OK", path)
