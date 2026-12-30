import { describe, expect, it } from 'vitest';
// @ts-ignore
import { mySurveyFeedbackModel, MY_SURVEY_ANON_NOTE_FA, MY_SURVEY_NO_ANSWER_FA } from '../../public/assets/js/profile/my-survey-feedback.js';

const insights = {
  window: { days: 30 },
  current: { sent: 4, filled: 2, response_rate: 0.5, center_avg: 80, therapist_avg: 75, progress_avg: 70, nps_avg: 8, nps_index: 50 },
  notes_negative_count: 1,
  pending_open: 1,
  pending_expired: 1,
  notes: [
    { id: 'n1', kind: 'discharge', created_at: '2026-11-09T10:00:00.000Z', student_name: null, staff_name: null, note: 'لطفاً ساعت نوبت‌ها را جمع‌تر کنید', themes: ['scheduling'], negative: true },
    { id: 'n2', kind: 'progress', created_at: null, student_name: null, staff_name: null, note: 'همه چیز خوب بود', themes: [], negative: false }
  ]
};

describe('نمای بازخورد بی‌نام درمانگر — مدل کارت', () => {
  it('نظرسنجی ارسالی هست — کارت با نمره‌های خودِ درمانگر و یادداشت‌های بی‌نام ساخته می‌شود', () => {
    const m = mySurveyFeedbackModel(insights);
    expect(m.visible).toBe(true);
    expect(m.sent).toBe(4);
    expect(m.filled).toBe(2);
    expect(m.responseRatePct).toBe(50);
    expect(m.therapistAvg).toBe(75);
    expect(m.npsIndex).toBe(50);
    expect(m.negativeCount).toBe(1);
    expect(m.pendingOpen).toBe(2);
    expect(m.notes).toHaveLength(2);
    expect(m.notes[0].kindLabel).toBe('پایان دوره');
    expect(m.notes[0].themeLabels).toEqual(['نوبت‌دهی و زمان']);
    expect(m.notes[0].negative).toBe(true);
    expect(m.notes[1].kindLabel).toBe('حین درمان');
    expect(m.notes[1].createdAt).toBeNull();
  });

  it('هیچ نظرسنجی ارسالی نیست — بخش نمایش داده نمی‌شود', () => {
    expect(mySurveyFeedbackModel(null).visible).toBe(false);
    expect(mySurveyFeedbackModel({ current: { sent: 0 } }).visible).toBe(false);
    expect(mySurveyFeedbackModel(undefined).sent).toBe(0);
  });

  it('ارسال‌شده اما بی‌پاسخ — کارت با پیام انتظار رندر می‌شود', () => {
    const m = mySurveyFeedbackModel({ current: { sent: 3, filled: 0, response_rate: null, therapist_avg: null, nps_index: null }, notes: [], notes_negative_count: 0 });
    expect(m.visible).toBe(true);
    expect(m.filled).toBe(0);
    expect(m.responseRatePct).toBeNull();
    expect(m.notes).toEqual([]);
    expect(MY_SURVEY_NO_ANSWER_FA).toContain('بی‌نام');
    expect(MY_SURVEY_ANON_NOTE_FA).toBe('نمایش بی‌نام — هویت خانواده و دانش‌آموز پنهان است');
  });
});
