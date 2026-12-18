/* Suite MAG.exe : connexions internet utiles à Majordome, faites par le programme (pas de blocage CORS des pages).
   Seuls ces services publics, gratuits et sans clé, peuvent être lus (liste fermée) :
     data.geopf.fr                 adresses et communes de France (géocodage IGN, ex-API Adresse) et itinéraires IGN
     nominatim.openstreetmap.org   lieux hors de France (OpenStreetMap)
     router.project-osrm.org       temps de trajet en voiture, en secours (OpenStreetMap) ; ni l'un ni l'autre n'a le trafic en direct
     data.economie.gouv.fr         prix des carburants (flux officiel, mis à jour toutes les 10 minutes) */
'use strict';
const { net } = require('electron');

const PERMIS = ['data.geopf.fr', 'nominatim.openstreetmap.org', 'router.project-osrm.org', 'data.economie.gouv.fr'];

module.exports = function (app, ipcMain) {
  const cache = new Map();   // url -> { t, v } : évite de redemander la même chose dans la minute
  ipcMain.handle('web-json', async (e, url) => {
    let u;
    try { u = new URL(String(url || '')); } catch (x) { return { ok: false, err: 'adresse invalide' }; }
    if (u.protocol !== 'https:' || PERMIS.indexOf(u.hostname) < 0) return { ok: false, err: 'site non autorisé' };
    const c = cache.get(u.href);
    if (c && Date.now() - c.t < 60000) return c.v;
    try {
      const r = await net.fetch(u.href, { headers: { 'user-agent': 'SuiteMAG/1.0 (Majordome, assistant personnel)', 'accept': 'application/json', 'accept-language': 'fr' }, signal: AbortSignal.timeout(20000) });
      const t = await r.text();
      let j = null; try { j = JSON.parse(t); } catch (x) { }
      const v = r.ok && j ? { ok: true, json: j } : { ok: false, err: 'réponse ' + r.status, status: r.status };
      if (v.ok) { cache.set(u.href, { t: Date.now(), v }); if (cache.size > 200) cache.delete(cache.keys().next().value); }
      return v;
    } catch (x) {
      return { ok: false, err: /abort|timeout/i.test(String(x && x.name || x)) ? 'délai dépassé' : 'pas de connexion' };
    }
  });
};
