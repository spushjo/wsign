// Signed-in live browser for the visual audit: the read-only rules of audit/numbers/session.mjs, at device scale 2.
import { UA_LOCALE } from '../numbers/lib.mjs';
import { log, openSignedIn } from '../numbers/session.mjs';
import { VIEW, visit } from './lib.mjs';

UA_LOCALE.deviceScaleFactor = 2; // openSignedIn builds its context from this object
export { log };
export async function signedIn() {
  const { browser, ctx, hooks, save } = await openSignedIn(VIEW[1440]);
  /** The site replaces the refresh token on every load, so the new one is kept each time. */
  const go = async (page, url, w) => { const r = await visit(page, url, w); if (!(await save())) throw new Error('STOP: signed out'); return r; };
  return { browser, ctx, hooks, save, go };
}
