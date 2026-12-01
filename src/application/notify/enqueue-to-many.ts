import type { NotifyService } from '@core/notify';
import type { NotificationTemplateId } from '@core/shared';

export interface EnqueueToManyInput {
  channel: 'bale' | 'internal';
  template: NotificationTemplateId;
  chats: string[];
  payloadFor: (chat: string) => Record<string, unknown>;
  dedupKeyFor: (chat: string) => string;
  studentId?: string | null;
  staffId?: string | null;
  flush?: boolean;
}

export async function enqueueToMany(notify: NotifyService, input: EnqueueToManyInput): Promise<number> {
  const outcomes = await notify.enqueueMany(
    input.chats.map((chat) => ({
      channel: input.channel,
      template: input.template,
      recipient: chat,
      studentId: input.studentId ?? null,
      staffId: input.staffId ?? null,
      payload: input.payloadFor(chat),
      dedupKey: input.dedupKeyFor(chat)
    }))
  );
  const sent = outcomes.filter((o: { duplicate: boolean }) => !o.duplicate).length;
  if (sent > 0 && input.flush !== false) await notify.dispatchPending(50);
  return sent;
}
