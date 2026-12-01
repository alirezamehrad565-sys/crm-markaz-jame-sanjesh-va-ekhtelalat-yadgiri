#!/usr/bin/env python3
import ast
import io
import re
import subprocess
import sys
import tokenize
import tomllib

import yaml

ROOT = '/home/z/my-project/'
WRITE = '--write' in sys.argv
report = {'files': 0, 'comments': 0, 'failed': []}


def strip_py(src):
    lines = src.splitlines(keepends=True)
    offsets = [0]
    for line in lines:
        offsets.append(offsets[-1] + len(line))

    def off(lineno, col):
        return offsets[lineno - 1] + col

    edits = []
    for node in ast.walk(ast.parse(src)):
        if isinstance(node, (ast.Module, ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)):
            body = node.body
            if body and isinstance(body[0], ast.Expr) and isinstance(body[0].value, ast.Constant) and isinstance(body[0].value.value, str):
                d = body[0]
                if len(body) == 1 and not isinstance(node, ast.Module):
                    indent = re.match(r'[ \t]*', lines[d.lineno - 1]).group(0)
                    edits.append((off(d.lineno, d.col_offset), off(d.end_lineno, d.end_col_offset), indent + 'pass'))
                else:
                    edits.append((offsets[d.lineno - 1], offsets[d.end_lineno], ''))
    removed = 0
    for tok in tokenize.generate_tokens(io.StringIO(src).readline):
        if tok.type != tokenize.COMMENT or tok.string.startswith('#!'):
            continue
        removed += 1
        before = lines[tok.start[0] - 1][:tok.start[1]]
        after = src[off(*tok.end):offsets[tok.start[0]]] if tok.start[0] < len(offsets) - 1 else ''
        if not before.strip() and not after.strip():
            edits.append((offsets[tok.start[0] - 1], offsets[tok.start[0]], ''))
        else:
            edits.append((off(*tok.start) - (len(before) - len(before.rstrip())), off(*tok.end), ''))
    out = src
    for start, end, rep in sorted(edits, reverse=True):
        out = out[:start] + rep + out[end:]
    return out, removed + sum(1 for e in edits if e[2] != 'pass')


def norm(tree):
    for node in ast.walk(tree):
        if isinstance(node, (ast.Module, ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)):
            body = node.body
            if body and isinstance(body[0], ast.Expr) and isinstance(body[0].value, ast.Constant) and isinstance(body[0].value.value, str):
                if len(body) == 1 and not isinstance(node, ast.Module):
                    body[0] = ast.Pass()
                else:
                    del body[0]
    return tree


def strip_yaml(text):
    out = []
    block_indent = None
    for line in text.split('\n'):
        if block_indent is not None:
            if not line.strip() or len(line) - len(line.lstrip()) > block_indent:
                out.append(line)
                continue
            block_indent = None
        quote = None
        cut = None
        i = 0
        while i < len(line):
            c = line[i]
            if quote == "'":
                if c == "'":
                    if i + 1 < len(line) and line[i + 1] == "'":
                        i += 2
                        continue
                    quote = None
            elif quote == '"':
                if c == '\\':
                    i += 2
                    continue
                if c == '"':
                    quote = None
            elif c in "'\"":
                quote = c
            elif c == '#' and (i == 0 or line[i - 1] in ' \t'):
                cut = i
                break
            i += 1
        new = line if cut is None else line[:cut].rstrip()
        if re.search(r':\s*[|>][+-]?\d*\s*$', new) or re.search(r':\s*[|>]\d*[+-]?\s*$', new):
            block_indent = len(line) - len(line.lstrip())
        out.append(new)
    return '\n'.join(out)


def strip_toml(text):
    out = []
    i = 0
    n = len(text)
    while i < n:
        c = text[i]
        if text.startswith('"""', i) or text.startswith("'''", i):
            q = text[i:i + 3]
            j = text.find(q, i + 3)
            j = n if j < 0 else j + 3
            out.append(text[i:j])
            i = j
            continue
        if c == '"' or c == "'":
            j = i + 1
            while j < n and text[j] != c:
                j += 2 if c == '"' and text[j] == '\\' else 1
            out.append(text[i:j + 1])
            i = j + 1
            continue
        if c == '#':
            j = text.find('\n', i)
            j = n if j < 0 else j
            i = j
            continue
        out.append(c)
        i += 1
    return ''.join(out)


files = subprocess.run(['git', 'ls-files', '-z'], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split('\0')
for f in files:
    if not f.endswith(('.py', '.yml', '.toml')) or f.startswith(('migrations/', 'scripts/.tidy/', 'repodocs/')):
        continue
    try:
        src = open(ROOT + f, encoding='utf-8-sig').read()
        if f.endswith('.py'):
            out, removed = strip_py(src)
            if ast.dump(ast.parse(out)) != ast.dump(norm(ast.parse(src))):
                raise RuntimeError('AST changed')
        elif f.endswith('.yml'):
            out = strip_yaml(src)
            removed = sum(1 for a, b in zip(src.split('\n'), out.split('\n')) if a != b)
            if yaml.safe_load(src) != yaml.safe_load(out):
                raise RuntimeError('YAML parse differs')
        else:
            out = strip_toml(src)
            removed = sum(1 for a, b in zip(src.split('\n'), out.split('\n')) if a != b)
            if tomllib.loads(src) != tomllib.loads(out):
                raise RuntimeError('TOML parse differs')
        out = re.sub(r'\n{3,}', '\n\n', out) if f.endswith(('.yml', '.toml')) else out
        if not removed:
            continue
        report['files'] += 1
        report['comments'] += removed
        if WRITE:
            open(ROOT + f, 'w', encoding='utf-8').write(out)
    except Exception as err:
        report['failed'].append(f'{f}: {err}')

print(f"{'نوشته شد' if WRITE else 'dry-run'}: {report['files']} فایل، {report['comments']} تغییر/کامنت")
for line in report['failed']:
    print('  شکست:', line)
sys.exit(1 if report['failed'] else 0)
