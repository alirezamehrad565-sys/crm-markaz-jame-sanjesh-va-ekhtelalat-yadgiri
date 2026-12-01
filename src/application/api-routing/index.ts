import { installNotFound } from '@app/http/chain';
import { Hono } from 'hono';
import type { AppHono, AppBindings, AppVariables } from '@core/shared';
import { authMiddleware, supervisorGate } from '@core/auth';
import { errorHandler } from '@app/http';
import { createServices } from './composition';
import type { AppDeps, Services } from './composition';
import { installGlobalMiddleware } from './middleware';
import { registerPublicRoutes, registerProtectedRoutes } from './routes';

export { createServices } from './composition';
export type { AppDeps, Services } from './composition';

export function createApp(deps: AppDeps): AppHono {
  const services = createServices(deps);

  const app: AppHono = new Hono<{ Bindings: AppBindings; Variables: AppVariables }>();

  (app as unknown as { __services?: Services }).__services = services;

  installGlobalMiddleware(app, services);

  registerPublicRoutes(app, services, deps);

  app.use('/api/*', authMiddleware());
  app.use('/api/*', supervisorGate(services.audit));

  registerProtectedRoutes(app, services, deps);

  app.onError(errorHandler);

  installNotFound(app, 'مسیر درخواستی یافت نشد');

  return app;
}
