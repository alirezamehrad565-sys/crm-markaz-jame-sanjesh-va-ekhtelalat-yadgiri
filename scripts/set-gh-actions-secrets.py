#!/usr/bin/env python3
"""تنظیم secretهای Actions مخزن با API گیت‌هاب — مقدارها فقط از env می‌آیند؛ هیچ secret در فایل نیست.

استفاده: GH_TOKEN=… CF_TOKEN=… CF_ACCOUNT_ID=… python3 scripts/set-gh-actions-secrets.py <owner/repo>
توسط آی‌جنت در نشست تنظیم CI اجرا شد؛ توکن‌ها باید پس از کار rotate شوند.
"""
import base64
import json
import os
import sys
import urllib.error
import urllib.request

from nacl import encoding, public


def main() -> int:
    repo = sys.argv[1] if len(sys.argv) > 1 else ''
    gh_token = os.environ.get('GH_TOKEN', '')
    values = {
        'CLOUDFLARE_API_TOKEN': os.environ.get('CF_TOKEN', ''),
        'CLOUDFLARE_ACCOUNT_ID': os.environ.get('CF_ACCOUNT_ID', ''),
    }
    if '/' not in repo or not gh_token or any(not v for v in values.values()):
        print('استفاده: GH_TOKEN=… CF_TOKEN=… CF_ACCOUNT_ID=… python3 scripts/set-gh-actions-secrets.py <owner/repo>')
        return 2

    def api(method: str, path: str, payload=None):
        req = urllib.request.Request(
            f'https://api.github.com{path}',
            method=method,
            data=json.dumps(payload).encode() if payload is not None else None,
            headers={
                'Authorization': f'token {gh_token}',
                'Accept': 'application/vnd.github+json',
                'Content-Type': 'application/json',
                'User-Agent': 'center-system-release',
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                body = r.read().decode()
                return r.status, (json.loads(body) if body else {})
        except urllib.error.HTTPError as e:
            return e.code, e.read().decode()[:300]

    status, pk = api('GET', f'/repos/{repo}/actions/secrets/public-key')
    if status != 200:
        print(f'خواندن کلید عمومی ناموفق (کد {status}): {pk}')
        return 1
    key = public.PublicKey(pk['key'].encode(), encoding.Base64Encoder())
    sealed = public.SealedBox(key)
    ok = True
    for name, value in values.items():
        encrypted = sealed.encrypt(value.encode())
        st, resp = api('PUT', f'/repos/{repo}/actions/secrets/{name}', {
            'encrypted_value': base64.b64encode(encrypted).decode(),
            'key_id': pk['key_id'],
        })
        print(f'{name} → کد {st}')
        ok = ok and st in (201, 204)
    st, secrets = api('GET', f'/repos/{repo}/actions/secrets')
    names = [s['name'] for s in secrets.get('secrets', [])] if isinstance(secrets, dict) else []
    print('secretهای فعلی مخزن:', ', '.join(names) or '(خالی)')
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
