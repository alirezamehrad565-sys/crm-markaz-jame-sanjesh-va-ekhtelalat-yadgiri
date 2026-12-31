import { describe, it, expect } from 'vitest';
// @ts-ignore
import { normalizePhoneValue, pickActiveLinkCode, relationLabel, TIMELINE_PHASE_META, arcadeRowLineFa, arcadeGameTitleOf, resolveProfileTab, profileTabItems, sessionKindOf, groupSessions, filterSessions, sessionRowModel, SESSION_GROUP_DEFS, SESSION_STATE_LABELS } from '../../public/assets/js/views/student-profile.js';

describe('منطق خالص پرونده دانش‌آموز (student-profile.js — behavioral)', () => {
  it('normalizePhoneValue — ارقام فارسی/عربی به لاتین، حذف هر جداکننده، حفظ + بین‌المللی', () => {
    expect(normalizePhoneValue('۰۹۱۲-۳۴۵ ۶۷۸۹')).toBe('09123456789');
    expect(normalizePhoneValue('+98 912 345 6789')).toBe('+989123456789');
    expect(normalizePhoneValue('tel: ۰۹۱۲/۳۴۵۶۷۸۹')).toBe('09123456789');
    expect(normalizePhoneValue('')).toBe('');
    expect(normalizePhoneValue(null)).toBe('');
    expect(normalizePhoneValue(undefined)).toBe('');
  });

  it('pickActiveLinkCode — اولویت قراردادی: pending > linked > نخستین > null', () => {
    const mk = (code: string, status: string) => ({ code, status });
    expect(pickActiveLinkCode([mk('L', 'linked'), mk('P', 'pending')])).toBe('P');
    expect(pickActiveLinkCode([mk('L1', 'linked'), mk('L2', 'linked')])).toBe('L1');
    expect(pickActiveLinkCode([mk('R', 'revoked'), mk('X', 'expired')])).toBe('R');
    expect(pickActiveLinkCode([])).toBeNull();
  });

  it('relationLabel — نگاشت فارسی + fallback هویت‌ساز', () => {
    expect(relationLabel('father')).toBe('پدر');
    expect(relationLabel('mother')).toBe('مادر');
    expect(relationLabel('other')).toBe('سایر');
    expect(relationLabel('guardian')).toBe('guardian');
    expect(relationLabel(undefined)).toBe('—');
  });

  it('TIMELINE_PHASE_META — پنج فاز قراردادی خط زمانی با برچسب فارسی (۱.۲۷.۱۲۱: بدون «پراکنده»)', () => {
    const phases = Object.keys(TIMELINE_PHASE_META);
    expect(phases).toEqual(['screening', 'assessment', 'plan', 'treatment', 'review']);
    for (const p of phases) {
      expect(TIMELINE_PHASE_META[p as keyof typeof TIMELINE_PHASE_META].label.length).toBeGreaterThan(0);
      expect(TIMELINE_PHASE_META[p as keyof typeof TIMELINE_PHASE_META].icon.length).toBeGreaterThan(0);
    }
    expect(TIMELINE_PHASE_META.treatment.label).toBe('دوره درمان');
  });
});

