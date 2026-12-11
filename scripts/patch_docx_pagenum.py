import re
import shutil
import sys
import zipfile

src = sys.argv[1]
tmp = src + ".tmp"

with zipfile.ZipFile(src, "r") as zin:
    items = zin.infolist()
    with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zout:
        for item in items:
            data = zin.read(item.filename)
            if item.filename.startswith("word/footer") and item.filename.endswith(".xml"):
                text = data.decode("utf-8")
                text = re.sub(
                    r"(<w:instrText[^>]*>)\s*PAGE\s*(</w:instrText>)",
                    r"\1 PAGE \\* arabic \\* MERGEFORMAT \2",
                    text,
                )
                data = text.encode("utf-8")
            elif item.filename == "word/document.xml":
                text = data.decode("utf-8")
                text = text.replace("<w:pgNumType/>", "")
                data = text.encode("utf-8")
            zout.writestr(item, data)

shutil.move(tmp, src)
print("patched", src)
