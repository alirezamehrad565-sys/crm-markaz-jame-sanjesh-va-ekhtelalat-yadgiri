import { describe, expect, it } from 'vitest';
import { STAGE_VISUALS, stageVisualFor, stageStimViewOf } from '../stages';
import { stimLabelOf } from '../pure';

const WARM = ['yellow', 'red', 'orange'];
const COOL = ['blue', 'purple', 'green'];

describe('امضای دیداری مرحله‌ها', () => {
  it('شش مرحله هم‌خوان با شناسه‌های StageDef (s1..s6) امضا دارند — قرارداد گرم/سرد فقط تا s5', () => {
    expect(Object.keys(STAGE_VISUALS).sort()).toEqual(['s1', 's2', 's3', 's4', 's5', 's6']);
    for (const id of ['s1', 's2', 's3', 's4', 's5']) {
      const v = STAGE_VISUALS[id];
      expect(v.go.shape).toBeTruthy();
      expect(v.nogo.shape).not.toBe(v.go.shape);
      expect(WARM).toContain(v.go.color);
      expect(COOL).toContain(v.nogo.color);
    }
  });

  it('مرحلهٔ ۶ (هم‌رنگ‌ها) — ناگو هم‌رنگ گوست؛ تمایز فقط با شکل', () => {
    expect(STAGE_VISUALS.s6).toEqual({ go: { shape: 'heart', color: 'green' }, nogo: { shape: 'boat', color: 'green' } });
    expect(STAGE_VISUALS.s6.go.color).toBe(STAGE_VISUALS.s6.nogo.color);
    expect(STAGE_VISUALS.s6.nogo.shape).not.toBe(STAGE_VISUALS.s6.go.shape);
  });

  it('مرحلهٔ ۵ (قهرمان) جفت کلاسیک آموزش است — ستارهٔ زرد/مربع آبی', () => {
    expect(STAGE_VISUALS.s5).toEqual({ go: { shape: 'star', color: 'yellow' }, nogo: { shape: 'square', color: 'blue' } });
  });

  it('شناسهٔ ناشناخته/تهی = null — محرک authored عیناً نمایش داده می‌شود', () => {
    expect(stageVisualFor(null)).toBeNull();
    expect(stageVisualFor(undefined)).toBeNull();
    expect(stageVisualFor('')).toBeNull();
    expect(stageVisualFor('hack')).toBeNull();
    expect(stageVisualFor('s3')).toEqual(STAGE_VISUALS.s3);
  });

  it('نمای محرک: شکل/رنگ مرحله روی stim authored می‌نشیند و بقیهٔ فیلدها می‌مانند', () => {
    const authored = { shape: 'star', color: 'yellow', note: 'x' };
    const goView = stageStimViewOf(authored, true, 's4');
    expect(goView).toEqual({ shape: 'rocket', color: 'orange', note: 'x' });
    const nogoView = stageStimViewOf(authored, false, 's4');
    expect(nogoView).toEqual({ shape: 'ufo', color: 'purple', note: 'x' });
  });

  it('بی‌مرحله: کپیِ محرک authored — هیچ دست‌کاری‌ای؛ با مرحله: امضا حتی روی stim تهی می‌نشیند', () => {
    const authored = { shape: 'star', color: 'yellow' };
    expect(stageStimViewOf(authored, true, null)).toEqual(authored);
    expect(stageStimViewOf(undefined, false, 's2')).toEqual({ shape: 'butterfly', color: 'purple' });
    const v = stageStimViewOf(authored, true, 's1') as { shape: string };
    v.shape = 'hack';
    expect(STAGE_VISUALS.s1.go.shape).not.toBe('hack');
  });

  it('برچسب فارسی امضاها — قدم آموزش با همین برچسب هم‌خوان است', () => {
    expect(stimLabelOf(STAGE_VISUALS.s1.go)).toBe('ماهی نارنجی');
    expect(stimLabelOf(STAGE_VISUALS.s1.nogo)).toBe('خرچنگ آبی');
    expect(stimLabelOf(STAGE_VISUALS.s2.go)).toBe('گل قرمز');
    expect(stimLabelOf(STAGE_VISUALS.s2.nogo)).toBe('پروانه بنفش');
    expect(stimLabelOf(STAGE_VISUALS.s3.go)).toBe('بادکنک زرد');
    expect(stimLabelOf(STAGE_VISUALS.s3.nogo)).toBe('ابر آبی');
    expect(stimLabelOf(STAGE_VISUALS.s4.go)).toBe('موشک نارنجی');
    expect(stimLabelOf(STAGE_VISUALS.s4.nogo)).toBe('بشقاب‌پرنده بنفش');
    expect(stimLabelOf(STAGE_VISUALS.s5.go)).toBe('ستاره زرد');
    expect(stimLabelOf(STAGE_VISUALS.s5.nogo)).toBe('مربع آبی');
  });

  it('برچسب فارسی امضای مرحلهٔ ۶', () => {
    expect(stimLabelOf(STAGE_VISUALS.s6.go)).toBe('قلب سبز');
    expect(stimLabelOf(STAGE_VISUALS.s6.nogo)).toBe('قایق سبز');
  });
});
