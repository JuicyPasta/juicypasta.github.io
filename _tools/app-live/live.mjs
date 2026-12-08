// The hourly check of .github/workflows/app-live.yml: the day an app goes on sale, its pages say so by themselves.
//   node _tools/app-live/live.mjs <app>
// - The switch has nothing left to change on the app's pages (switch.mjs → plan): already switched, nothing to do,
//   and Apple is not asked.
// - A page the switch can't change (a coming-soon wording it doesn't know, a language without words): nothing is
//   written and it exits 1, so the run is red and a person looks. This shows before the sale day too.
// - Otherwise ask Apple's public lookup (switch.mjs → lookup). Not on sale, or the lookup failed: nothing changes,
//   and a later hour asks again. The same for an app with a minVersion in apps.mjs (Prefetch: 1.0.1) on sale below
//   it, or with no readable version: it says which version is on sale against the minimum. On sale: switch.mjs <app>
//   --write. If its own lookup a moment later misses the app (exit 2), nothing is written and a later hour tries again.
// It says what it did and, under GitHub Actions, writes action=none|wait|switch, changed=true|false, name and dir
// (the app's name and folder, for the commit) to $GITHUB_OUTPUT: the workflow tests and commits only when changed is
// true. The app is one of switch.mjs's (apps.mjs), except Latecup, whose own check (_tools/latecup-pages/live.mjs)
// also rebuilds its pages from the feed.
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { APPS } from './apps.mjs';
import { REPO, plan, lookup, main as switchApp } from './switch.mjs';

// Apps with a check of their own; this one refuses them.
const OWN_CHECK = { latecup: '_tools/latecup-pages/live.mjs (.github/workflows/latecup-live.yml)' };
const USAGE = `usage: node _tools/app-live/live.mjs <${Object.keys(APPS).filter((k) => !OWN_CHECK[k]).join('|')}>`;

// One app. Returns { action, changed, code }: code is the exit code, changed whether the pages are to be committed.
export async function run({ app: key, root = REPO, fetch = globalThis.fetch, log = console.log, err = console.error }) {
  const app = APPS[key];
  const { changes, problems } = plan(key, root);
  if (problems.length) {
    err(`${app.name}: the switch can't change every page, so nothing is written. A person should look:`);
    for (const p of problems) err(`  ${p}`);
    return { action: 'none', changed: false, code: 1 };
  }
  if (!changes.length) {
    log(`${app.name}: already switched, nothing to do (Apple not asked).`);
    return { action: 'none', changed: false, code: 0 };
  }
  const sale = await lookup(app, fetch);
  if (!sale.live) {
    log(sale.below ? `${sale.why}. Nothing changed; a later hour asks again.` : `${app.name} is not on sale yet (lookup: ${sale.why}). Nothing changed.`);
    return { action: 'wait', changed: false, code: 0 };
  }
  log(`${app.name} ${sale.version} is on sale (lookup, ${sale.country}): switching ${changes.length} files.`);
  const code = await switchApp([key, '--write'], { root, fetch, log, err });
  if (code === 2) { // switch.mjs's own lookup a moment later didn't find it: nothing written, next hour
    log(`${app.name} is not on sale yet after all (the switch's own lookup missed it). Nothing changed.`);
    return { action: 'wait', changed: false, code: 0 };
  }
  if (code !== 0) {
    err(`switch.mjs stopped (exit ${code}), nothing written: a page needs a person (see above).`);
    return { action: 'switch', changed: false, code: 1 };
  }
  return { action: 'switch', changed: true, code: 0 };
}

// The command line: one app name, nothing else. env: where GITHUB_OUTPUT is read (tests give their own).
export async function cli(args, { env = process.env, err = console.error, ...opts } = {}) {
  const [key] = args;
  if (args.length !== 1 || !Object.hasOwn(APPS, key)) {
    err(USAGE);
    return 64;
  }
  if (OWN_CHECK[key]) {
    err(`${APPS[key].name} has its own hourly check: ${OWN_CHECK[key]}.`);
    err(USAGE);
    return 64;
  }
  const r = await run({ app: key, err, ...opts });
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `action=${r.action}\nchanged=${r.changed}\nname=${APPS[key].name}\ndir=${APPS[key].dir}\n`);
  return r.code;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await cli(process.argv.slice(2));
