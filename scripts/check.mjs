#!/usr/bin/env node
// Compact verification runner. Prints one line per step; full output only for the failing step.
//
// Usage:
//   node scripts/check.mjs                 format, lint, unit, build (stops at first failure)
//   node scripts/check.mjs --e2e           ...then Playwright e2e as well
//   node scripts/check.mjs unit [filter]   only Vitest, optionally one file/name filter (e.g. guessMatcher)
//   node scripts/check.mjs e2e [filter]    only Playwright (needs an up-to-date dist/, run build first)
//   node scripts/check.mjs format|lint|build
//   add --verbose to print full output of every step
//
// Gotchas:
//   - e2e serves the built dist/ (see playwright.config.ts), so stale builds give stale results.
//   - Prettier needs LF line endings; .gitattributes enforces eol=lf. If format fails on every file,
//     re-checkout: git rm -r -q --cached . && git reset -q --hard
//   - Fresh machine: e2e needs `npx playwright install chromium` once.
//   - Node >= 20.19 is the declared minimum; older Node prints engine warnings but still runs.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const args = process.argv.slice(2);
const verbose = args.includes('--verbose');
const positional = args.filter((a) => !a.startsWith('--'));
const [only, filter = ''] = positional;
const q = (s) => (s ? ` "${s}"` : '');

const steps = {
  format: { cmd: 'npx prettier --check . --log-level warn' },
  lint: { cmd: 'npx eslint . --max-warnings=0' },
  unit: {
    cmd: `npx vitest run --reporter=dot${q(filter)}`,
    summary: /^\s*Tests\s+.*$/m,
  },
  build: { cmd: 'npx tsc -b && npx vite build --logLevel error' },
  e2e: {
    cmd: `npx playwright test --reporter=line${q(filter)}`,
    summary: /^\s*\d+ (passed|failed).*$/m,
  },
};

let order = ['format', 'lint', 'unit', 'build'];
if (args.includes('--e2e')) order.push('e2e');
if (only) {
  if (!steps[only]) {
    console.error(`Unknown step "${only}". Steps: ${Object.keys(steps).join(', ')}`);
    process.exit(2);
  }
  order = [only];
}
if (order.includes('e2e') && !order.includes('build') && !existsSync('dist/index.html')) {
  console.error('e2e: dist/ missing, run `node scripts/check.mjs build` first');
  process.exit(2);
}

const strip = (s) => s.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '');
for (const name of order) {
  const { cmd, summary } = steps[name];
  const t0 = Date.now();
  const r = spawnSync(cmd, {
    shell: true,
    encoding: 'utf8',
    // no CI=1: playwright.config.ts would turn on 2 retries and refuse to reuse a running preview
    env: { ...process.env, FORCE_COLOR: '0' },
    maxBuffer: 64 * 1024 * 1024,
  });
  const out = strip(`${r.stdout ?? ''}${r.stderr ?? ''}`);
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  const ok = r.status === 0;
  const extra = summary && out.match(summary) ? ` | ${out.match(summary)[0].trim()}` : '';
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name} (${secs}s)${extra}`);
  if (verbose || !ok) {
    if (/npx playwright install/.test(out))
      console.log('  hint: browsers missing, run `npx playwright install chromium`');
    const seen = new Set();
    const lines = out
      .split('\n')
      .map((l) => l.trimEnd())
      .filter((l) => l.trim() && !/npm warn|EBADENGINE|^\s*[║╔╚]/i.test(l))
      // drop repeated error lines (same failure across tests/viewports)
      .filter(
        (l) =>
          !/^\s+(Error|attachment|test-results|Usage|npx playwright)/.test(l) ||
          (!seen.has(l.trim()) && seen.add(l.trim())),
      );
    const shown = verbose ? lines : lines.slice(-60);
    if (!verbose && lines.length > shown.length)
      console.log(`  ... ${lines.length - shown.length} lines omitted`);
    console.log(shown.map((l) => `  ${l}`).join('\n'));
  }
  if (!ok) process.exit(1);
}
