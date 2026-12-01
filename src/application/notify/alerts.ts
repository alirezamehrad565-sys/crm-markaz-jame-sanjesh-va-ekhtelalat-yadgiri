import type { NotifyCtx } from './context';
import type { NotifyAppService } from './service';

export function createAlertSection(ctx: NotifyCtx): Pick<NotifyAppService, 'enqueueOwnerAlert'> {
  const { deps, db, log, notify } = ctx;

  return {
    async enqueueOwnerAlert(text: string, dedupKey: string): Promise<number> {
      const channel: 'bale' | 'internal' = notify.getChannel('bale') ? 'bale' : 'internal';
      const chatRows = await db.query<{ chat_id: string }>(
        `SELECT sbl.chat_id
           FROM staff_bot_links sbl
           JOIN staff st ON st.id = sbl.staff_id
          WHERE sbl.status = 'linked' AND sbl.chat_id IS NOT NULL
            AND st.role = 'manager' AND st.active = 1`
      );
      if (chatRows.length === 0) {
        log.warn('alert.no_recipient', { channel, reason: 'no linked manager chat' });
        return 0;
      }
      const clinicName = await deps.settings.getClinicName();
      let enqueued = 0;
      for (const row of chatRows) {
        const outcome = await notify.enqueue({
          channel,
          template: 'generic',
          recipient: row.chat_id,
          payload: { extra: text, clinicName },
          dedupKey: `${dedupKey}:${row.chat_id}`
        });
        if (!outcome.duplicate) enqueued += 1;
      }
      log.info('alert.enqueued', { channel, recipients: chatRows.length, enqueued });
      return enqueued;
    }
  };
}
