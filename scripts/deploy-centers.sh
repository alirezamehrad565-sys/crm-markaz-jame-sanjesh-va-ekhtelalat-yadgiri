#!/usr/bin/env bash
# deploy-centers.sh — دیپلوی یک‌بارهٔ main روی هر سه ورکر مرکز با برند دست‌نخورده
# مصرف: bash scripts/deploy-centers.sh [rahbi|rahgosha|sv]   (خالی = هر سه)
# با CLOUDFLARE_API_TOKEN/CLOUDFLARE_ACCOUNT_ID حساب مراکز (cog-centers) اجرا شود.
set -euo pipefail
cd "$(dirname "$0")/.."

LIST="${1:-rahbi rahgosha sv}"
echo "── بازتولید دارایی برند از منبع یکتا (brand/*.webp + CENTERS) ──"
python3 scripts/make-center-assets.py

for t in $LIST; do
  echo "── $t: مایگریشن ──"
  npx wrangler@3.114.17 d1 migrations apply DB --remote -c "wrangler.$t.toml"
  echo "── $t: بکاپ ──"
  mkdir -p d1-backups
  npx wrangler@3.114.17 d1 export DB --remote -c "wrangler.$t.toml" --output "d1-backups/$t-$(date +%Y%m%d-%H%M).sql"
  echo "── $t: دیپلوی ──"
  npx wrangler@3.114.17 deploy -c "wrangler.$t.toml"
done

echo "── راستی‌آزمایی برند/سلامت ──"
FAIL=0
for t in $LIST; do
  B="https://$t.cogv.workers.dev"
  case "$t" in
    rahbi)    EXPECT='مرکز جامع سنجش و اختلالات یادگیری راهبی' ;;
    rahgosha) EXPECT='مرکز جامع سنجش و اختلالات یادگیری رهگشا' ;;
    sv)       EXPECT='مرکز جامع سنجش، آموزش، توان‌بخشی و مداخلات بهنگام' ;;
  esac
  VER=$(curl -s "$B/health" | grep -o '[0-9]\+\.[0-9]\+\.[0-9]\+' | head -1)
  TITLE=$(curl -s "$B/" | grep -o '<title>[^<]*</title>' | head -1 | sed 's/<[^>]*>//g')
  LIVE=$(curl -s "$B/assets/img/logo-192.png?v=$VER" | sha256sum | cut -d' ' -f1)
  GEN=$(sha256sum "public-$t-cog/assets/img/logo-192.png" | cut -d' ' -f1)
  ST="✓"
  echo "$TITLE" | grep -q "$EXPECT" || { ST="✗ عنوان"; FAIL=1; }
  [ -n "$VER" ] || { ST="$ST ✗ سلامت"; FAIL=1; }
  [ "$LIVE" = "$GEN" ] || { ST="$ST ✗ لوگو"; FAIL=1; }
  echo "$t: $ST | سلامت=$VER | عنوان=$TITLE"
done
[ "$FAIL" = "0" ] || { echo "گیت برند/سلامت شکست خورد"; exit 1; }
echo "سبز — برند دست‌نخورده ✓"
