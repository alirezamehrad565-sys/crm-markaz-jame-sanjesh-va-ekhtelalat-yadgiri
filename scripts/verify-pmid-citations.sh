#!/usr/bin/env bash
# راستی‌آزمایی نشانی‌های PubMed برای مأموریت کتابخانه — esummary (فراداده) + efetch (چکیده)
# خروجی خام در /tmp/pmid/ و چکیدهٔ فشرده روی stdout
set -uo pipefail
OUT=/tmp/pmid
mkdir -p "$OUT"
PMIDS=(24587110 22250824 43055337 41787952 25062591 29257898 22612437 20493885)
for id in "${PMIDS[@]}"; do
  curl -s --max-time 40 "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=${id}&retmode=json" > "$OUT/esum-${id}.json"
  curl -s --max-time 40 "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id=${id}&rettype=abstract&retmode=text" > "$OUT/abs-${id}.txt"
done
python3 - "$OUT" <<'PY'
import json, sys, pathlib
out = pathlib.Path(sys.argv[1])
for f in sorted(out.glob('esum-*.json')):
    d = json.loads(f.read_text(encoding='utf-8'))['result']
    for uid in d['uids']:
        r = d[uid]
        doi = next((a['value'] for a in r['articleids'] if a['idtype'] == 'doi'), 'NO-DOI')
        auths = ', '.join(a['name'] for a in r['authors'][:6])
        print(f"PMID {uid} | {auths} ({r.get('lastauthor','')}) | {r.get('title','')}")
        print(f"   journal={r.get('source')} | pubdate={r.get('pubdate')} epub={r.get('epubdate')} | vol={r.get('volume')} issue={r.get('issue')} pages={r.get('pages')} | DOI={doi} | pubtype={r.get('pubtype')}")
PY
