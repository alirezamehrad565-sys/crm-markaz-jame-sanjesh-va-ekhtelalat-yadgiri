import { describe, expect, it } from 'vitest';
import { anonymizeSurveyInsightsForSelf, buildSurveyInsights, SURVEY_ANON_NOTE_FA } from '../survey-insights';
import type { SurveyInsightRow } from '../survey-insights';

const NOW = new Date('2026-11-10T09:00:00.000Z');
const DAY = 86_400_000;
const iso = (daysAgo: number) => new Date(NOW.getTime() - daysAgo * DAY).toISOString();

function row(over: Partial<SurveyInsightRow> = {}): SurveyInsightRow {
  return {
    id: 'ev-x',
    kind: 'discharge',
    answered: true,
    expired: false,
    createdAt: iso(0),
    staffId: 'st-1',
    staffName: 'درمانگر یک',
    studentName: 'آوا تابلو',
    center: 80,
    therapist: 60,
    progress: 70,
    nps: 8,
    note: 'لطفاً ساعت نوبت‌ها را جمع‌تر کنید',
    ...over
  };
}

describe('بازخورد بی‌نام برای درمانگر — پوشش هویت در خروجی تحلیل', () => {
  it('نام دانش‌آموز و درمانگر در یادداشت‌ها و کارت درمانگر حذف می‌شود؛ متن و تم‌ها و نمره‌ها می‌مانند', () => {
    const insights = buildSurveyInsights([row()], { days: 30, now: NOW });
    expect(insights.notes[0]?.student_name).toBe('آوا تابلو');
    expect(insights.notes[0]?.staff_name).toBe('درمانگر یک');
    expect(insights.therapists[0]?.therapist_name).toBe('درمانگر یک');

    const anon = anonymizeSurveyInsightsForSelf(insights);
    expect(anon.notes[0]?.student_name).toBeNull();
    expect(anon.notes[0]?.staff_name).toBeNull();
    expect(anon.notes[0]?.note).toBe('لطفاً ساعت نوبت‌ها را جمع‌تر کنید');
    expect(anon.notes[0]?.themes.length).toBeGreaterThan(0);
    expect(anon.notes[0]?.negative).toBe(false);
    expect(anon.therapists[0]?.therapist_name).toBeNull();
    expect(anon.therapists[0]?.therapist_avg).toBe(insights.therapists[0]?.therapist_avg);
    expect(anon.therapists[0]?.nps_avg).toBe(insights.therapists[0]?.nps_avg);
    expect(anon.current).toEqual(insights.current);
    expect(anon.trend).toEqual(insights.trend);
    expect(SURVEY_ANON_NOTE_FA).toContain('بی‌نام');
  });

  it('روی ورودی خالی هم امن است', () => {
    const empty = buildSurveyInsights([], { days: 7, now: NOW });
    const anon = anonymizeSurveyInsightsForSelf(empty);
    expect(anon.notes).toEqual([]);
    expect(anon.therapists).toEqual([]);
    expect(anon.current.sent).toBe(0);
  });

  it('خروجی تابع ورودی را تغییر نمی‌دهد', () => {
    const insights = buildSurveyInsights([row()], { days: 30, now: NOW });
    const before = JSON.stringify(insights);
    anonymizeSurveyInsightsForSelf(insights);
    expect(JSON.stringify(insights)).toBe(before);
  });
});