describe('خط نتیجه arcade در پروفایل دانش‌آموز (arcadeRowLineFa — ADADKHANEH-SERVER-CONTRACT بند ۴)', () => {
  const rowOf = (metricsJson: string, endState = 'completed') => ({
    created_at: '2026-12-05T08:30:00Z',
    end_state: endState,
    metrics_json: metricsJson
  });

  it('پایان موفق عددخانه: تاریخ؛ عنوان؛ کاشی؛ حرکت — بدون ستاره و بدون رقم لاتین', () => {
    const line = arcadeRowLineFa(rowOf(JSON.stringify({ best_tile: 64, moves_count: 312, stars: 2, passed: 1 })), 'عددخانه');
    expect(line).toBe('۱۴۰۵/۰۹/۱۴؛ عددخانه؛ کاشی ۶۴؛ ۳۱۲ حرکت');
    expect(line).not.toContain('ستاره');
    expect(line).not.toMatch(/[0-9]/);
  });

  it('ناتمام عددخانه: همان خط بازی‌ناخنژاد «عنوان — ناتمام»', () => {
    const line = arcadeRowLineFa(rowOf(JSON.stringify({ best_tile: 8, moves_count: 3 }), 'abandoned'), 'عددخانه');
    expect(line).toBe('۱۴۰۵/۰۹/۱۴؛ عددخانه — ناتمام');
    expect(line).not.toMatch(/[0-9]/);
  });

  it('ترمز دست‌نخورده: تاریخ؛ عنوان؛ زمان ایست؛ نرخ ایست — ستاره همچنان نمی‌آید', () => {
    const line = arcadeRowLineFa(rowOf(JSON.stringify({
      ssrt_ms: 187, ssrt_valid: 1, stop_rate: 0.727, go_count: 41, stop_count: 12,
      final_ssd_ms: 300, median_go_rt_ms: 487, stars: 2, passed: 1
    })), 'ترمز');
    expect(line).toBe('۱۴۰۵/۰۹/۱۴؛ ترمز؛ زمان ایست ۱۸۷ میلی‌ثانیه؛ نرخ ایست ۷۳ درصد');
    expect(line).not.toContain('ستاره');
  });

  it('پایان موفق برج: تاریخ؛ عنوان؛ سطح؛ حرکت — بدون ستاره و بدون رقم لاتین (TOWER-SERVER-CONTRACT مورد ۱۰)', () => {
    const line = arcadeRowLineFa(rowOf(JSON.stringify({ moves_total: 14, perfect_problems: 2, levels_done: 3, stars: 2, passed: 1 })), 'برج برنامه‌ریزی');
    expect(line).toBe('۱۴۰۵/۰۹/۱۴؛ برج برنامه‌ریزی؛ ۳ سطح؛ ۱۴ حرکت');
    expect(line).not.toContain('ستاره');
    expect(line).not.toMatch(/[0-9]/);
    expect(line).toMatch(/[۰-۹]/);
  });

  it('ناتمام برج: همان خط بازی‌ناخنژاد «تاریخ؛ عنوان — ناتمام»', () => {
    const line = arcadeRowLineFa(rowOf(JSON.stringify({ moves_total: 9, levels_done: 2, stars: 2 }), 'abandoned'), 'برج برنامه‌ریزی');
    expect(line).toBe('۱۴۰۵/۰۹/۱۴؛ برج برنامه‌ریزی — ناتمام');
    expect(line).not.toMatch(/[0-9]/);
  });

  it('برج تخریب‌شده پروفایل: بدون levels_done و moves_total خط کوتاه تاریخ؛ عنوان می‌ماند', () => {
    const line = arcadeRowLineFa(rowOf(JSON.stringify({ stars: 2, passed: 1 })), 'برج برنامه‌ریزی');
    expect(line).toBe('۱۴۰۵/۰۹/۱۴؛ برج برنامه‌ریزی');
    expect(line).not.toContain('ستاره');
  });
});

