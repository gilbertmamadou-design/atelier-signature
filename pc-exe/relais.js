/* Relais local de la Suite MAG : permet à « Majordome Formation » (l'appli Claude installée sur ce PC) de piloter la Suite.
   - Petit serveur HTTP sur 127.0.0.1 seulement (jamais sur le réseau), port 47613 (ou un port libre).
   - Chaque demande porte le jeton secret écrit dans userData/relais.json (lisible seulement par l'utilisateur de ce PC).
   - Demandes venant d'un navigateur (en-tête Origin) refusées ; hôte vérifié (contre le « DNS rebinding »).
   - POST /commande {texte}   : la phrase est exécutée par Majordome (fenêtre cachée « cerveau »), comme si on la lui disait :
                                lumières, volets, prises, minuteurs, rappels, agenda, notes, listes, applis de la Suite…
                                Réponse : { ok, reponses: [{ dit, k }], attente } (attente : Majordome attend une précision).
   - POST /formation {q} ou {id, sorte} : lance une formation (formations.js).
   - GET  /etat                : { ok, version } pour vérifier que la Suite répond.
   « Suite MAG.exe --relais » démarre la Suite sans fenêtre, avec seulement Majordome caché et ce relais. */
const http = require('http');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

module.exports = function (app, deps) {
  const F = path.join(app.getPath('userData'), 'relais.json');
  let jeton = '';
  try { jeton = JSON.parse(fs.readFileSync(F, 'utf8')).jeton || ''; } catch (e) { }
  if (!/^[a-f0-9]{48}$/.test(jeton)) jeton = crypto.randomBytes(24).toString('hex');
  let port = 0;
  let file = Promise.resolve();   // une commande à la fois : Majordome ne mène qu'une conversation

  function envoyer(res, code, obj) {
    const b = Buffer.from(JSON.stringify(obj));
    res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'content-length': b.length, 'cache-control': 'no-store' });
    res.end(b);
  }
  function corps(req) {
    return new Promise((ok, ko) => {
      let n = 0; const l = [];
      req.on('data', (c) => { n += c.length; if (n > 20000) { ko(new Error('trop long')); req.destroy(); } else l.push(c); });
      req.on('end', () => { try { ok(l.length ? JSON.parse(Buffer.concat(l).toString('utf8')) : {}); } catch (e) { ko(e); } });
      req.on('error', ko);
    });
  }
  function egal(a, b) { const x = Buffer.from(String(a || '')), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); }

  async function commande(texte) {
    texte = String(texte || '').trim().slice(0, 500);
    if (!texte) return { ok: false, err: 'Phrase vide.' };
    const w = await deps.cerveau();
    if (!w || w.isDestroyed()) return { ok: false, err: 'Majordome ne s\'ouvre pas.' };
    const wc = w.webContents;
    if (wc.isLoading()) await new Promise((r) => { wc.once('did-finish-load', r); setTimeout(r, 15000); });
    const js = '(' + function (texte) {
      return (async function () {
        var t0 = Date.now();
        while (!(window.Majordome && window.Majordome.handle)) { if (Date.now() - t0 > 15000) return { ok: false, err: 'Majordome ne répond pas.' }; await new Promise(function (r) { setTimeout(r, 200); }); }
        var MJ = window.Majordome, out = [], prev = MJ.onAnswer, q = MJ.quiet;
        MJ.onAnswer = function (o) { out.push({ dit: String(o.say || o.show || ''), k: String(o.k || '') }); if (prev) try { prev(o); } catch (e) { } };
        MJ.quiet = true;
        try { await Promise.race([Promise.resolve(MJ.handle(texte, 'cerveau')), new Promise(function (r) { setTimeout(r, 45000); })]); } catch (e) { }
        MJ.onAnswer = prev; MJ.quiet = q;
        return { ok: true, reponses: out.filter(function (x) { return x.dit; }), attente: !!MJ.wait };
      })();
    } + ')(' + JSON.stringify(texte) + ')';
    return wc.executeJavaScript(js, true);
  }

  const serveur = http.createServer(async (req, res) => {
    try {
      const hote = String(req.headers.host || '');
      if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(hote)) return envoyer(res, 403, { ok: false, err: 'hôte' });
      if (req.headers.origin) return envoyer(res, 403, { ok: false, err: 'navigateur refusé' });
      if (!egal(req.headers['x-jeton'], jeton)) return envoyer(res, 401, { ok: false, err: 'jeton' });
      const url = new URL(req.url, 'http://127.0.0.1');
      if (req.method === 'GET' && url.pathname === '/etat') return envoyer(res, 200, { ok: true, version: app.getVersion(), formations: !!deps.formations });
      if (req.method === 'POST' && url.pathname === '/commande') {
        const b = await corps(req);
        const r = file.then(() => commande(b.texte));
        file = r.catch(() => { });
        return envoyer(res, 200, await r.catch((e) => ({ ok: false, err: String(e && e.message || e) })));
      }
      if (req.method === 'POST' && url.pathname === '/formation') {
        if (!deps.formations) return envoyer(res, 200, { ok: false, err: 'Formations absentes.' });
        const b = await corps(req);
        const r = b.id ? await deps.formations.lancer(b.id, b.sorte) : await deps.formations.voix(b.q);
        return envoyer(res, 200, r);
      }
      envoyer(res, 404, { ok: false, err: 'inconnu' });
    } catch (e) { envoyer(res, 500, { ok: false, err: String(e && e.message || e) }); }
  });
  function ecrire() { try { fs.writeFileSync(F, JSON.stringify({ port: port, jeton: jeton, version: app.getVersion(), pid: process.pid }), { mode: 0o600 }); } catch (e) { } }
  serveur.on('error', (e) => { if (e.code === 'EADDRINUSE' && !port) { serveur.listen(0, '127.0.0.1'); } });
  serveur.on('listening', () => { port = serveur.address().port; ecrire(); });
  serveur.listen(47613, '127.0.0.1');
  app.on('will-quit', () => { try { serveur.close(); } catch (e) { } });
  return { commande: commande };
};
