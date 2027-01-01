import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createTestDb } from '../../../test/harness';
import clinicalJson from '../battery-clinical.json';

const V4_FIELD_KEYS = ['onset_before_12', 'duration_months', 'school_onset', 'impairment_visible', 'multi_setting'];

interface TypeRow {
  key: string;
  title: string;
  category: string;
  icon: string | null;
  family_fillable: number;
  fields: string;
  bands: string | null;
  tags: string | null;
  audience: string;
  active: number;
  created_by: string;
  subscales: string | null;
  is_system: number;
  tool_source: string | null;
  tool_norm: string | null;
}

const MIGRATION_PATH = join(__dirname, '../../../../migrations/0173_anamnesis_v4_structured.sql');

function rowOf(db: ReturnType<typeof createTestDb>, key: string): TypeRow {
  return db.prepare('SELECT * FROM case_event_types WHERE key = ?').get(key) as unknown as TypeRow;
}

describe('مایگریشن ۰۱۷۳ — سید شرح‌حال نسخهٔ ۴', () => {
  const db = createTestDb(false);
  const row = rowOf(db, 'ce-anamnesis-v4');
  const block = (clinicalJson as unknown as Array<Record<string, unknown>>).find((b) => b.key === 'ce-anamnesis-v4')!;

  it('ردیف ce-anamnesis-v4 با عنوان و دسته و مخاطب مصاحبهٔ بالینی سید می‌شود (family_fillable=۰، audience=both، فعال)', () => {
    expect(row).toBeTruthy();
    expect(row.title).toBe('گفت‌وگوی اول — شرح‌حال کودک (نسخه ۴)');
    expect(row.category).toBe('session');
    expect(row.icon ?? null).toBeNull();
    expect(row.family_fillable).toBe(0);
    expect(row.audience).toBe('both');
    expect(row.active).toBe(1);
    expect(row.is_system).toBe(1);
    expect(row.created_by).toBe('seed-0173');
    expect(row.bands ?? null).toBeNull();
    expect(row.subscales ?? null).toBeNull();
    expect(row.tags).toBe('[]');
  });

  it('فیلدهای JSON دقیقاً پنج کلید موتور دارند — onset_before_12 و duration_months و school_onset و impairment_visible و multi_setting', () => {
    const fields = JSON.parse(row.fields) as Array<{ key: string; type: string; scaleMax?: number; scaleLabels?: string[]; required?: boolean }>;
    expect(fields.map((f) => f.key)).toEqual(V4_FIELD_KEYS);
    for (const k of ['onset_before_12', 'school_onset', 'multi_setting']) {
      const f = fields.find((x) => x.key === k)!;
      expect(f.type, k).toBe('scale');
      expect(f.scaleMax, k).toBe(2);
      expect(f.scaleLabels, k).toEqual(['نه', 'نمی‌دانم', 'بله']);
      expect(f.required, k).toBe(true);
    }
    const imp = fields.find((x) => x.key === 'impairment_visible')!;
    expect(imp.type).toBe('scale');
    expect(imp.scaleLabels).toEqual(['آشکار نیست', 'کم و گاهی', 'آشکار و مکرر']);
    const dur = fields.find((x) => x.key === 'duration_months')!;
    expect(dur.type).toBe('number');
    expect(dur.required ?? false).toBe(false);
  });

  it('فیلدهای مایگریشن عیناً با بلوک JSON باتری هم‌موج برابر است (fields و tool_source)', () => {
    expect(JSON.parse(row.fields)).toEqual(block.fields);
    expect(row.tool_source).toBe(block.source);
    expect(row.tool_norm).toBe('بدون نمره‌دهی');
  });

  it('سیاست فقط-افزودنی — نسخهٔ ۳ فعال و نسخهٔ ۲ برای ورودی جدید غیرفعال می‌ماند و ردیف کهنی بازنویسی نمی‌شود', () => {
    const v3 = rowOf(db, 'ce-anamnesis-v3');
    const v2 = rowOf(db, 'ce-anamnesis-v2');
    expect(v3.active).toBe(1);
    expect(v2.active).toBe(0);
    expect(v3.title).toBe('گفت‌وگوی اول — شرح‌حال کودک (نسخه ۳)');
  });

  it('idempotent — اجرای دوبارهٔ فایل هیچ ردیف تازه‌ای نمی‌سازد', () => {
    const before = (db.prepare('SELECT COUNT(*) AS n FROM case_event_types WHERE key = ?').get('ce-anamnesis-v4') as { n: number }).n;
    expect(before).toBe(1);
    db.exec(readFileSync(MIGRATION_PATH, 'utf8'));
    const after = (db.prepare('SELECT COUNT(*) AS n FROM case_event_types WHERE key = ?').get('ce-anamnesis-v4') as { n: number }).n;
    expect(after).toBe(1);
    const replayed = rowOf(db, 'ce-anamnesis-v4');
    expect(replayed.title).toBe('گفت‌وگوی اول — شرح‌حال کودک (نسخه ۴)');
  });
});
