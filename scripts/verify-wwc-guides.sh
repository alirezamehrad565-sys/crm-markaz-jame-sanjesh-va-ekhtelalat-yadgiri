#!/usr/bin/env bash
# راستی‌آزمایی PDFهای WWC practice guide — دانلود در /tmp/wwc و استخراج عنوان صفحهٔ اول
set -uo pipefail
OUT=/tmp/wwc
mkdir -p "$OUT"
declare -A URLS=(
  [foorman2016]="https://ies.ed.gov/ncee/wwc/Docs/PracticeGuide/wwc_foundationalreading_040717.pdf"
  [wwc2022reading]="https://ies.ed.gov/ncee/wwc/Docs/PracticeGuide/WWC-practice-guide-reading-intervention-full-text.pdf"
  [graham2012]="https://ies.ed.gov/ncee/wwc/Docs/PracticeGuide/wwc_writing_pg_061212.pdf"
  [fuchs2021]="https://ies.ed.gov/ncee/wwc/Docs/PracticeGuide/WWC2021006-Math-PG.pdf"
  [epstein2008]="https://ies.ed.gov/ncee/wwc/Docs/PracticeGuide/behavior_pg_092308.pdf"
)
for k in "${!URLS[@]}"; do
  code=$(curl -sL -w '%{http_code}' --max-time 90 -o "$OUT/$k.pdf" "${URLS[$k]}")
  size=$(stat -c%s "$OUT/$k.pdf" 2>/dev/null || echo 0)
  echo "== $k http=$code size=$size url=${URLS[$k]}"
  if [ "$code" = "200" ] && [ "$size" -gt 10000 ] && command -v pdftotext >/dev/null; then
    pdftotext -f 1 -l 1 "$OUT/$k.pdf" - 2>/dev/null | grep -v '^\s*$' | head -6
  fi
done
