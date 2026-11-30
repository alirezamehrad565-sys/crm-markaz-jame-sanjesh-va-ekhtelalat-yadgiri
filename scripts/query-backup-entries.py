#!/usr/bin/env python3
# گزارش وضعیت مدخل‌های کتابخانه از اسنپ‌شات بکاپ D1 (فقط SELECT — هیچ نوشتنی)
import sqlite3, sys

DUMP = '/home/z/my-project/backups/backup-2026-11-30T13-12-21.sql'
sql = open(DUMP, encoding='utf-8', errors='replace').read()
db = sqlite3.connect(':memory:')
db.executescript(sql)

cur = db.execute(
    "SELECT key, version, length(sections_json) FROM intervention_entries "
    "WHERE status='published' ORDER BY key"
)
rows = cur.fetchall()
print(f"published rows: {len(rows)}")
for k, v, ln in rows:
    print(f"  {k}  version={v}  sections_len={ln}")

extra = db.execute(
    "SELECT status, COUNT(*) FROM intervention_entries GROUP BY status"
).fetchall()
print("by status:", extra)
# ردیف‌هایی که sections_jsonشان با نسخهٔ تازهٔ فایل import یکی است؟ فقط طول‌ها را مقایسه می‌کنیم
print("max sections_len:", max((r[2] or 0) for r in rows))
db.close()