describe('خط نتیجه arcade در پروفایل (هفت بازی بازپیوسته — ARCADE-RECONNECT-DESIGN بند ۵)', () => {
  const rowOf = (metricsJson: string, endState = 'completed') => ({
    created_at: '2026-12-05T08:30:00Z',
    end_state: endState,
    metrics_json: metricsJson
  });

  it('چراغ واکنش: میانه زمان واکنش (RT)؛ خطای حذف (اومیشن) — بدون ستاره؛ ناتمام همان خط بازی‌ناخنژاد', () => {
    const line = arcadeRowLineFa(rowOf(JSON.stringify({ srt_median_ms: 876, srt_fastest_ms: 412, srt_omissions: 2, srt_trials: 60, srt_omission_rate: 0.04, stars: 2, passed: 1 })), 'چراغ واکنش');
    expect(line).toBe('۱۴۰۵/۰۹/۱۴؛ چراغ واکنش؛ میانه زمان واکنش (RT) ۸۷۶ میلی‌ثانیه؛ خطای حذف (اومیشن) ۴ درصد');
    expect(line).not.toContain('ستاره');
    expect(line).not.toMatch(/[0-9]/);
    expect(arcadeRowLineFa(rowOf(JSON.stringify({ srt_median_ms: 876, srt_omission_rate: 0.04, stars: 2 }), 'abandoned'), 'چراغ واکنش')).toBe('۱۴۰۵/۰۹/۱۴؛ چراغ واکنش — ناتمام');
  });

  it('جفت‌یاب چهره‌ها: جفت؛ برگشت کارت — بدون ستاره و بدون رقم لاتین', () => {
    const line = arcadeRowLineFa(rowOf(JSON.stringify({ mm_flips: 23, mm_pairs: 8, mm_phase: 3, passed: 1 })), 'جفت‌یاب چهره‌ها');
    expect(line).toBe('۱۴۰۵/۰۹/۱۴؛ جفت‌یاب چهره‌ها؛ ۸ جفت؛ ۲۳ برگشت کارت');
    expect(line).not.toContain('ستاره');
    expect(line).not.toMatch(/[0-9]/);
    expect(line).toMatch(/[۰-۹]/);
  });

  it('دنبال‌رو: همراهی هدف — بدون ستاره و بدون رقم لاتین', () => {
    const line = arcadeRowLineFa(rowOf(JSON.stringify({ pr_on_target_mean: 63, pr_on_target_round1: 58, pr_on_target_round2: 68, stars: 3, passed: 1 })), 'دنبال‌رو');
    expect(line).toBe('۱۴۰۵/۰۹/۱۴؛ دنبال‌رو؛ همراهی هدف ۶۳ درصد');
    expect(line).not.toContain('ستاره');
    expect(line).not.toMatch(/[0-9]/);
    expect(line).toMatch(/[۰-۹]/);
  });

  it('ن‌پشت فضایی: دوپشتی و یک‌پشتی؛ دقت — بدون ستاره و بدون رقم لاتین', () => {
    const two = arcadeRowLineFa(rowOf(JSON.stringify({ nb_n_level: 2, nb_scored: 40, nb_correct: 34, nb_hits: 30, nb_misses: 3, nb_false_alarms: 1, nb_accuracy: 0.85, passed: 1 })), 'ن‌پشت فضایی');
    expect(two).toBe('۱۴۰۵/۰۹/۱۴؛ ن‌پشت فضایی؛ دوپشتی (ان‌بک)؛ دقت ۸۵ درصد');
    const one = arcadeRowLineFa(rowOf(JSON.stringify({ nb_n_level: 1, nb_accuracy: 0.85, passed: 1 })), 'ن‌پشت فضایی');
    expect(one).toBe('۱۴۰۵/۰۹/۱۴؛ ن‌پشت فضایی؛ یک‌پشتی (ان‌بک)؛ دقت ۸۵ درصد');
    expect(two).not.toContain('ستاره');
    expect(two).not.toMatch(/[0-9]/);
    expect(two).toMatch(/[۰-۹]/);
  });

  it('تنگرام: سطح؛ قطعه جاافتاده — بدون ستاره و بدون رقم لاتین', () => {
    const line = arcadeRowLineFa(rowOf(JSON.stringify({ tg_levels_done: 4, tg_pieces_total: 12, tg_pieces_placed: 12, passed: 1 })), 'تنگرام');
    expect(line).toBe('۱۴۰۵/۰۹/۱۴؛ تنگرام؛ ۴ سطح؛ ۱۲ قطعه جاافتاده');
    expect(line).not.toContain('ستاره');
    expect(line).not.toMatch(/[0-9]/);
    expect(line).toMatch(/[۰-۹]/);
  });

  it('مسیر پیوند: گام؛ لمس نادرست — بدون ستاره و بدون رقم لاتین', () => {
    const line = arcadeRowLineFa(rowOf(JSON.stringify({ tr_wrong_taps: 2, tr_long_pauses: 0, tr_steps_total: 20, stars: 2, passed: 1 })), 'مسیر پیوند');
    expect(line).toBe('۱۴۰۵/۰۹/۱۴؛ مسیر پیوند؛ ۲۰ گام؛ ۲ لمس نادرست');
    expect(line).not.toContain('ستاره');
    expect(line).not.toMatch(/[0-9]/);
    expect(line).toMatch(/[۰-۹]/);
  });

  it('نگهبان توجه: نرخ مهار پاسخ نادرست؛ خطای حذف (اومیشن) — بدون ستاره و بدون رقم لاتین', () => {
    const line = arcadeRowLineFa(rowOf(JSON.stringify({ vg_hits: 45, vg_commissions: 3, vg_omissions: 2, vg_nogo: 50, vg_inhib_rate: 0.78, vg_omission_rate: 0.06, stars: 2, passed: 1 })), 'نگهبان توجه');
    expect(line).toBe('۱۴۰۵/۰۹/۱۴؛ نگهبان توجه؛ نرخ مهار پاسخ نادرست ۷۸ درصد؛ خطای حذف (اومیشن) ۶ درصد');
    expect(line).not.toContain('ستاره');
    expect(line).not.toMatch(/[0-9]/);
    expect(line).toMatch(/[۰-۹]/);
  });
});

