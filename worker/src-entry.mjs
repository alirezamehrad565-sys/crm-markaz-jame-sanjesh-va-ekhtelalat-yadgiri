import src from '../src/index';
import { handleScoring } from './scoring.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/api/scoring/board' || url.pathname.startsWith('/api/scoring/')) {
      try {
        return await handleScoring(request, env);
      } catch (err) {
        console.error('scoring.error', err?.message ?? err);
        return new Response(
          JSON.stringify({ error: 'SCORING_ERROR', message: 'خطای موقت در محاسبهٔ تابلوی پیشرفت' }),
          { status: 500, headers: { 'content-type': 'application/json; charset=utf-8' } }
        );
      }
    }
    return src.fetch(request, env, ctx);
  },
  async scheduled(event, env, ctx) {
    return src.scheduled(event, env, ctx);
  }
};
