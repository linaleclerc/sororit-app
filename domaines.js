import { json, DOMAINES, AGE_MINIMUM } from '../../src/lib/outils.js';

export function onRequestGet() {
  return json({ domaines: DOMAINES, ageMinimum: AGE_MINIMUM }, 200, { 'Cache-Control': 'public, max-age=3600' });
}
