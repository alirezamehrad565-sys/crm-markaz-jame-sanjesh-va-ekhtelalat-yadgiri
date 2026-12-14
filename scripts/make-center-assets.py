#!/usr/bin/env python3
"""ساخت پوشهٔ public اختصاصی هر مرکز (لوگو + نام برند) از خروجی build-client.

مصرف: python3 scripts/make-center-assets.py [--root REPO]
مراکز: rahbi-cog و rahgosha-cog (لوگو آپلودی) — sv-cog فقط کپی خالص.
"""
import base64
import io
import json
import re
import shutil
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
# منبع لوگوها: اول brand/ داخل مخزن (مسیر CI و بازتولیدپذیر)، نبود → پوشهٔ upload محلی
UPLOAD = Path("/home/z/my-project/upload")
BRAND = ROOT / "brand"


def logo_source(file_name: str) -> Path:
    p = BRAND / file_name
    return p if p.exists() else UPLOAD / file_name

DEFAULT_BRAND = "مرکز جامع سنجش، آموزش، توان‌بخشی و مداخلات بهنگام"
DEFAULT_SHORT = "مرکز سنجش"

CENTERS = [
    {
        "slug": "rahbi-cog",
        "name": "مرکز جامع سنجش و اختلالات یادگیری راهبی",
        "short": "مرکز راهبی",
        "logo": logo_source("rahbi-cog.webp"),
    },
    {
        "slug": "rahgosha-cog",
        "name": "مرکز جامع سنجش و اختلالات یادگیری رهگشا",
        "short": "مرکز رهگشا",
        "logo": logo_source("rahgosha-cog.webp"),
    },
    {
        "slug": "sv-cog",
        "name": None,
        "short": None,
        "logo": None,  # پیش‌فرض — بدون تغییر برند
    },
]

ICON_SIZES = {
    "favicon.png": 64,
    "logo-32.png": 32,
    "logo-64.png": 64,
    "logo-192.png": 192,
    "logo-512.png": 512,
    "apple-touch-icon.png": 180,
    "maskable-192.png": 192,
    "maskable-512.png": 512,
}


def load_logo(path: Path) -> Image.Image:
    im = Image.open(path).convert("RGBA")
    return im


def save_sq(img: Image.Image, size: int) -> Image.Image:
    return img.resize((size, size), Image.LANCZOS)


def make_maskable(img: Image.Image, size: int) -> Image.Image:
    """پس‌زمینهٔ خالی از رنگ گوشهٔ لوگو + محتوا در ناحیهٔ امن ۸۰٪."""
    corner = img.getpixel((2, 2))
    canvas = Image.new("RGBA", (size, size), corner if corner[3] > 0 else (247, 243, 234, 255))
    inner = int(size * 0.8)
    scaled = img.resize((inner, inner), Image.LANCZOS)
    off = (size - inner) // 2
    canvas.paste(scaled, (off, off), scaled)
    return canvas


def png_b64(img: Image.Image, size: int) -> str:
    buf = io.BytesIO()
    save_sq(img, size).save(buf, "PNG", optimize=True)
    return base64.b64encode(buf.getvalue()).decode()


def sweep_brand_strings(dest: Path, name: str, short: str) -> int:
    """تمام رشته‌های برند پیش‌فرض را در کل درخت (raw + dist) جایگزین می‌کند؛ بلند→کوتاه.
    نام هدف با توکن محافظت می‌شود تا جایگزینی‌های بعدی داخل خودِ نام خرابی نسازند."""
    ordered = [
        (DEFAULT_BRAND, name),
        ("مرکز جامع سنجش و آموزش", name),
        ("مرکز جامع سنجش", name),
        ("مرکز جامع", short),
    ]
    token = "\x00__CENTER_NAME__\x00"
    n = 0
    for f in dest.rglob("*"):
        if not f.is_file() or f.suffix.lower() not in {".js", ".html", ".css", ".json", ".webmanifest", ".txt", ".svg", ".ts"}:
            continue
        try:
            txt = f.read_text(encoding="utf-8")
        except (UnicodeDecodeError, ValueError):
            continue
        orig = txt
        txt = txt.replace(name, token)
        for old, new in ordered:
            if name in new:
                new = token
            if old in txt:
                n += txt.count(old)
                txt = txt.replace(old, new)
        txt = txt.replace(token, name)
        if txt != orig:
            f.write_text(txt, encoding="utf-8")
    return n


