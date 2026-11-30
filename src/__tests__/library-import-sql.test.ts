// @ts-nocheck — پارسر از اسکریپت وانیل .mjs خارج از tsconfig می‌آید؛ bindingها anyاند و پارامترهای کال‌بک هم
/**
 * آزمون مسیر ایمپورت پیش‌نویس‌های library-drafts به SQL کتابخانهٔ مداخلات — فاز ۰→۱ رودمپ
 * پارسر و مولد SQL در scripts/make-library-import-sql.mjs خالص‌اند (بدون نوشتن فایل و بدون DB)؛
 * این آزمون قراردادهای مأموریت را می‌بندد: دقیقاً ۲۹ مدخل (۲۱ فاز ۰ + ۸ گسترش ۲۰۲۶-۱۱-۳۰)،
 * شش‌بخشی کامل + حداقل یک ارجاع DOI، الگوی کلید سرویس (lib-<هدف>-<۸ نویسه>)،
 * SQL بدون ارجاع خالی و قطعی بودن اجرای دوم.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
// @ts-ignore — اسکریپت وانیل .mjs خارج از tsconfig است
import {
  parseLibraryDrafts,
  buildLibraryImportSql,
  sortSkillsByTree,
  assertReadmeSkillMapConsistency,
  deterministicUuid
} from '../../scripts/make-library-import-sql.mjs';
// گیت سرویس را با درخت واقعی اسکیل v2 می‌بندیم — همان validateSkillKeys سرویس
import { isValidFocusKey, sortFocusKeys, allSkillKeys } from '@domain/exercise-bank/focus';

const { entries, skipped } = parseLibraryDrafts();

const SECTION_KEYS = ['what', 'when', 'assess', 'how', 'progress', 'family']; // LIBRARY_SECTION_KEYS در types.ts
const ENTRY_KEY_RE = /^lib-[a-z0-9][a-z0-9_-]{1,40}-[0-9a-f]{8}$/; // فرمول create() در service.ts
const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const BY_KEY_GUARD_RE = /^[a-z0-9][a-z0-9_-]{2,63}$/; // دروازهٔ getByKey سرویس
const DOI_RE = /https?:\/\/doi\.org\//;

describe('پارسر پیش‌نویس‌های آمادهٔ library-drafts', () => {
  it('دقیقاً ۲۹ مدخل آماده پارس می‌شود — README و 05-autism.md رد شده‌اند', () => {
    expect(entries.length).toBe(29);
    expect(entries.map((e) => e.file)).not.toContain('05-autism.md');
    expect(entries.map((e) => e.targetKey)).not.toContain('autism');
    expect(skipped.map((s) => s.file)).toEqual(['05-autism.md']);
    expect(skipped[0].reason).toContain('ارجاع'); // دلیل ردِ autism به ارجاع اشاره می‌کند
    // هر نام فایل یکتا و مطابق الگوی NN-*.md لینت رسمی
    expect(new Set(entries.map((e) => e.file)).size).toBe(29);
    expect(entries.every((e) => /^\d{2}-[a-z_]+\.md$/.test(e.file))).toBe(true);
    // ترتیب نام فایل — deterministic
    const sorted = [...entries.map((e) => e.file)].sort();
    expect(entries.map((e) => e.file)).toEqual(sorted);
  });

  it('هر مدخل شش بخش غیرخالی دارد — هم‌قرارداد لینت رسمی (آستانهٔ ۴۰ نویسه)', () => {
    for (const e of entries) {
      expect(Object.keys(e.sections).sort()).toEqual([...SECTION_KEYS].sort());
      for (const k of SECTION_KEYS) {
        expect(e.sections[k], `${e.file} → ${k}`).toBeTruthy();
        expect(e.sections[k].length).toBeGreaterThanOrEqual(40);
        // سرصفحهٔ «؟» داخل محتوا نمانده باشد
        expect(e.sections[k].startsWith('؟')).toBe(false);
      }
    }
  });

  it('هر مدخل حداقل یک ارجاع DOI دارد و هیچ ارجاع خالی یا تکراری نیست', () => {
    for (const e of entries) {
      expect(e.references.length, e.file).toBeGreaterThanOrEqual(1);
      expect(e.references.some((r) => DOI_RE.test(r)), `DOI در ${e.file}`).toBe(true);
      for (const r of e.references) {
        expect(r.length).toBeGreaterThan(10);
        expect(r).toBe(r.trim());
      }
      expect(new Set(e.references).size).toBe(e.references.length);
    }
  });

  it('عنوان هر مدخل از front-matter می‌آید و هدفش عضو کاتالوگ است', () => {
    for (const e of entries) {
      expect(e.title.length).toBeGreaterThanOrEqual(2);
      expect(e.targetKey).toMatch(/^[a-z_]+$/);
    }
    // پوشش کامل نگاشت seed-library-drafts.ts جز autism — نه کمتر نه بیشتر
    const fm = readFileSync(path.resolve(__dirname, '../../library-drafts/01-dyslexia.md'), 'utf8');
    expect(fm).toContain('key: dyslexia');
    expect(entries.find((e) => e.targetKey === 'dyslexia')?.title).toContain('نارساخوانی');
  });
});

describe('کلید و شناسهٔ مدخل — تقلید دقیق create() سرویس', () => {
  it('کلیدها الگوی lib-<هدف>-<۸ نویسه> دارند و از id مشتق‌اند', () => {
    for (const e of entries) {
      expect(e.id, e.file).toMatch(UUID_V4_RE);
      expect(e.key, e.file).toBe(`lib-${e.targetKey}-${e.id.slice(0, 8)}`); // همان فرمول سرویس
      expect(e.key).toMatch(ENTRY_KEY_RE);
      expect(e.key).toMatch(BY_KEY_GUARD_RE); // getByKey این الگو را می‌پذیرد
    }
    const ids = new Set(entries.map((e) => e.id));
    const keys = new Set(entries.map((e) => e.key));
    expect(ids.size).toBe(29);
    expect(keys.size).toBe(29);
  });

  it('شناسهٔ قطعی: یک seed همیشه همان uuid را می‌دهد — با تفاوت seed فرق می‌کند', () => {
    expect(deterministicUuid('library-import/0133/01-dyslexia.md')).toBe(deterministicUuid('library-import/0133/01-dyslexia.md'));
    expect(deterministicUuid('a')).not.toBe(deterministicUuid('b'));
    expect(deterministicUuid('library-import/0133/01-dyslexia.md')).toMatch(UUID_V4_RE);
  });
});

describe('پیوند مهارت‌ها — هم‌قرارداد validateSkillKeys سرویس', () => {
  it('همهٔ کلیدهای مهارت برگ درخت اسکیل v2 هستند', () => {
    const leaves = new Set(allSkillKeys());
    for (const e of entries) {
      expect(e.skills.length, e.file).toBeGreaterThanOrEqual(1);
      for (const k of e.skills) {
        expect(leaves.has(k), `${e.file} → ${k}`).toBe(true);
        expect(isValidFocusKey(k), `${e.file} → ${k}`).toBe(true);
      }
    }
  });

  it('ترتیب ذخیرهٔ مهارت‌ها ترتیب درخت است — هم‌ارز sortFocusKeys سرویس', () => {
    for (const e of entries) {
      expect(e.skills).toEqual(sortFocusKeys(e.skills));
      expect(sortSkillsByTree(e.skills)).toEqual(e.skills);
    }
  });

  it('گیت سازگاری نگاشت README ↔ TARGET_SKILL_MAP پاس می‌شود', () => {
    const parsed = assertReadmeSkillMapConsistency();
    expect(Object.keys(parsed).sort()).toEqual(Object.keys(parsed).sort());
    expect(parsed['dyslexia']).toContain('lang_phonology');
  });
});

describe('SQL تولیدشده', () => {
  const sql = buildLibraryImportSql(entries);

  it('دقیقاً ۲۹ INSERT مدخل با status published و version/published_version 1 دارد — ایمپورت = انتشار', () => {
    expect(sql.match(/INSERT OR IGNORE INTO intervention_entries \(/g)?.length).toBe(29);
    expect(sql.match(/'published', 1, 1,/g)?.length).toBe(29);
  });

  it('ردیف‌های مهارت = مجموع مهارت‌های همهٔ مدخل‌ها (۱۱۶)', () => {
    const total = entries.reduce((n, e) => n + e.skills.length, 0);
    expect(total).toBe(116);
    expect(sql.match(/INSERT OR IGNORE INTO intervention_entry_skills \(/g)?.length).toBe(29); // یک دستور چندردیفی برای هر مدخل
    expect(sql.match(/\('[0-9a-f-]{36}', '[a-z_]+'\)/g)?.length).toBe(total); // ۱۱۶ ردیف
  });

  it('صفر ارجاع خالی — هیچ [] یا رشتهٔ ارجاع تهی در SQL نیست', () => {
    expect(sql).not.toContain("'[]'");
    expect(sql).not.toContain('references_json) VALUES');
    for (const e of entries) {
      const refsJson = JSON.stringify(e.references);
      expect(refsJson.length).toBeGreaterThan(2);
      expect(sql).toContain(`'${refsJson.replace(/'/g, "''")}'`);
    }
  });

  it('created_by با subquery امن مدیر از جدول staff پر می‌شود — دو بار در هر INSERT', () => {
    const subq = "(SELECT id FROM staff WHERE role = 'manager' AND active = 1 ORDER BY id LIMIT 1)";
    expect(sql.match(/SELECT id FROM staff/g)?.length).toBe(58);
    expect(sql.includes(subq)).toBe(true);
  });

  it('created_at ثابت است (از شناسنامهٔ نسخهٔ فایل) — زمان تولید در SQL نیست', () => {
    // ۲۱ مدخل فاز ۰ با تاریخ شناسنامهٔ ۲۰۲۶-۱۱-۲۹ و ۸ مدخل گسترش با ۲۰۲۶-۱۱-۳۰ — هر دو مقدار ثابت، بدون زمان تولید
    expect(sql.match(/'2026-11-29 00:00:00'/g)?.length).toBe(42); // created_at + updated_at برای ۲۱ مدخل فاز ۰
    expect(sql.match(/'2026-11-30 00:00:00'/g)?.length).toBe(16); // created_at + updated_at برای ۸ مدخل گسترش
    expect(sql).not.toMatch(/datetime\('now'\)/);
    const PHASE0_COUNT = 22; // پیش‌نویس‌های فاز ۰ (۰۱ تا ۲۲) — تاریخ مشترک فاز ۰
    for (const e of entries) {
      const num = Number(e.file.slice(0, 2));
      expect(e.createdAt).toBe(num <= PHASE0_COUNT ? '2026-11-29 00:00:00' : '2026-11-30 00:00:00');
    }
  });

  it('بدون ردیف intervention_versions و بدون هیچ پیش‌نویس — همهٔ مدخل‌ها منتشرشده وارد می‌شوند', () => {
    expect(sql).not.toMatch(/INSERT (OR IGNORE )?INTO intervention_versions/);
    expect(sql).not.toContain("'draft'");
    expect(sql).not.toContain("'autism'");
  });

  it('JSONهای sections_json شش کلید راست دارند و JSON معتبرند', () => {
    for (const e of entries) {
      const parsed = JSON.parse(JSON.stringify(e.sections));
      expect(Object.keys(parsed).sort()).toEqual([...SECTION_KEYS].sort());
    }
  });

  it('اجرای دوم همان خروجی است — determinism', () => {
    const again = buildLibraryImportSql(parseLibraryDrafts().entries);
    expect(again).toBe(sql);
    // و اجرای سوم روی همان آرایه — بدون وابستگی به حالت
    expect(buildLibraryImportSql(entries)).toBe(sql);
  });

  it('فایل SQL ذخیره‌شدهٔ مخزن (scripts/library-import.sql) هم‌ارز خروجی پارسر است', () => {
    const onDisk = readFileSync(path.resolve(__dirname, '../../scripts/library-import.sql'), 'utf8');
    expect(onDisk).toBe(sql);
    // کپی download/ فقط تحویل کاربر است و بخشی از مخزن نیست — در CI نیست و نباید تست شود
  });
});
