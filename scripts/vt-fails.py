import json

d = json.load(open('/tmp/vt.json'))
for f in d.get('testResults', []):
    if f.get('status') != 'failed':
        continue
    print('##', f['name'].split('/')[-1])
    for a in f.get('assertionResults', []):
        if a.get('status') != 'failed':
            continue
        print('  -', a['title'][:130])
        msg = (a.get('failureMessages') or [''])[0]
        for line in msg.splitlines():
            s = line.strip()
            if s.startswith('expect(') or 'toMatch' in s or 'Unable to find' in s or 'Error:' in s:
                print('      ', s[:200])
                break
