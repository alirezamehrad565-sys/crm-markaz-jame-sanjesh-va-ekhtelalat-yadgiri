#!/usr/bin/env python3
"""تنظیم Secretهای GitHub Actions برای cf-deploy.yml — مقدار از متغیر محیطی خوانده می‌شود و هرگز چاپ/ذخیره نمی‌شود.

پیش‌نیاز env: GH_TOKEN (سکوپ repo) + CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID
وابستگی: pip install pynacl
"""
import base64
import json
import os
import sys
import urllib.request

REPO = 'alirezamehrad565-sys/crm-markaz-jame-sanjesh-va-ekhtelalat-yadgiri'
TOKEN = os.environ.get('GH_TOKEN', '')
if not TOKEN:
    print('✗ GH_TOKEN در محیط نیست')
    sys.exit(1)


def api(path, method='GET', payload=None):
    req = urllib.request.Request(
        f'https://api.github.com{path}',
        method=method,
        data=json.dumps(payload).encode() if payload else None,
        headers={'Authorization': f'token {TOKEN}', 'Accept': 'application/vnd.github+json'},
    )
    with urllib.request.urlopen(req) as r:
        body = r.read()
        return json.loads(body) if body else {}


try:
    from nacl.encoding import Base64Encoder
    from nacl.public import PublicKey, SealedBox
except ImportError:
    print('✗ pynacl نصب نیست — pip install pynacl')
    sys.exit(2)

pk = api(f'/repos/{REPO}/actions/secrets/public-key')
# شکل پاسخ API بین نسخه‌ها فرق دارد: public_key یا key
pub = pk.get('public_key') or pk.get('key')
if not pub:
    print('✗ کلید عمومی مخزن در پاسخ نبود')
    sys.exit(1)
box = SealedBox(PublicKey(pub.encode(), Base64Encoder()))

for name in ('CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'):
    value = os.environ.get(name)
    if not value:
        print(f'✗ {name} در محیط نیست')
        sys.exit(1)
    encrypted = base64.b64encode(box.encrypt(value.encode())).decode()
    api(f'/repos/{REPO}/actions/secrets/{name}', 'PUT',
        {'encrypted_value': encrypted, 'key_id': pk['key_id']})
    print(f'✓ {name} تنظیم شد (مقدار مخفی)')
