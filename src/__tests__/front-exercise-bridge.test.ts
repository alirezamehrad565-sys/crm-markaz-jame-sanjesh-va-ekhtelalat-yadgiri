import { describe, expect, it } from 'vitest';
// @ts-ignore
import { probeBridgeOf, PROBE_BRIDGE_CONFIRM_FA, PROBE_BRIDGE_BADGE_FA, PROBE_BRIDGE_ACTION_FA } from '../../public/assets/js/profile/insights-cards.js';

const eventWithBridge = (value: string, label?: string) => ({
  payload: {
    chip_bridge_exercise: { value, label: label ?? PROBE_BRIDGE_CONFIRM_FA },
    chip_band: { value: 'مرزی — نیازمند تمرین', label: 'باند' }
  }
});

describe('پل پروب به بانک تمرین — چیپ پیشنهاد کمکی روی کارت پروب', () => {
  it('چیپ payload خوانده می‌شود؛ برچسب غایب به قرارداد برمی‌گردد', () => {
    expect(probeBridgeOf(eventWithBridge('تمرین هم‌آوا با حافظهٔ دیداری واژگان'))).toEqual({
      value: 'تمرین هم‌آوا با حافظهٔ دیداری واژگان',
      label: 'پیشنهاد کمکی — نیاز به تأیید متخصص'
    });
    expect(probeBridgeOf(eventWithBridge('تمرین دست‌خط', 'پیشنهاد کمکی — نیاز به تأیید متخصص'))?.label).toBe('پیشنهاد کمکی — نیاز به تأیید متخصص');
  });

  it('رویداد بدون چیپ پل یا خالی — هیچ پیشنهادی رندر نمی‌شود', () => {
    expect(probeBridgeOf(null)).toBeNull();
    expect(probeBridgeOf({})).toBeNull();
    expect(probeBridgeOf({ payload: {} })).toBeNull();
    expect(probeBridgeOf({ payload: { chip_bridge_exercise: { value: '', label: 'x' } } })).toBeNull();
  });

  it('متن‌های قراردادی کارت — بج و دکمه بدون ایموجی', () => {
    expect(PROBE_BRIDGE_CONFIRM_FA).toBe('پیشنهاد کمکی — نیاز به تأیید متخصص');
    expect(PROBE_BRIDGE_BADGE_FA).toBe('پیشنهاد کمکی');
    expect(PROBE_BRIDGE_ACTION_FA).toBe('انتقال به بانک تمرین');
  });
});
