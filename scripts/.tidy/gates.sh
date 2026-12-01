#!/usr/bin/env bash
# رانندهٔ گیت‌های محلی — همان ترتیب ci.yml؛ MODE=fast تست کامل را رد می‌کند
cd "$(dirname "$0")/../.." || exit 1
MODE="${MODE:-full}"
fail=0
run() {
  local name="$1"; shift
  local out
  if out=$("$@" 2>&1); then
    printf '  ✓ %s\n' "$name"
  else
    fail=1
    printf '  ✗ %s\n' "$name"
    printf '%s\n' "$out" | grep -vE '^\s*$|npm notice' | tail -"${TAIL:-6}" | sed 's/^/      /'
  fi
}
echo "== گیت‌ها ($MODE) =="
[ "$MODE" = "full" ] && run "npm audit (prod, high)" npm audit --omit=dev --audit-level=high
run "typecheck" npm run typecheck
[ "$MODE" = "full" ] && run "vitest" npx vitest run
run "build:client" npm run build:client
run "worker bundle" node scripts/build-worker-bundle.mjs
run "node --check bundle" node --check worker/bundle.js
run "games bundle" node scripts/build-worker-games.mjs
run "engine smoke (workerd)" node scripts/engine/engine-smoke.mjs
run "engine smoke (adapter)" env SMOKE_ENGINE=adapter node scripts/engine/engine-smoke.mjs
run "perf budget" node scripts/perf-budget.mjs
run "complexity ratchet" node scripts/complexity-bench.mjs --gate
run "ui voice" node scripts/ui-voice-check.mjs
run "contrast AA" node scripts/contrast-check.mjs
run "sec audit" node scripts/sec-audit.mjs
run "games bundle smoke" node scripts/games-bundle-smoke.mjs
rm -rf desktop/src-tauri/resources/engine
run "desktop check" npm run desktop:check
run "MIGRATIONS.md sync" node scripts/check-migrations-doc.mjs
run "migrations manifest" node scripts/check-migrations-manifest.mjs
run "route registry" node scripts/check-route-registry.mjs
run "d1 compat" node scripts/check-d1-compat.mjs
[ "$fail" = 0 ] && echo "== همهٔ گیت‌ها سبز ==" || echo "== سرخ =="
exit $fail
