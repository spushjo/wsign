// Signed-in browser for the audit. The project's test account (SPEC.md B-2) is only read, never changed:
// every request that could write is stopped here, except the token refresh the site needs to stay signed in.
import fs from 'node:fs'; import path from 'node:path'; import { chromium } from 'playwright'; import { UA_LOCALE, ROOT } from './lib.mjs';
const FILES = ['capture/.auth/session.json', 'auth.json'].map((f) => path.join(ROOT, f)); const CURRENT = FILES[0]; // both git-ignored
const ALLOW = [/(^|\.)dtf\.ru$/, /(^|\.)osnova\.io$/, /^fonts\.(googleapis|gstatic)\.com$/];
const ROBOTS = /^\/(my|notifications|editor|repost|bookmarks|drafts|auth|settings|plus|appearance|discovery|admin|m|cabinet|collectibles)(\/|$)|\/collectibles$|[?&](redesign|modal=auth|ref=|writing=|comment=)/;
const trim = (s) => ({ cookies: s.cookies.filter((c) => /(^|\.)dtf\.ru$/.test(c.domain) && !/^_ym|^mdd$|^INGRESS/.test(c.name)), origins: s.origins.filter((o) => o.origin === 'https://dtf.ru').map((o) => ({ ...o, localStorage: o.localStorage.filter((x) => !/^_ym|pcode|lc-logs|boosterUid|app-appearance|discovery-recent/.test(x.name)) })) });
const signedIn = (s) => s.origins.some((o) => o.localStorage.some((x) => x.name === 'auth-refresh-token')) && s.cookies.some((c) => c.name === 'auth-refresh-remember');
export const log = { stopped: {}, refreshes: 0 };
export async function openSignedIn(viewport = { width: 1440, height: 900 }) {
  const file = FILES.filter((f) => fs.existsSync(f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
  const browser = await chromium.launch(); const ctx = await browser.newContext({ ...UA_LOCALE, viewport, storageState: trim(JSON.parse(fs.readFileSync(file, 'utf8'))) });
  const hooks = []; // local answers for single requests, so the site draws a state that the account is not in
  await ctx.route('**/*', async (r) => { const q = r.request(), u = new URL(q.url()); if (!/^https?:$/.test(u.protocol)) return r.continue(); if (!ALLOW.some((a) => a.test(u.hostname))) return r.abort();
    if (q.isNavigationRequest() && u.hostname === 'dtf.ru' && ROBOTS.test(u.pathname + u.search)) return r.abort();
    for (const h of hooks) if (await h(r, q, u)) return;
    if (!['GET', 'HEAD', 'OPTIONS'].includes(q.method())) { if (/\/auth\/refresh/.test(u.pathname)) { log.refreshes++; return r.continue(); } const k = `${q.method()} ${u.hostname}${u.pathname}`; log.stopped[k] = (log.stopped[k] || 0) + 1; return r.abort(); }
    return r.continue(); });
  // The site replaces the refresh token as it is used. Keep the new one, or the team's saved session stops working.
  const save = async () => { const s = trim(await ctx.storageState()); if (!signedIn(s)) return false; const t = CURRENT + '.tmp'; fs.writeFileSync(t, JSON.stringify(s)); fs.renameSync(t, CURRENT); return true; };
  return { browser, ctx, hooks, save };
}
