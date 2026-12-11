import { describe, expect, it } from 'vitest';
import { MockD1 } from '../../../test/mock-d1';
import { createTestDb, silentLogger } from '../../../test/harness';
import { createDb } from '@core/db';
import { createNotifyService } from '../service';
import type { NotifyChannel } from '../types';

const T0 = '2026-10-11T10:00:00.000Z';
const FUTURE_SEND_AT = '2026-10-12T04:00:00.000Z';
const PAST_SEND_AT = '2026-10-11T09:00:00.000Z';

function makeService() {
  const db = createDb(new MockD1(createTestDb(false)) as never);
  const sent: string[] = [];
  const channel: NotifyChannel = {
    name: 'bale',
    send: async (message) => {
      sent.push(message.to);
      return { ok: true, externalId: 'ext-1' };
    }
  };
  let currentIso = T0;
  const svc = createNotifyService({
    db,
    logger: silentLogger('notify-dispatch-test'),
    now: () => new Date(currentIso)
  });
  svc.registerChannel(channel);
  return { svc, sent, setTime: (iso: string) => { currentIso = iso; }, db };
}

describe('dispatchPending — صف با send_at (زیرساخت یادآور نوبت)', () => {
  it('D1: send_at آینده زودهنگام ارسال نمی‌شود و در صف می‌ماند؛ گذشته و بدون send_at فوری ارسال می‌شود', async () => {
    const { svc, sent, setTime, db } = makeService();
    await svc.enqueue({ channel: 'bale', template: 'appointment_reminder', payload: { studentName: 'علی' }, recipient: 'chat-future', sendAt: FUTURE_SEND_AT, dedupKey: 'future-1' });
    await svc.enqueue({ channel: 'bale', template: 'appointment_reminder', payload: { studentName: 'علی' }, recipient: 'chat-past', sendAt: PAST_SEND_AT, dedupKey: 'past-1' });
    await svc.enqueue({ channel: 'bale', template: 'generic', payload: { extra: 'بی‌زمان' }, recipient: 'chat-now', dedupKey: 'now-1' });

    const first = await svc.dispatchPending(10);
    expect(first.processed).toBe(2);
    expect(first.sent).toBe(2);
    expect([...sent].sort()).toEqual(['chat-now', 'chat-past']);

    const stillPending = await db.query<{ id: string }>(`SELECT id FROM notifications WHERE status = 'pending'`);
    expect(stillPending).toHaveLength(1);

    setTime(FUTURE_SEND_AT);
    const second = await svc.dispatchPending(10);
    expect(second.processed).toBe(1);
    expect(second.sent).toBe(1);
    expect(sent[sent.length - 1]).toBe('chat-future');
  });
});
