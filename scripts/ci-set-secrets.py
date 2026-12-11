import base64
import json
import os
import sys
import urllib.request

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '.deps'))
from nacl import encoding, public  # noqa: E402

REPO = 'alirezamehrad565-sys/crm-markaz-jame-sanjesh-va-ekhtelalat-yadgiri'
API = f'https://api.github.com/repos/{REPO}'
GH_TOKEN = os.environ['GH_TOKEN']
SECRETS = {
    'CLOUDFLARE_API_TOKEN': os.environ['CF_TOKEN'],
    'CLOUDFLARE_ACCOUNT_ID': os.environ['CF_ACC'],
}


def api(url, method='GET', payload=None):
    req = urllib.request.Request(
        url,
        method=method,
        data=json.dumps(payload).encode() if payload is not None else None,
        headers={
            'Authorization': f'bearer {GH_TOKEN}',
            'Accept': 'application/vnd.github+json',
            'Content-Type': 'application/json',
        },
    )
    try:
        with urllib.request.urlopen(req) as res:
            body = res.read()
            return res.status, json.loads(body) if body else None
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()[:200]


def encrypt(pubkey_b64, value):
    key = public.PublicKey(pubkey_b64.encode(), encoding.Base64Encoder())
    box = public.SealedBox(key)
    return base64.b64encode(box.encrypt(value.encode())).decode()


def put_secret(base_url, name, value):
    st, key = api(f'{base_url}/secrets/public-key')
    if st != 200:
        print(f'FAIL pubkey {name}: {st} {key}')
        return False
    enc = encrypt(key['key'], value)
    st, res = api(f'{base_url}/secrets/{name}', 'PUT', {
        'encrypted_value': enc,
        'key_id': key['key_id'],
    })
    print(f'{"OK" if st in (201, 204) else "FAIL"} {name}: {st}')
    return st in (201, 204)


ok = True
for base in (API, f'{API}/environments/production'):
    for name, value in SECRETS.items():
        ok = put_secret(base, name, value) and ok

st, res = api(f'{API}/secrets')
print('repo secrets:', [s['name'] for s in res.get('secrets', [])] if st == 200 else res)
st, res = api(f'{API}/environments/production/secrets')
print('env secrets:', [s['name'] for s in res.get('secrets', [])] if st == 200 else res)
sys.exit(0 if ok else 1)
