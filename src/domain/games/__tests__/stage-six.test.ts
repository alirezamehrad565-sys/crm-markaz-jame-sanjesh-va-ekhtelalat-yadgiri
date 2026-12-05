import { describe, it, expect } from 'vitest';
import {
  NUMLINE_STAGE_MAX,
  STAGE_TOTAL,
  STAGE_VISUALS,
  bandCapOf,
  currentStageOf,
  numlineItemInStage,
  schulteItemInStage,
  stageByIndex,
  stageProgressOfKind,
  stageStimViewOf,
  stageVisualFor
} from '../stages';
import { GAME_KINDS } from '../registry';
import type { GameKind } from '../stages';
import type { StageHistoryRow } from '../stages';

const accuracyRows = (stageIds: string[], accuracy = 90): StageHistoryRow[] =>
  stageIds.map((stage_id) => ({
    stage_id,
    validity: 'valid',
    correct_go_pct: null,
    correct_nogo_pct: null,
    accuracy,
    nback_match_pct: 90
  }));

const goNogoRows = (stageIds: string[], go = 90, nogo = 88): StageHistoryRow[] =>
  stageIds.map((stage_id) => ({
    stage_id,
    validity: 'valid',
    correct_go_pct: go,
    correct_nogo_pct: nogo,
    accuracy: null
  }));

