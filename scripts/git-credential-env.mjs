#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// credential helper گیت: توکن هنگام هر فراخوانی از .env (نادیده‌گرفته‌شده در گیت) خوانده می‌شود و هرگز در config گیت یا خروجی ثبت نمی‌شود
const [, , action] = process.argv;
if (action !== 'get') process.exit(0);

const pairs = (text) =>
  Object.fromEntries(
    text
      .split('\n')
      .filter((line) => line && !line.startsWith('#') && line.includes('='))
      .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1).trim()])
  );

const env = pairs(readFileSync(join(fileURLToPath(import.meta.url), '..', '..', '.env'), 'utf8'));
const query = pairs(readFileSync(0, 'utf8'));
if (query.host === 'github.com' && env.GH_TOKEN) {
  process.stdout.write(`username=x-access-token\npassword=${env.GH_TOKEN}\n`);
}
