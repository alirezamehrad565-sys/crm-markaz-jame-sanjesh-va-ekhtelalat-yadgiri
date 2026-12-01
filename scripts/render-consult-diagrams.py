# رندر سه نقشهٔ بستهٔ مشورت — Playwright + CSS (اسکیل charts)
# ورودی: scripts/consult-html/*.html — خروجی: download/library-consult/*.png
# قانون اسکیل: device_scale_factor=2، fit-content اندازه‌گیری، بدون overflow:hidden
import asyncio
import os

from playwright.async_api import async_playwright

HTML_DIR = '/home/z/my-project/scripts/consult-html'
OUT_DIR = '/home/z/my-project/download/library-consult'

JOBS = [
    # (فایل html، خروجی png، selector، عرض اولیه، الگو)
    ('design-architecture.html', 'design-architecture.png', '#root', 1250, 'flow'),
    ('roadmap.html', 'roadmap.png', '#root', 1250, 'flow'),
    ('design-uimap.html', 'design-uimap.png', '#mindmap', 1750, 'mindmap'),
]


async def render(page, src, out, selector, width, kind):
    await page.goto(f'file://{src}', wait_until='networkidle')
    await page.wait_for_timeout(500)
    el = page.locator(selector)
    bbox = await el.bounding_box()
    if bbox:
        fit_w = max(width, int(bbox['width'] + 100))
        fit_h = int(bbox['height'] + 100)
        await page.set_viewport_size({'width': fit_w, 'height': fit_h})
        await page.wait_for_timeout(200)
    if kind == 'mindmap':
        # بازکشی اتصال‌ها پس از تغییر viewport + هرس فضای خالی راست (الگوی اسکیل)
        await page.evaluate('if(typeof drawAllLines==="function") drawAllLines()')
        await page.wait_for_timeout(200)
        trim = await page.evaluate('''() => {
            const map = document.getElementById('mindmap');
            const nodes = map.querySelectorAll('.root-node,.branch-node,.leaf,.map-title,.map-subtitle');
            const mapRect = map.getBoundingClientRect();
            let maxR = 0, maxB = 0;
            nodes.forEach(n => {
                const r = n.getBoundingClientRect();
                maxR = Math.max(maxR, r.right - mapRect.left);
                maxB = Math.max(maxB, r.bottom - mapRect.top);
            });
            return { contentW: Math.ceil(maxR) + 80, contentH: Math.ceil(maxB) + 80 };
        }''')
        await page.set_viewport_size({'width': max(trim['contentW'], 900), 'height': trim['contentH']})
        await page.wait_for_timeout(200)
        await page.evaluate('if(typeof drawAllLines==="function") drawAllLines()')
        await page.wait_for_timeout(200)
    await el.screenshot(path=out)


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        page = await browser.new_page(viewport={'width': 1250, 'height': 900}, device_scale_factor=2)
        for html, png, selector, width, kind in JOBS:
            src = os.path.join(HTML_DIR, html)
            out = os.path.join(OUT_DIR, png)
            await render(page, src, out, selector, width, kind)
            size_kb = os.path.getsize(out) / 1024
            print(f'OK {png} ({size_kb:.0f}KB)')
        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
