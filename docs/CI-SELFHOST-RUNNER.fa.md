# رانر خودمیزبان CI — راه‌اندازی، مسیریابی و ری‌استارت

پس از مرگ رانر قبلی (سند `CI-RUNNER-INCIDENT.fa.md`) و قطع رانرهای ابری GitHub، CI دوباره ظرفیت اجرا گرفت: رانر خودمیزبان **sandbox-runner-1** (actions-runner v2.339.0، linux-x64) روی مخزن ثبت و آنلاین شد.

## وضعیت ثبت‌شده (2026-12-12)

| مورد | مقدار |
| --- | --- |
| نام رانر | sandbox-runner-1 — labels: `self-hosted`, `linux`, `x64`, `ci-selfhost` |
| ثبت‌نام | ریپو (سطح مخزن) — اعتبارنامه در `runner/.credentials` ماندگار است |
| مسیریابی | متغیر مخزن `CI_RUNNER_LABEL=ci-selfhost` → `ci.yml` (۴ گیت موازی) و `cf-deploy.yml` (push) روی این رانر می‌روند |
| پین‌مانده‌ها | `desktop-build.yml` (cargo/ویندوز)، `docker-publish.yml` (داکر) و پراب‌های ابری روی رانرهای ابری/مالک‌سو می‌مانند — سندباکس داکر/کارگو ندارد |
| اثبات اجرای job | run `49014125925` — پراب خودمیزبان سبز روی sandbox-runner-1 در ~۲ ثانیه |
| اثبات CI کامل | run `49014278138` — هر چهار گیت ci.yml سبز روی sandbox-runner-1 (خرد 19:08–19:17 UTC، ~۸٫۵ دقیقه) |
| اثبات خط لولهٔ دیپلوی | run `49015831560` (dispatch) — چهار گیت سبز روی رانر؛ job «بکاپ→مایگریت→دیپلوی→سلامت×۳» با گارد خودِ workflow متوقف شد: راز‌های Cloudflare تنظیم نیستند |

## دو گام باقی‌مانده (فقط مالک می‌تواند)

1. **رازهای دیپلوی:** در GitHub → Settings → Secrets and variables → Actions دو راز `CLOUDFLARE_API_TOKEN` و `CLOUDFLARE_ACCOUNT_ID` ساخته شود (پیام دقیق گارد: «راز CLOUDFLARE_API_TOKEN خالی است — … هر دو راز را بسازید و دوباره اجرا کنید»). بعد از آن، همان خط لوله تا سلامت ×۳ خودکار کامل می‌شود.
2. **صورتحساب GitHub (اختیاری):** برای بازگشت رانرهای ابری و desktop-build/docker-publish. تا آن موقع CI روی رانر خودمیزبان می‌چرخد.

## هشدار صف — وقتی رانر آفلاین است

`cf-deploy.yml` روی پوش‌های کدِ src/public/worker و… اجرا می‌شود و `cancel-in-progress: false` دارد. اگر پوش کد در حالی بیفتد که رانر سندباکس آفلاین است (سشن بسته)، آن run بی‌نهایت در صف می‌ماند. درمان فوری: رانر را با اسکریپت ری‌استارت بالا بیاورید (صف خودکار خالی می‌شود)، یا موقتاً متغیر `CI_RUNNER_LABEL` را پاک کنید. پوش‌های docs-only اصلاً دیپلوی نمی‌گیرند (فیلتر paths).

## یافتهٔ مهم — چرا CI از کار افتاده بود

پیام رسمی GitHub روی jobهای ابری: «The job was not started because recent account payments have failed or your spending limit needs to be increased» — یعنی رانرهای ابری به‌خاطر **صورتحساب/سقف هزینه** بسته‌اند؛ رانر خودمیزبان از این محدودیت مستثناست (برای مخازن خصوصی رایگان است). تا وقتی صورتحساب حل نشود، تنها مسیر CI همین رانر است.

## ری‌استارت پس از بازیابی سشن سندباکس

اعتبارنامه ماندگار است؛ فقط باید پروسه بالا بیاید:

```
bash /home/z/my-project/scripts/ci-runner-start.sh
```

اگر فایل‌های `/home/z/my-project/runner` از دست رفته بودند (بازیابی کامل از صفر):

```
mkdir -p ~/runner && tar xzf runner-dl/runner.tgz -C ~/runner --strip-components=1
cd ~/runner
TOKEN=$(curl -s -X POST -H "Authorization: token <PAT مالک>" \
  https://api.github.com/repos/alirezamehrad565-sys/crm-markaz-jame-sanjesh-va-ekhtelalat-yadgiri/actions/runners/registration-token | sed -n 's/.*"token": *"\([^"]*\)".*/\1/p')
./config.sh --url https://github.com/alirezamehrad565-sys/crm-markaz-jame-sanjesh-va-ekhtelalat-yadgiri \
  --token "$TOKEN" --name sandbox-runner-1 --labels ci-selfhost --unattended
./run.sh
```

## راه دائمی پیشنهادی — روی سرور همیشه‌روشن مالک

سندباکس بین پیام‌ها بازیابی می‌شود و رانرش فقط در سشن زنده است. برای ۲۴/۷، همان سه دستور `config.sh` را روی سروری که داکر دارد اجرا کنید (با `sudo ./svc.sh install` به‌عنوان سرویس) و متغیر `CI_RUNNER_LABEL=ci-selfhost` را نگه دارید — آن‌وقت `docker-publish.yml` هم می‌تواند دوباره روی push برگردد (امروز پین روی `ubuntu-latest` است و با صورتحساب بسته اجرا نمی‌شود).

## امنیت

- مخزن خصوصی است؛ رانر فقط برای همکاران مخزن کار می‌گیرد (پیش‌فرض GitHub برای مخازن خصوصی).
- برچسب `[self-hosted, ci-selfhost]` فقط در jobهای ما استفاده شده — job ناشناس بدون این برچسب‌ها روی این رانر نمی‌رود.
- secrets مخزن (Cloudflare و…) به رانر خودمیزبان می‌رسند؛ رانر را روی دستگاهی اجرا کنید که مالکش خودتان هستید — نه روی ماشین اشتراکی.

## خاموش‌کردن مسیریابی

برای بازگشت به رانرهای ابری (پس از حل صورتحساب): متغیر مخزن `CI_RUNNER_LABEL` را از Settings → Actions → Variables پاک کنید — پنج workflow روی fallback `ubuntu-latest` برمی‌گردند.
