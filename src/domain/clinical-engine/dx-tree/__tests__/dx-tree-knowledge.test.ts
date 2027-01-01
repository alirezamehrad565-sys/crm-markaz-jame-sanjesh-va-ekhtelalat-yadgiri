import { describe, it, expect } from 'vitest';
import { RULES } from '../../rules';
import { DSM_RECORDS } from '../../dsm-criteria';
import { DX_L1_NODES } from '../criteria-records';
import { DX_SCREEN_NODES } from '../screen-nodes';
import { DX_COMPLAINT_CODES } from '../types';
import type { DxNodeRecord, DxScreenNode } from '../types';

const L1_NODES: readonly DxNodeRecord[] = DX_L1_NODES;
const L2_NODES: readonly DxScreenNode[] = DX_SCREEN_NODES;

const L1_IDS = L1_NODES.map((n) => n.id);
const L2_IDS = L2_NODES.map((n) => n.id);

const RULES_CRITERION_IDS = new Set(RULES.flatMap((r) => r.criteriaMap.map((m) => m.criterionId)));
const DSM_CRITERION_IDS = new Set(Object.values(DSM_RECORDS).flatMap((d) => d.criteria.map((c) => c.id)));
const ENGINE_CRITERION_IDS = new Set([...RULES_CRITERION_IDS, ...DSM_CRITERION_IDS]);

const ADHD_ITEM_REFS = RULES
  .flatMap((r) => r.criteriaMap)
  .filter((m) => m.criterionId === 'adhd.a1' || m.criterionId === 'adhd.a2')
  .flatMap((m) => m.itemRefs);
const ADHD_UNIQUE_ITEM_REFS = [...new Set(ADHD_ITEM_REFS)].sort();
const ADHD_PINNED_ITEM_COUNT = 18;

const TALLY_MODES = ['criteria_status', 'symptom_count', 'manual_unavailable', 'exclusion', 'anamnesis_v4'] as const;

const ANAMNESIS_V4_GAP_FA = 'اکنون از شرح‌حال نسخهٔ ۴ خوانده می‌شود؛ تا آن زمان ارزیابی‌نشده می‌ماند';

const TALLY_MODE_SPLIT_PINNED: Readonly<Record<string, number>> = {
  criteria_status: 5,
  symptom_count: 1,
  exclusion: 6,
  anamnesis_v4: 6,
  manual_unavailable: 8
};

const ALWAYS_REFER_PINNED = [
  'dx-a1-id',
  'dx-a11-tic',
  'dx-a12-smd',
  'dx-a2-gdd',
  'dx-a4-asd',
  'dx-a7-ssd',
  'dx-a8-fluency',
  'dx-a9-spcd',
  'dx-b2-mutism',
  'dx-b6-panic',
  'dx-b8-other',
  'dx-c1-mdd',
  'dx-c2-pdd',
  'dx-c3-dmdd',
  'dx-c4-bipolar',
  'dx-d3-ied',
  'dx-e-bdd',
  'dx-e-ocd',
  'dx-e-other',
  'dx-e-skinpick',
  'dx-e-trich',
  'dx-f-adjustment',
  'dx-f-asd-trauma',
  'dx-f-ptsd'
].sort();