describe('نردبان شش‌مرحله‌ای — s6 فقط برای گونوگو و خط عددی و شولته در باند ۷–۱۲', () => {
  it('STAGE_TOTAL شش است و گونوگو باند ۷–۱۲ دقیقاً شش مرحله دارد؛ s6 «هم‌رنگ‌ها» با overrides عین s5', () => {
    expect(STAGE_TOTAL).toBe(6);
    expect(GAME_KINDS.gonogo.stageList('7-12').map((s) => s.id)).toEqual(['s1', 's2', 's3', 's4', 's5', 's6']);
    const s6 = stageByIndex('7-12', 6, 'gonogo')!;
    expect(s6.title_fa).toBe('هم‌رنگ‌ها');
    expect(s6.index).toBe(6);
    expect(s6.difficulty).toBe(6);
    expect(s6.overrides).toEqual(stageByIndex('7-12', 5, 'gonogo')!.overrides);
    expect(s6.overrides).toEqual({
      response_window_go_ms: 1000,
      response_window_nogo_ms: 1000,
      isi_min_ms: 600,
      isi_max_ms: 900,
      fixation_ms: 350
    });
  });

  it('گونوگو باند ۴–۶ پنج‌تایی می‌ماند — s6 ندارد؛ استخر آیتم s6 همان استخر s5 است (اهرم فقط دیداری)', () => {
    expect(GAME_KINDS.gonogo.stageList('4-6').map((s) => s.id)).toEqual(['s1', 's2', 's3', 's4', 's5']);
    expect(stageByIndex('4-6', 6, 'gonogo')).toBeNull();
    expect(GAME_KINDS.gonogo.itemInStage({}, 's6')).toBe(true);
  });

  it('خط عددی: زنجیرهٔ سقف جاده ۱۰/۲۰/۵۰/۱۰۰/۱۰۰/۱۰۰۰ — s5 هم‌سقف s4 می‌ماند تا استخرش عیناً امروز بماند', () => {
    expect(NUMLINE_STAGE_MAX).toEqual({ s1: 10, s2: 20, s3: 50, s4: 100, s5: 100, s6: 1000 });
    const s6 = stageByIndex('7-12', 6, 'numline')!;
    expect(s6.title_fa).toBe('جادهٔ هزارها');
    expect(s6.difficulty).toBe(6);
    expect(s6.overrides).toEqual({});
    const ranged = (max: number) => ({ range: [0, max] as [number, number] });
    expect(numlineItemInStage(ranged(100), 's5')).toBe(true);
    expect(numlineItemInStage(ranged(100), 's6')).toBe(true);
    expect(numlineItemInStage(ranged(1000), 's5')).toBe(false);
    expect(numlineItemInStage(ranged(1000), 's6')).toBe(true);
  });

  it('شولته باند ۷–۱۲ شش مرحله با سقف اندازهٔ ۷؛ گروه‌های s6 بانک ۲ فقط e7 و g7', () => {
    expect(GAME_KINDS.schulte.levers.bank_caps).toEqual({ s1: 3, s2: 4, s3: 5, s4: 6, s5: null, s6: 7 });
    expect(GAME_KINDS.schulte.stageList('7-12').map((s) => s.id)).toEqual(['s1', 's2', 's3', 's4', 's5', 's6']);
    expect(GAME_KINDS.schulte.stageList('4-6').map((s) => s.id)).toEqual(['s1', 's2', 's3', 's4', 's5']);
    expect(stageByIndex('7-12', 6, 'schulte')!.title_fa).toBe('۷×۷ و گوربوف بزرگ‌تر');
    const e7 = { id: 's2-train-e7-01', stim: { cols: 7, rows: 7, mode: 'ascending', band: 'e7' } };
    const g7 = { id: 's2-train-g7-01', stim: { cols: 7, rows: 7, mode: 'gorbov', band: 'g7' } };
    const c5 = { id: 's2-train-c-01', stim: { cols: 5, rows: 5, mode: 'ascending' } };
    const d6 = { id: 's2-train-d-01', stim: { cols: 6, rows: 6, mode: 'ascending' } };
    expect(schulteItemInStage(e7, 's6')).toBe(true);
    expect(schulteItemInStage(e7, 's5')).toBe(false);
    expect(schulteItemInStage(e7, 's4')).toBe(false);
    expect(schulteItemInStage(g7, 's6')).toBe(true);
    expect(schulteItemInStage(g7, 's5')).toBe(false);
    expect(schulteItemInStage(c5, 's2')).toBe(true);
    expect(schulteItemInStage(c5, 's6')).toBe(false);
    expect(schulteItemInStage(d6, 's4')).toBe(true);
    expect(schulteItemInStage(d6, 's6')).toBe(false);
  });

  it('بانک ۱ در s6 هرگز نیست — فهرست مجاز تهی حتی برای گروه g؛ پروب به همهٔ مرحله‌ها می‌آید', () => {
    const g1 = { id: 's1-train-g-01', stim: { cols: 5, rows: 5, mode: 'gorbov' } };
    const a1 = { id: 's1-train-a-01', stim: { cols: 3, rows: 3, mode: 'ascending' } };
    expect(schulteItemInStage(g1, 's5')).toBe(true);
    expect(schulteItemInStage(g1, 's6')).toBe(false);
    expect(schulteItemInStage(a1, 's1')).toBe(true);
    expect(schulteItemInStage(a1, 's6')).toBe(false);
    expect(schulteItemInStage({ id: 's2-probe-x', phase: 'probe', stim: { cols: 7, rows: 7 } }, 's6')).toBe(true);
  });

  it('امضای دیداری s6 — ناگو هم‌رنگ گوست و امضا روی محرک authored می‌نشیند', () => {
    expect(stageVisualFor('s6')).toEqual({ go: { shape: 'heart', color: 'green' }, nogo: { shape: 'boat', color: 'green' } });
    expect(STAGE_VISUALS.s6.go.color).toBe(STAGE_VISUALS.s6.nogo.color);
    expect(STAGE_VISUALS.s6.go.shape).not.toBe(STAGE_VISUALS.s6.nogo.shape);
    expect(stageStimViewOf({ shape: 'star', color: 'yellow', note: 'x' }, true, 's6')).toEqual({ shape: 'heart', color: 'green', note: 'x' });
    expect(stageStimViewOf({ shape: 'star', color: 'yellow', note: 'x' }, false, 's6')).toEqual({ shape: 'boat', color: 'green', note: 'x' });
  });

  it('سقف باند سه نوع‌بازی هدف دست‌نخورده است — کودک ۴–۶ هرگز به s6 نمی‌رسد', () => {
    expect(GAME_KINDS.gonogo.levers.band_caps).toEqual({ '4-6': 5, '7-12': null });
    expect(GAME_KINDS.schulte.levers.band_caps).toEqual({ '4-6': 5, '7-12': null });
    expect(GAME_KINDS.numline.levers.band_caps).toEqual({ '4-6': 3, '7-12': null });
    expect(bandCapOf('gonogo', '4-6')).toBe(5);
    expect(bandCapOf('schulte', '4-6')).toBe(5);
    expect(bandCapOf('numline', '4-6')).toBe(3);
    expect(bandCapOf('gonogo', '7-12')).toBeNull();
    expect(bandCapOf('schulte', '7-12')).toBeNull();
    expect(bandCapOf('numline', '7-12')).toBeNull();
  });

  it('نگهبان گشایش: گذر s5 در نوع‌بازی‌های بدون s6 در پلهٔ ۵ می‌ماند — نه جلسهٔ بی‌مرحله', () => {
    const withoutS6: GameKind[] = ['scan', 'stroop', 'flanker', 'nback', 'corsi', 'span', 'simon', 'numcompare', 'mathfacts'];
    for (const kind of withoutS6) {
      const p = stageProgressOfKind(kind, accuracyRows(['s1', 's2', 's3', 's4', 's5']));
      expect(p.unlocked_index).toBe(5);
      const st = currentStageOf(p, '7-12', kind);
      expect(st).not.toBeNull();
      expect(st!.index).toBe(5);
    }
  });

  it('گذار کامل گونوگو و خط عددی تا s6 در باند ۷–۱۲ — باند ۴–۶ با سقف خود می‌ماند', () => {
    const go = stageProgressOfKind('gonogo', goNogoRows(['s1', 's2', 's3', 's4', 's5']));
    expect(go.unlocked_index).toBe(6);
    expect(currentStageOf(go, '7-12', 'gonogo')!.id).toBe('s6');
    expect(currentStageOf(go, '4-6', 'gonogo')!.id).toBe('s5');
    const nl = stageProgressOfKind('numline', accuracyRows(['s1', 's2', 's3', 's4', 's5']));
    expect(nl.unlocked_index).toBe(6);
    expect(currentStageOf(nl, '7-12', 'numline')!.id).toBe('s6');
    expect(currentStageOf(nl, '4-6', 'numline')!.id).toBe('s3');
    const sc = stageProgressOfKind('schulte', accuracyRows(['s1', 's2', 's3', 's4', 's5']));
    expect(sc.unlocked_index).toBe(6);
    expect(currentStageOf(sc, '7-12', 'schulte')!.id).toBe('s6');
    expect(currentStageOf(sc, '4-6', 'schulte')!.id).toBe('s5');
  });
});