describe('حل عنوان بازی در پروفایل — نقشه میراث (موج ۱۹، قرارداد §۶)', () => {
  const titleOf = arcadeGameTitleOf as (slug: unknown) => Promise<string>;

  it('چهار اسلاگ بازنشسته با نقشه LEGACY_ARCADE_TITLES خوانده می‌شوند', async () => {
    expect(await titleOf('2048-fa')).toBe('عددخانه (بازنشسته)');
    expect(await titleOf('tangram-fa')).toBe('تنگرام (بازنشسته)');
    expect(await titleOf('tower-fa')).toBe('برج برنامه‌ریزی (بازنشسته)');
    expect(await titleOf('memory-match-fa')).toBe('جفت‌یاب چهره‌ها (بازنشسته)');
  });

  it('بازی‌های زنده از ARCADE_GAMES و کوتاه‌بُرد دستی دست‌نخورده می‌مانند', async () => {
    expect(await titleOf('alertness-fa')).toBe('چراغ واکنش');
    expect(await titleOf('spatial-nback-fa')).toBe('حافظه مکان');
    expect(await titleOf('stop-signal-fa')).toBe('ترمز');
  });

  it('اسلاگ ناشناخته و ورودی نامعتبر: خود اسلاگ / «—»', async () => {
    expect(await titleOf('unknown-slug')).toBe('unknown-slug');
    expect(await titleOf('  ')).toBe('—');
    expect(await titleOf(null)).toBe('—');
  });

  it('resolveProfileTab ۱.۳۰.۱۹ — اطلاعات پایه پیش‌فرض؛ پیوندهای کهنهٔ story/path به اطلاعات پایه؛ mode=work به تفسیر بالینی؛ گیت بالینی', () => {
    expect(resolveProfileTab(undefined)).toBe('info');
    expect(resolveProfileTab('story')).toBe('info');
    expect(resolveProfileTab('path')).toBe('info');
    expect(resolveProfileTab('followups')).toBe('timeline');
    expect(resolveProfileTab('games')).toBe('sessions');
    expect(resolveProfileTab('exercises')).toBe('sessions');
    expect(resolveProfileTab('docs')).toBe('docs');
    expect(resolveProfileTab('nonsense')).toBe('info');
    expect(resolveProfileTab('clinical', { canSeeClinical: false })).toBe('info');
    expect(resolveProfileTab('narrative', { canSeeClinical: false })).toBe('info');
    expect(resolveProfileTab('clinical', { canSeeClinical: true })).toBe('clinical');
    expect(resolveProfileTab('story', { mode: 'work', canSeeClinical: true })).toBe('clinical');
    expect(resolveProfileTab('story', { mode: 'work', canSeeClinical: false })).toBe('info');
    expect(resolveProfileTab('info', { mode: 'work', canSeeClinical: true })).toBe('info');
  });

  it('profileTabItems ۱.۳۰.۱۹ — ترتیب: اطلاعات پایه، جلسات، ارتباطات، مدارک، (بالینی)، تاریخچه؛ شمارش جلسات/مدارک در برچسب', () => {
    const base = profileTabItems({});
    expect(base.map((t: any) => t.key)).toEqual(['info', 'sessions', 'comms', 'docs', 'timeline']);
    expect(base.map((t: any) => t.label)).toEqual(['اطلاعات پایه', 'جلسات و تمرین‌ها', 'ارتباطات', 'مدارک', 'تاریخچه']);
    const full = profileTabItems({ canSeeClinical: true, auxDone: true, appointmentsCount: 7, docsCount: 3, onSelect: () => {} });
    expect(full.map((t: any) => t.key)).toEqual(['info', 'sessions', 'comms', 'docs', 'clinical', 'narrative', 'timeline']);
    expect(full.find((t: any) => t.key === 'sessions')?.label).toBe('جلسات و تمرین‌ها (۷)');
    expect(full.find((t: any) => t.key === 'docs')?.label).toBe('مدارک (۳)');
    expect(full.every((t: any) => typeof t.onSelect === 'function')).toBe(true);
    expect(full.some((t: any) => t.key === 'story')).toBe(false);
  });
});

