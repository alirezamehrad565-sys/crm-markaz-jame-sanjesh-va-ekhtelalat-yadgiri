#!/usr/bin/env bash
# انتشار یک‌فرمانی مخزن مرکز جامع — دو مسیر مستقل:
#   ۱) remote: افزودن ریموت GitHub و push همهٔ کامیت‌ها → CI گیت‌ها را می‌گیرد و cf-deploy.yml انتشار را انجام می‌دهد
#      (نیاز به دو Secret در مخزن: CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID)
#   ۲) deploy: انتشار مستقیم با wrangler — بکاپ D1 → مایگریشن → deploy → سلامت (همان زنجیرهٔ update-remote.mjs)
# نکتهٔ امنیتی: توکن فقط از متغیر محیطی خوانده می‌شود؛ هرگز در فایل کامیت‌شده یا خروجی چاپ نمی‌شود.
set -euo pipefail
cd "$(dirname "$0")/.."

usage() {
  cat <<'EOF'
استفاده:
  scripts/publish.sh remote <URL>   # افزودن ریموت و push (مثال: https://github.com/<org>/<repo>.git)
  scripts/publish.sh deploy         # انتشار مستقیم Cloudflare — نیاز: export CLOUDFLARE_API_TOKEN=...
  scripts/publish.sh all <URL>      # هر دو پشت‌سرهم
EOF
}

mode="${1:-}"

case "$mode" in
  remote|all)
    url="${2:-}"
    if [ -z "$url" ]; then echo "✗ نشانی ریموت لازم است"; usage; exit 1; fi
    git remote remove origin 2>/dev/null || true
    git remote add origin "$url"
    echo "▶ push به $url …"
    git push -u origin main
    echo "✓ push شد — CI (ci.yml + cf-deploy.yml) اکنون خودکار اجرا می‌شود"
    if [ "$mode" = "remote" ]; then exit 0; fi
    ;&
  deploy)
    if [ -z "${CLOUDFLARE_API_TOKEN:-}" ]; then
      echo "✗ برای deploy مستقیم متغیر CLOUDFLARE_API_TOKEN را export کنید"; exit 1
    fi
    echo "▶ انتشار مستقیم: بکاپ D1 → مایگریشن → deploy → سلامت …"
    npm run update -- --yes
    ;;
  *)
    usage; exit 1
    ;;
esac