def patch_brand(dest: Path, name: str, short: str, version: str) -> None:
    # سایدبار ۶۴px؛ صفحهٔ ورود به حالت قبلی (۸۰px) — هر سه مرکز (حتی پیش‌فرض) از تصویر لوگو
    # استفاده می‌کنند، نه SVG درون‌خطی (name=None یعنی برند پیش‌فرض: فقط تبدیل تصویر).
    img_tag_index = (
        f'<img src="/assets/img/logo-192.png?v={version}" '
        f'alt="نشان مرکز" width="64" height="64">'
    )
    img_tag_login = (
        f'<img src="/assets/img/logo-192.png?v={version}" '
        f'alt="نشان مرکز" style="width:100%;height:100%;object-fit:contain">'
    )

    idx = dest / "index.html"
    html = idx.read_text(encoding="utf-8")
    if name:
        html = html.replace(f"<title>{DEFAULT_BRAND}</title>", f"<title>{name}</title>")
        html = html.replace(f'content="{DEFAULT_BRAND}"', f'content="{name}"')
    # نشان سایدبار: SVG درون‌خطی → لوگوی اختصاصی مرکز
    html = re.sub(
        r'<svg viewBox="0 0 512 512" width="56".*?</svg>', img_tag_index, html, count=1, flags=re.S
    )
    if name:
        html = html.replace(
            '<div class="brand__name">مرکز جامع سنجش، آموزش، توان‌بخشی و مداخلات بهنگام</div>',
            f'<div class="brand__name">{name}</div>',
        )
    idx.write_text(html, encoding="utf-8")

    login = dest / "assets" / "js" / "login.js"
    js = login.read_text(encoding="utf-8")
    js = re.sub(r'<svg viewBox="0 0 512 512" width="96".*?</svg>', img_tag_login, js, count=1, flags=re.S)
    if name:
        js = js.replace("aria-label=\"نشان " + DEFAULT_BRAND, f'aria-label="نشان {name}')
        js = js.replace("aria-label=\"نشان " + DEFAULT_BRAND.replace("نشان ", ""), f'aria-label="نشان {name}')
        js = js.replace("'مرکز جامع سنجش، آموزش، توان‌بخشی و مداخلات بهنگام'", f"'{name}'")
    login.write_text(js, encoding="utf-8")

    if name:
        for fname in ("app.js", "feedback-sheet.js"):
            f = dest / "assets" / "js" / fname
            txt = f.read_text(encoding="utf-8")
            txt = txt.replace(DEFAULT_BRAND, name)
            txt = txt.replace("مرکز جامع سنجش و آموزش", name)
            f.write_text(txt, encoding="utf-8")

    views = dest / "assets" / "css" / "views.css"
    css = views.read_text(encoding="utf-8")
    css = css.replace(".login__logo svg {", ".login__logo svg, .login__logo img {", 1)
    css = css.replace(
        ".login__logo {\n  width: 160px; height: 160px;",
        ".login__logo {\n  width: 80px; height: 80px;",
        1,
    )
    views.write_text(css, encoding="utf-8")

    base = dest / "assets" / "css" / "base.css"
    bcss = base.read_text(encoding="utf-8")
    bcss = bcss.replace(
        ".brand__logo {\n  width: 46px;\n  height: 46px;",
        ".brand__logo {\n  width: 64px;\n  height: 64px;",
        1,
    )
    base.write_text(bcss, encoding="utf-8")

    man_path = dest / "manifest.webmanifest"
    if name:
        man = json.loads(man_path.read_text(encoding="utf-8"))
        man["name"] = name
        man["short_name"] = short
        man_path.write_text(json.dumps(man, ensure_ascii=False, indent=2), encoding="utf-8")


def patch_icons(dest: Path, logo: Image.Image) -> None:
    img_dir = dest / "assets" / "img"
    for fname, size in ICON_SIZES.items():
        target = dest / fname if fname == "favicon.png" else img_dir / fname
        if "maskable" in fname:
            make_maskable(logo, size).convert("RGB").save(target, "PNG", optimize=True)
        else:
            save_sq(logo, size).convert("RGB").save(target, "PNG", optimize=True)
    # favicon.svg — همین لینک هنوز در index.html است؛ داخلش لوگوی مرکز جاسازی می‌شود
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">'
        f'<image width="512" height="512" href="data:image/png;base64,{png_b64(logo, 128)}"/>'
        "</svg>"
    )
    (dest / "favicon.svg").write_text(svg, encoding="utf-8")


def main() -> None:
    version = re.search(r"APP_VERSION = '([^']+)'", (ROOT / "src" / "core" / "version.ts").read_text(encoding="utf-8")).group(1)
    results = []
    for spec in CENTERS:
        slug = spec["slug"]
        dest = ROOT / f"public-{slug}"
        if dest.exists():
            shutil.rmtree(dest)
        shutil.copytree(PUBLIC, dest, symlinks=True)
        if spec["logo"]:
            logo = load_logo(spec["logo"])
            patch_brand(dest, spec["name"], spec["short"], version)
            patch_icons(dest, logo)
            replaced = sweep_brand_strings(dest, spec["name"], spec["short"])
            print(f"  sweep: {replaced} رشتهٔ برند جایگزین شد")
        else:
            # sv — برند پیش‌فرض، ولی نشان‌ها هم از تصویر لوگو می‌آیند (نه SVG درون‌خطی)
            patch_brand(dest, None, None, version)
        # راستی‌آزمایی جایگزینی‌ها
        idx = (dest / "index.html").read_text(encoding="utf-8")
        if spec["logo"]:
            ok_img = "<img src=\"/assets/img/logo-192.png" in idx
        else:
            ok_img = True  # sv-cog عمداً برند پیش‌فرض دارد
        results.append((slug, ok_img))
        print(f"{slug}: brand_img={'✓' if ok_img else '×'} name={spec['name'] or '(پیش‌فرض)'}")
    bad = [s for s, ok in results if not ok]
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