describe('توابع خالص تب جلسات (گام ۷ موج ۲۰ — sessionKindOf/groupSessions/filterSessions)', () => {
  const NOW = Date.parse('2026-12-31T08:00:00Z');
  const notes = new Set(['n2']);
  const appt = (id: string, startAt: string, status = 'scheduled', myAttendance: any = null) => ({
    appointmentId: id, startAt, status, myAttendance, staffName: 'کارمند یک'
  });

  it('sessionKindOf — شش وضعیت قراردادی: لغو/پیش‌رو/غایب/برگزارشده/بدون‌گزارش/در انتظار', () => {
    expect(sessionKindOf(appt('a1', '2026-12-25T09:00:00Z', 'cancelled'), NOW, notes)).toBe('cancelled');
    expect(sessionKindOf(appt('a2', '2027-01-05T09:00:00Z'), NOW, notes)).toBe('upcoming');
    expect(sessionKindOf(appt('a3', '2026-12-20T09:00:00Z', 'scheduled', 'absent'), NOW, notes)).toBe('absent');
    expect(sessionKindOf(appt('n2', '2026-12-20T09:00:00Z', 'scheduled', 'present'), NOW, notes)).toBe('noted');
    expect(sessionKindOf(appt('a4', '2026-12-20T09:00:00Z', 'scheduled', 'present'), NOW, notes)).toBe('noref');
    expect(sessionKindOf(appt('a5', '2026-12-20T09:00:00Z', 'scheduled', null), NOW, notes)).toBe('pending');
    expect(sessionKindOf(null, NOW, notes)).toBe('cancelled');
  });

  it('groupSessions — جلسهٔ بعدی اولین آیندهٔ غیرلغو است و گروه‌ها همهٔ نوبت‌ها را می‌پوشانند', () => {
    const list = [
      appt('n2', '2026-12-20T09:00:00Z', 'scheduled', 'present'),
      appt('a3', '2026-12-22T09:00:00Z', 'scheduled', 'absent'),
      appt('a2', '2027-01-05T09:00:00Z'),
      appt('a1', '2026-12-25T09:00:00Z', 'cancelled')
    ];
    const g = groupSessions(list, NOW, notes);
    expect(g.next?.appointmentId).toBe('a2');
    expect(g.all.map((x: any) => x.appointmentId)).toEqual(['n2', 'a3', 'a1', 'a2']);
    const countAll = g.groups.reduce((acc: number, gr: any) => acc + gr.items.length, 0);
    expect(countAll).toBe(list.length);
    expect(g.groups.find((x: any) => x.key === 'done')?.items.map((x: any) => x.appointmentId)).toEqual(['n2']);
    expect(g.groups.find((x: any) => x.key === 'lost')?.items.map((x: any) => x.appointmentId)).toEqual(['a3', 'a1']);
    expect(groupSessions([], NOW, notes).next).toBeNull();
  });

  it('filterSessions — کلیدها به همان گروه‌های SESSION_GROUP_DEFS می‌خورند و ناشناخته کل فهرست را می‌دهد', () => {
    const list = [appt('n2', '2026-12-20T09:00:00Z', 'scheduled', 'present'), appt('a2', '2027-01-05T09:00:00Z')];
    expect(filterSessions(list, 'done', NOW, notes).map((x: any) => x.appointmentId)).toEqual(['n2']);
    expect(filterSessions(list, 'upcoming', NOW, notes).map((x: any) => x.appointmentId)).toEqual(['a2']);
    expect(filterSessions(list, 'all', NOW, notes).length).toBe(2);
    expect(filterSessions(list, 'nonsense', NOW, notes).length).toBe(2);
  });

  it('sessionRowModel — مدل ردیف با تاریخ/زمان فارسی و برچسب وضعیت خوانا', () => {
    const m = sessionRowModel(appt('n2', '2026-12-20T09:00:00Z', 'scheduled', 'present'), NOW, notes);
    expect(m.id).toBe('n2');
    expect(m.kind).toBe('noted');
    expect(m.kindLabel).toBe(SESSION_STATE_LABELS.noted);
    expect(m.hasNote).toBe(true);
    expect(m.staffName).toBe('کارمند یک');
    expect(m.dateFa).toMatch(/[۰-۹]/);
    expect(m.dateFa).not.toMatch(/[0-9]/);
  });

  it('SESSION_GROUP_DEFS — چهار گروه با برچسب فارسی و پوشش کامل وضعیت‌ها', () => {
    expect(SESSION_GROUP_DEFS.map((g: any) => g.key)).toEqual(['upcoming', 'done', 'pending', 'lost']);
    const covered = new Set(SESSION_GROUP_DEFS.flatMap((g: any) => g.kinds));
    for (const k of Object.keys(SESSION_STATE_LABELS)) expect(covered.has(k as any)).toBe(true);
  });
});