describe('یکپارچگی دانش درخت مادر تشخیص', () => {
  it('شمار گره‌های سطح اول ۶ و سطح دوم ۳۱ است و شناسه‌ها یکتا و غیرمتداخل‌اند', () => {
    expect(L1_NODES).toHaveLength(6);
    expect(L2_NODES).toHaveLength(31);
    expect(new Set(L1_IDS).size).toBe(6);
    expect(new Set(L2_IDS).size).toBe(31);
    for (const id of L1_IDS) expect(L2_IDS).not.toContain(id);
  });

  it('سطح گره‌ها ثابت است: سطح اول ۱ و سطح دوم ۲ و گره سطح دومی فیلد ملاک ندارد', () => {
    for (const node of L1_NODES) {
      expect(node.tier).toBe(1);
      expect('criteria' in node && Array.isArray(node.criteria)).toBe(true);
    }
    for (const node of L2_NODES) {
      expect(node.tier).toBe(2);
      expect('criteria' in node).toBe(false);
    }
  });

  it('هر گره سطح اول حداقل یک ملاک required دارد و هر cA tallyMode مشخص دارد', () => {
    for (const node of L1_NODES) {
      expect(node.criteria.length).toBeGreaterThan(0);
      expect(node.criteria.some((c) => c.required)).toBe(true);
      const ca = node.criteria.find((c) => c.id === `${node.id}.cA`);
      expect(ca).toBeDefined();
      expect(TALLY_MODES).toContain(ca!.tallyMode);
    }
  });

  it('ملاک cA ADHD دقیقاً minSymptoms 6 دارد و آیتم‌های شاهد آن با criteriaMap واقعی adhd.a1 و adhd.a2 برابر است', () => {
    const adhd = L1_NODES.find((n) => n.id === 'dx-a3-adhd');
    expect(adhd).toBeDefined();
    const ca = adhd!.criteria.find((c) => c.id === 'dx-a3-adhd.cA');
    expect(ca!.tallyMode).toBe('symptom_count');
    expect(ca!.minSymptoms).toBe(6);
    expect(ca!.minSymptoms).not.toBeNull();
    expect([...ca!.witnessItemRefs].sort()).toEqual(ADHD_UNIQUE_ITEM_REFS);
    expect(ca!.witnessItemRefs.length).toBe(ADHD_PINNED_ITEM_COUNT);
    expect(ADHD_UNIQUE_ITEM_REFS.length).toBe(ADHD_PINNED_ITEM_COUNT);
    expect(ca!.witnessToolKeys).toEqual(['ce-snap-iv-p-v1', 'ce-snap-iv-t-v1']);
    expect(ca!.engineCriterionIds).toEqual(['adhd.a1', 'adhd.a2']);
    expect(ca!.passScore).toBe(2);
  });

  it('شناسه‌های ملاک موتور در criteria_status واقعی‌اند؛ تنها استثنای بیرون از rules.ts شناسهٔ dcd.a است که در رکورد DSM موتور ثبت است', () => {
    const statusCriteria = L1_NODES.flatMap((n) => n.criteria).filter((c) => c.tallyMode === 'criteria_status');
    expect(statusCriteria.length).toBeGreaterThan(0);
    for (const criterion of statusCriteria) {
      for (const engineId of criterion.engineCriterionIds) {
        expect(ENGINE_CRITERION_IDS.has(engineId)).toBe(true);
      }
    }
    const outsideRules = [...new Set(statusCriteria.flatMap((c) => [...c.engineCriterionIds]))].filter((id) => !RULES_CRITERION_IDS.has(id));
    expect(outsideRules).toEqual(['dcd.a']);
    expect(DSM_CRITERION_IDS.has('dcd.a')).toBe(true);
  });

  it('تقسیم tallyMode پین‌شده است — پس از موج شرح‌حال نسخهٔ ۴: شش ملاک a3.cB و a3.cC و a3.cE و a5-*/cC از دستی به ماشینی رفتند', () => {
    const all = L1_NODES.flatMap((n) => n.criteria);
    expect(all).toHaveLength(26);
    const actual: Record<string, number> = {};
    for (const mode of TALLY_MODES) actual[mode] = all.filter((c) => c.tallyMode === mode).length;
    expect(actual).toEqual(TALLY_MODE_SPLIT_PINNED);
  });

  it('ملاک‌های manual_unavailable و exclusion و anamnesis_v4 هیچ شناسهٔ ملاک موتور ندارند', () => {
    const manualCriteria = L1_NODES.flatMap((n) => n.criteria).filter((c) => c.tallyMode === 'manual_unavailable' || c.tallyMode === 'exclusion' || c.tallyMode === 'anamnesis_v4');
    expect(manualCriteria.length).toBeGreaterThan(0);
    for (const criterion of manualCriteria) {
      expect(criterion.engineCriterionIds).toHaveLength(0);
    }
  });

  it('شش ملاک anamnesis_v4 دقیقاً به کلیدهای شرح‌حال نسخهٔ ۴ نگاشت شده‌اند و شکاف و ابزار شاهد پین‌شده است', () => {
    const v4 = L1_NODES.flatMap((n) => n.criteria).filter((c) => c.tallyMode === 'anamnesis_v4');
    const byId = new Map(v4.map((c) => [c.id, c]));
    expect([...byId.keys()].sort()).toEqual(['dx-a3-adhd.cB', 'dx-a3-adhd.cC', 'dx-a3-adhd.cE', 'dx-a5-math.cC', 'dx-a5-read.cC', 'dx-a5-write.cC']);
    expect(byId.get('dx-a3-adhd.cB')?.witnessItemRefs).toEqual(['onset_before_12']);
    expect(byId.get('dx-a3-adhd.cC')?.witnessItemRefs).toEqual(['duration_months']);
    expect(byId.get('dx-a3-adhd.cE')?.witnessItemRefs).toEqual(['impairment_visible']);
    expect(byId.get('dx-a5-read.cC')?.witnessItemRefs).toEqual(['school_onset']);
    expect(byId.get('dx-a5-write.cC')?.witnessItemRefs).toEqual(['school_onset']);
    expect(byId.get('dx-a5-math.cC')?.witnessItemRefs).toEqual(['school_onset']);
    for (const c of v4) {
      expect(c.witnessToolKeys, c.id).toEqual(['ce-anamnesis-v4']);
      expect(c.gapFa, c.id).toBe(ANAMNESIS_V4_GAP_FA);
      expect(c.required, c.id).toBe(true);
      expect(c.engineCriterionIds).toHaveLength(0);
    }
  });

  it('هر گره سطح دوم referToFa غیرخالی دارد و شکایت‌هایش فقط از DX_COMPLAINT_CODES است', () => {
    for (const node of L2_NODES) {
      expect(node.referToFa.trim().length).toBeGreaterThan(0);
      for (const code of node.complaints) {
        expect(DX_COMPLAINT_CODES).toContain(code);
      }
    }
  });

  it('پرچم ارجاع همیشگی دقیقاً با فهرست پین‌شدهٔ بخش دوازدهم برابر است', () => {
    const actual = L2_NODES.filter((n) => n.alwaysRefer).map((n) => n.id).sort();
    expect(actual).toEqual(ALWAYS_REFER_PINNED);
    expect(actual).toHaveLength(24);
  });

  it('هر کد شکایت درخت به حداقل یک گره می‌رسد به‌جز in-regression و in-multi که عمداً در هیچ گره‌ای نیستند', () => {
    const covered = new Set([...L1_NODES, ...L2_NODES].flatMap((n) => [...n.complaints]));
    for (const code of DX_COMPLAINT_CODES) {
      if (code === 'in-regression' || code === 'in-multi') continue;
      expect(covered.has(code)).toBe(true);
    }
    expect(covered.has('in-regression')).toBe(false);
    expect(covered.has('in-multi')).toBe(false);
    for (const node of [...L1_NODES, ...L2_NODES]) {
      expect(node.complaints).not.toContain('in-regression');
      expect(node.complaints).not.toContain('in-multi');
    }
  });
});
