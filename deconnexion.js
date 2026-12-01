import { json } from '../../../src/lib/outils.js';
import { supprimerSession, cookieEffacement } from '../../../src/lib/session.js';

export async function onRequestPost({ request, env }) {
  await supprimerSession(request, env);
  return json({ ok: true }, 200, { 'Set-Cookie': cookieEffacement() });
}
