import type { AppHono } from '@core/shared';
import { requireRole } from '@core/auth';
import type { GrowthService } from './service';

export function registerGrowthRoutes(app: AppHono, service: GrowthService): void {
  app.get('/api/growth/report', requireRole('manager'), async (c) => {
    const data = await service.report();
    c.header('Cache-Control', 'no-store');
    return c.json({ data }, 200);
  });
}
