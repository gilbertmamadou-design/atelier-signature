/* COPIE GÉNÉRÉE par pc/build-pc.py depuis applis/www-majordome/mag-sync.js : ne pas modifier ici. */
/* =====================================================================
   Suite MAG — synchronisation entre appareils (téléphone, tablette, PC).
   Fichier commun : source applis/www-majordome/mag-sync.js, copié dans les autres applis
   (apps.json « with » pour les APK, pc/pc-apps.json « copies » pour le PC).

   - Stockage : un « gist secret » du compte GitHub (« Suite MAG — synchro »), un fichier par appli.
   - Chiffrement de bout en bout : AES-GCM 256, clé tirée d'une phrase secrète (PBKDF2-SHA-256, 310 000 tours,
     sel aléatoire gardé dans sel.json avec un témoin chiffré pour vérifier la phrase). GitHub ne voit que du chiffré.
   - Sur chaque appareil : la clé GitHub (permission « Gists : Read and write ») et la phrase secrète, une fois.
     Sur PC toutes les applis de Suite MAG partagent ces réglages ; sur Android chaque appli a les siens.
     Ce qui est gardé sur l'appareil : la clé GitHub et la clé de chiffrement dérivée (pas la phrase).
   - Fusion : chaque donnée est découpée en « fiches » (une note, une opération, une liste…). Chaque fiche a sa date
     de modification ; la plus récente gagne ; une suppression laisse une trace 180 jours pour ne pas revenir.
     Une fiche sans identifiant est repérée par son contenu (listes qui ne font que s'allonger : mémoire, habitudes).
   - Quand : à l'ouverture, au retour sur l'appli, toutes les 2 minutes, et quelques secondes après un changement
     (l'appli n'a rien à signaler : les clés de stockage sont surveillées).

   Une appli s'inscrit :
     MAGSync.app({ id: 'notes', nom: 'Carnet',
       cles: [{ k: 'carnet.notes.v1', t: 'list' }, { k: 'carnet.labels', t: 'value' }, { k: 'budget.v1', t: 'doc' }],
       appliquer: function (clesChangees) { … relire le stockage et redessiner … },
       occupe: function () { return true si une modification est en cours (on attend) } });
     MAGSync.ouvrir()  → fenêtre de réglages de la synchronisation.
   ===================================================================== */
(function () {
  'use strict';
  if (window.MAGSync) return;
  var CONF_K = 'mag-sync:conf', GDESC = 'Suite MAG — synchro (chiffrée, ne pas supprimer)', API = 'https://api.github.com';
  var ITER = 310000, DAY = 864e5;
  function J(s, d) { try { var v = JSON.parse(s); return v == null ? d : v; } catch (e) { return d; } }
  function lsGet(k, d) { try { return J(localStorage.getItem(k), d); } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); return true; } catch (e) { return false; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var CONF = lsGet(CONF_K, null) || {};
  function saveConf() { lsSet(CONF_K, CONF); }
  var APPS = {}, ETAT = { at: 0, err: '', enCours: false };

  /* ---------------- chiffrement ---------------- */
  var CS = window.crypto && window.crypto.subtle, KEY = null;
  function b64(buf) { var s = '', b = new Uint8Array(buf); for (var i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }
  function unb64(s) { var t = atob(s), b = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b; }
  function derive(phrase, sel) {
    return CS.importKey('raw', new TextEncoder().encode(phrase.normalize('NFC')), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      return CS.deriveKey({ name: 'PBKDF2', salt: unb64(sel), iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
    });
  }
  function cle() {
    if (KEY) return Promise.resolve(KEY);
    if (!CONF.cle) return Promise.reject(new Error('phrase'));
    return CS.importKey('raw', unb64(CONF.cle), 'AES-GCM', false, ['encrypt', 'decrypt']).then(function (k) { KEY = k; return k; });
  }
  function chiffrer(obj, k) {
    var iv = crypto.getRandomValues(new Uint8Array(12));
    return (k ? Promise.resolve(k) : cle()).then(function (key) { return CS.encrypt({ name: 'AES-GCM', iv: iv }, key, new TextEncoder().encode(JSON.stringify(obj))); })
      .then(function (ct) { return { v: 1, iv: b64(iv), ct: b64(ct) }; });
  }
  function dechiffrer(o, k) {
    return (k ? Promise.resolve(k) : cle()).then(function (key) { return CS.decrypt({ name: 'AES-GCM', iv: unb64(o.iv) }, key, unb64(o.ct)); })
      .then(function (pt) { return JSON.parse(new TextDecoder().decode(pt)); });
  }

  /* ---------------- GitHub (gist secret) ---------------- */
  function gh(path, opt, token) {
    opt = opt || {};
    var h = { 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Authorization': 'Bearer ' + (token || CONF.token) };
    if (opt.body) h['Content-Type'] = 'application/json';
    return fetch(API + path, { method: opt.method || 'GET', headers: h, body: opt.body ? JSON.stringify(opt.body) : undefined, cache: 'no-store' }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(j && j.message || ('HTTP ' + r.status)); e.status = r.status; throw e; }
        return j;
      });
    });
  }
  function fichier(g, nom) {
    var f = g.files && g.files[nom]; if (!f) return Promise.resolve(null);
    if (!f.truncated) return Promise.resolve(J(f.content, null));
    return fetch(f.raw_url, { cache: 'no-store' }).then(function (r) { return r.json(); });
  }
  function chercherGist(token) {
    return gh('/gists?per_page=100', null, token).then(function (l) {
      return (l || []).filter(function (x) { return x.description === GDESC && x.files && x.files['sel.json']; })[0] || null;
    });
  }

  /* ---------------- fiches : découpage et reconstruction ---------------- */
  function hache(o) { var t = JSON.stringify(o) || '', h = 5381, h2 = 52711; for (var i = 0; i < t.length; i++) { var c = t.charCodeAt(i); h = (h * 33 + c) | 0; h2 = (h2 * 31 + c) | 0; } return (h >>> 0).toString(36) + (h2 >>> 0).toString(36) + t.length.toString(36); }
  function idItem(x) { return x && typeof x === 'object' && (typeof x.id === 'string' || typeof x.id === 'number') ? 'i' + x.id : 'h' + hache(x); }
  function estObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }
  // fiches d'une clé : { rid: valeur } dans l'ordre
  function fiches(spec, val, out) {
    var k = spec.k;
    if (val === undefined) return out;
    if (spec.t === 'value') { out[k] = val; return out; }
    if (spec.t === 'list') { if (Array.isArray(val)) val.forEach(function (x) { out[k + '#' + idItem(x)] = x; }); else out[k] = val; return out; }
    // doc : tableaux → une fiche par élément ; objets → une fiche par sous-clé ; le reste → une fiche par champ
    if (!estObj(val)) { out[k] = val; return out; }
    Object.keys(val).forEach(function (f) {
      var v = val[f];
      if (Array.isArray(v)) { out[k + '#' + f + '#~'] = 1; v.forEach(function (x) { out[k + '#' + f + '#' + idItem(x)] = x; }); }
      else if (estObj(v)) { out[k + '#' + f + '.~'] = 1; Object.keys(v).forEach(function (s) { out[k + '#' + f + '.' + s] = v[s]; }); }
      else out[k + '#' + f] = v;
    });
    return out;
  }
  // ranger les éléments venus d'ailleurs après leur prédécesseur (ordre de l'appareil d'origine)
  function fusionListe(locIds, remIds, has) {
    var res = locIds.filter(has), set = {};
    res.forEach(function (r) { set[r] = 1; });
    remIds.forEach(function (r, i) {
      if (set[r] || !has(r)) return;
      var pos = 0;
      for (var j = i - 1; j >= 0; j--) { var p = res.indexOf(remIds[j]); if (p >= 0) { pos = p + 1; break; } }
      res.splice(pos, 0, r); set[r] = 1;
    });
    return res;
  }
  function reconstruire(spec, locVal, M, ordreDist) {
    var k = spec.k, pre = k + '#';
    function has(r) { return Object.prototype.hasOwnProperty.call(M, r); }
    function liste(p, locArr) {
      var loc = (Array.isArray(locArr) ? locArr : []).map(function (x) { return p + idItem(x); });
      var dist = ordreDist.filter(function (r) { return r.indexOf(p) === 0 && r.slice(p.length).charAt(0) !== '~' && r.slice(p.length).indexOf('#') < 0; });
      var mine = Object.keys(M).filter(function (r) { return r.indexOf(p) === 0 && r.slice(p.length).charAt(0) !== '~' && r.slice(p.length).indexOf('#') < 0; });
      dist = dist.concat(mine.filter(function (r) { return dist.indexOf(r) < 0 && loc.indexOf(r) < 0; }));
      return fusionListe(loc, dist, has).map(function (r) { return M[r]; });
    }
    if (spec.t === 'value') return has(k) ? M[k] : undefined;
    if (spec.t === 'list') {
      if (has(k) && !Array.isArray(M[k])) return M[k];
      var any = Object.keys(M).some(function (r) { return r.indexOf(pre) === 0; });
      if (!any && !Array.isArray(locVal)) return undefined;
      return liste(pre, locVal);
    }
    // doc
    if (has(k)) return M[k];
    var base = estObj(locVal) ? JSON.parse(JSON.stringify(locVal)) : {}, champs = {};
    Object.keys(M).forEach(function (r) { if (r.indexOf(pre) === 0) { var f = r.slice(pre.length).split(/[#.]/)[0]; champs[f] = 1; } });
    Object.keys(base).forEach(function (f) { champs[f] = 1; });
    var out = {};
    Object.keys(champs).forEach(function (f) {
      var pa = pre + f + '#', po = pre + f + '.';
      if (has(pa + '~')) out[f] = liste(pa, base[f]);
      else if (has(po + '~')) { var o = {}; Object.keys(M).forEach(function (r) { if (r.indexOf(po) === 0 && r !== po + '~') o[r.slice(po.length)] = M[r]; }); out[f] = o; }
      else if (has(pre + f)) out[f] = M[pre + f];
    });
    return Object.keys(out).length || estObj(locVal) ? out : undefined;
  }

  /* ---------------- une appli inscrite ---------------- */
  function Appli(o) {
    this.o = o; this.id = o.id; this.EK = 'mag-sync:etat:' + o.id;
    this.E = lsGet(this.EK, null) || { hs: {}, maj: {}, supp: {}, raw: {} };
    this.attente = null; this.t = 0;
  }
  Appli.prototype.saveE = function () { lsSet(this.EK, this.E); };
  Appli.prototype.lire = function () {
    var out = {}, self = this;
    this.o.cles.forEach(function (s) { var raw = null; try { raw = localStorage.getItem(s.k); } catch (e) { } if (raw != null) fiches(s, J(raw, undefined), out); });
    return out;
  };
  // repère les changements locaux depuis la dernière fois (dates) ; renvoie true si quelque chose a changé
  Appli.prototype.scanner = function () {
    this.E = lsGet(this.EK, null) || this.E;   // une autre fenêtre de la même appli a pu avancer
    var E = this.E, now = Date.now(), first = !E.init, cur = this.lire(), vus = {}, chg = false;
    Object.keys(cur).forEach(function (r) {
      vus[r] = 1; var h = hache(cur[r]);
      if (E.hs[r] !== h) { E.hs[r] = h; E.maj[r] = first ? 1 : now; delete E.supp[r]; chg = true; }
    });
    Object.keys(E.hs).forEach(function (r) { if (!vus[r]) { delete E.hs[r]; delete E.maj[r]; E.supp[r] = now; chg = true; } });
    Object.keys(E.supp).forEach(function (r) { if (E.supp[r] < now - 180 * DAY) delete E.supp[r]; });
    var raw = {}; this.o.cles.forEach(function (s) { try { raw[s.k] = localStorage.getItem(s.k); } catch (e) { } });
    E.raw = raw; E.init = 1;
    if (chg) this.saveE();
    return chg;
  };
  Appli.prototype.changeLocal = function () {
    var E = this.E; return this.o.cles.some(function (s) { var r = null; try { r = localStorage.getItem(s.k); } catch (e) { } return r !== (E.raw[s.k] === undefined ? null : E.raw[s.k]); });
  };
  Appli.prototype.synchro = function (g) {
    var self = this, nom = this.id + '.json';
    this.scanner();
    var E = this.E;
    var locVals = this.lire();
    return fichier(g, nom).then(function (enc) { return enc && enc.ct ? dechiffrer(enc) : { recs: {}, supp: {} }; }).then(function (dist) {
      dist = dist || {}; var R = dist.recs || {}, DS = dist.supp || {}, ordreDist = Object.keys(R);
      var supp = {}, M = {}, maj = {};
      Object.keys(DS).forEach(function (r) { supp[r] = DS[r]; });
      Object.keys(E.supp).forEach(function (r) { supp[r] = Math.max(supp[r] || 0, E.supp[r]); });
      var tous = {}; Object.keys(R).forEach(function (r) { tous[r] = 1; }); Object.keys(locVals).forEach(function (r) { tous[r] = 1; });
      Object.keys(tous).forEach(function (r) {
        var l = Object.prototype.hasOwnProperty.call(locVals, r) ? { v: locVals[r], maj: E.maj[r] || 1 } : null, d = R[r] || null;
        var w = !l ? d : !d ? l : (d.maj > l.maj ? d : l);
        if (supp[r] && supp[r] >= (w.maj || 0)) return;
        M[r] = w.v; maj[r] = w.maj || 1;
        if (supp[r]) delete supp[r];
      });
      // ce qui change ici
      var aChanger = [];
      self.o.cles.forEach(function (s) {
        var loc = (function () { try { return J(localStorage.getItem(s.k), undefined); } catch (e) { return undefined; } })();
        var nv = reconstruire(s, loc, M, ordreDist);
        var a = JSON.stringify(loc), b = JSON.stringify(nv);
        if (a !== b && !(nv === undefined && loc === undefined)) aChanger.push({ k: s.k, v: nv });
      });
      var appliquer = function () {
        aChanger.forEach(function (c) { try { if (c.v === undefined) localStorage.removeItem(c.k); else localStorage.setItem(c.k, JSON.stringify(c.v)); } catch (e) { } });
        E.maj = maj; E.supp = supp; E.hs = {}; E.init = 1; Object.keys(M).forEach(function (r) { E.hs[r] = hache(M[r]); });
        var raw = {}; self.o.cles.forEach(function (s) { try { raw[s.k] = localStorage.getItem(s.k); } catch (e) { } }); E.raw = raw;
        self.saveE();
        if (aChanger.length && self.o.appliquer) try { self.o.appliquer(aChanger.map(function (c) { return c.k; })); } catch (e) { }
      };
      if (aChanger.length && self.o.occupe && self.o.occupe()) { self.attente = true; return; }   // on réessaiera
      self.attente = false;
      appliquer();
      // envoyer si GitHub n'a pas la même chose
      var recs = {}; Object.keys(M).forEach(function (r) { recs[r] = { v: M[r], maj: maj[r] }; });
      var avant = JSON.stringify({ r: R, s: DS }), apres = JSON.stringify({ r: recs, s: supp });
      if (avant === apres) return;
      return chiffrer({ v: 1, app: self.id, at: Date.now(), recs: recs, supp: supp }).then(function (enc) {
        var files = {}; files[nom] = { content: JSON.stringify(enc) };
        return gh('/gists/' + g.id, { method: 'PATCH', body: { files: files } });
      });
    });
  };

  /* ---------------- moteur ---------------- */
  function pret() { return !!(CONF.token && CONF.cle && CONF.gist && CS && navigator.onLine !== false); }
  var file = Promise.resolve(), tSync = 0;
  function synchroniser(ids) {
    if (!pret()) return Promise.resolve();
    file = file.then(function () {
      ETAT.enCours = true; majUi();
      return gh('/gists/' + CONF.gist).then(function (g) {
        var l = (ids || Object.keys(APPS)).filter(function (id) { return APPS[id] && CONF.off !== true && !(CONF.offApps || {})[id]; });
        return l.reduce(function (p, id) { return p.then(function () { return APPS[id].synchro(g).then(function () { if (l.length > 1) return gh('/gists/' + CONF.gist).then(function (g2) { g = g2; }); }); }); }, Promise.resolve());
      }).then(function () { ETAT.at = Date.now(); ETAT.err = ''; CONF.at = ETAT.at; saveConf(); }, function (e) {
        ETAT.err = e && (e.status === 401) ? 'clé GitHub refusée' : e && e.status === 403 ? 'la clé n\'a pas la permission « Gists »' : e && e.status === 404 ? 'synchro introuvable sur GitHub (refaites les réglages)' : e && e.name === 'OperationError' ? 'phrase secrète différente sur un autre appareil' : (e && e.message) || 'injoignable';
      }).then(function () { ETAT.enCours = false; majUi(); });
    });
    return file;
  }
  // une synchro déjà prévue n'est pas repoussée (la surveillance revient toutes les 2,5 s tant que le changement n'est pas envoyé)
  function bientot(ms) { if (tSync && !(ms < 1000)) return; clearTimeout(tSync); tSync = setTimeout(function () { tSync = 0; synchroniser(); }, ms || 3000); }
  // surveiller les clés : un changement local déclenche une synchro quelques secondes après
  setInterval(function () {
    if (!pret()) return;
    var chg = Object.keys(APPS).some(function (id) { return APPS[id].changeLocal() || APPS[id].attente; });
    if (chg) bientot(3000);
  }, 2500);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) bientot(800); });
  window.addEventListener('online', function () { bientot(800); });
  setInterval(function () { if (!document.hidden) synchroniser(); }, 120000);

  /* ---------------- réglages : clé GitHub + phrase secrète ---------------- */
  function configurer(token, phrase) {
    token = String(token || CONF.token || '').trim(); phrase = String(phrase || '');
    if (!token) return Promise.reject(new Error('Collez votre clé GitHub (github_pat_…).'));
    if (phrase.length < 8) return Promise.reject(new Error('Phrase secrète : au moins 8 caractères.'));
    if (!CS) return Promise.reject(new Error('Chiffrement indisponible sur cet appareil.'));
    return chercherGist(token).then(function (g) {
      if (g) {
        return gh('/gists/' + g.id, null, token).then(function (full) { g = full; return fichier(full, 'sel.json'); }).then(function (sel) {
          if (!sel || !sel.sel) throw new Error('Fichier de synchro incomplet sur GitHub.');
          return derive(phrase, sel.sel).then(function (k) {
            return dechiffrer(sel.temoin, k).then(function (t) { if (t !== 'MAG') throw 0; return { g: g, k: k }; }, function () { var e = new Error('Phrase secrète différente de celle des autres appareils.'); e.phrase = 1; throw e; });
          });
        });
      }
      var sel = b64(crypto.getRandomValues(new Uint8Array(16)));
      return derive(phrase, sel).then(function (k) {
        return chiffrer('MAG', k).then(function (temoin) {
          return gh('/gists', { method: 'POST', body: { description: GDESC, public: false, files: { 'sel.json': { content: JSON.stringify({ v: 1, sel: sel, iter: ITER, temoin: temoin }) } } } }, token)
            .then(function (n) { return { g: n, k: k }; });
        });
      });
    }).then(function (r) {
      return CS.exportKey('raw', r.k).then(function (raw) {
        KEY = null; CONF.token = token; CONF.cle = b64(raw); CONF.gist = r.g.id; saveConf();
        Object.keys(APPS).forEach(function (id) { APPS[id].E.init = 0; });   // première synchro : ce qui est déjà sur GitHub l'emporte en cas de doublon
        return synchroniser();
      });
    }, function (e) {
      if (e && e.status === 401) throw new Error('Clé GitHub refusée (copiée en entier ?).');
      if (e && e.status === 403) throw new Error('La clé n\'a pas la permission « Gists : Read and write ».');
      throw e;
    });
  }
  function oublier() { CONF = {}; KEY = null; saveConf(); Object.keys(APPS).forEach(function (id) { try { localStorage.removeItem(APPS[id].EK); } catch (e) { } APPS[id].E = { hs: {}, maj: {}, supp: {}, raw: {} }; }); }

  var CSS = '#magSync{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:end center;background:rgba(0,0,0,.55);font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#e9eef3}' +
    '#magSync .ms{width:min(560px,100%);max-height:92vh;overflow:auto;background:#141a21;border:1px solid #2b3642;border-radius:18px 18px 0 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom,0px));box-shadow:0 -10px 40px rgba(0,0,0,.5)}' +
    '@media(min-width:700px){#magSync{place-items:center}#magSync .ms{border-radius:18px}}' +
    '#magSync h2{margin:0 0 4px;font-size:1.2em}#magSync p{margin:6px 0;color:#b7c3cf}#magSync .n{font-size:.85em;color:#8c9aa8}' +
    '#magSync label{display:block;margin:12px 0 4px;font-weight:600}#magSync input[type=password],#magSync input[type=text]{width:100%;box-sizing:border-box;padding:11px 12px;border-radius:10px;border:1px solid #33404d;background:#0c1116;color:#e9eef3;font:inherit}' +
    '#magSync .r{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}#magSync button{padding:10px 14px;border-radius:10px;border:1px solid #33404d;background:#1d2630;color:#e9eef3;font:inherit;cursor:pointer}' +
    '#magSync button.p{background:#2f7de1;border-color:#2f7de1;color:#fff}#magSync button.b{color:#ff8a8a}#magSync .ok{color:#6fd6a4}#magSync .ko{color:#ff8a8a}' +
    '#magSync .ap{display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid #232c36}#magSync ol{margin:6px 0 0 18px;padding:0;color:#b7c3cf}#magSync a{color:#7fb6ff}';
  function etatTxt() {
    if (!CONF.cle) return '<span class="n">Pas encore réglée sur cet appareil.</span>';
    if (ETAT.enCours) return 'Synchronisation…';
    if (ETAT.err) return '<span class="ko">Échec : ' + esc(ETAT.err) + '.</span>';
    var at = ETAT.at || CONF.at;
    return at ? '<span class="ok">Synchronisé ' + new Date(at).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '</span>' : 'Pas encore synchronisé.';
  }
  function majUi() { var e = document.getElementById('msEtat'); if (e) e.innerHTML = etatTxt(); }
  function ouvrir() {
    var old = document.getElementById('magSync'); if (old) old.remove();
    if (!document.getElementById('magSyncCss')) { var st = document.createElement('style'); st.id = 'magSyncCss'; st.textContent = CSS; document.head.appendChild(st); }
    var w = document.createElement('div'); w.id = 'magSync'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', 'Synchronisation');
    var apps = Object.keys(APPS).map(function (id) { var on = !(CONF.offApps || {})[id]; return '<div class="ap"><span>' + esc(APPS[id].o.nom || id) + '</span><label style="margin:0;font-weight:400"><input type="checkbox" data-app="' + esc(id) + '"' + (on ? ' checked' : '') + '> synchroniser</label></div>'; }).join('');
    w.innerHTML = '<div class="ms"><h2>Synchronisation entre appareils</h2>' +
      '<p>Téléphone, tablette et PC gardent les mêmes données. Elles passent par votre compte GitHub, <b>chiffrées</b> avec votre phrase secrète : personne ne peut les lire sans elle.</p>' +
      '<p id="msEtat">' + etatTxt() + '</p>' + apps +
      (CONF.cle ? '<div class="r"><button class="p" id="msGo">Synchroniser maintenant</button><button id="msRegl">Changer les réglages</button><button class="b" id="msOff">Arrêter sur cet appareil</button><button id="msX">Fermer</button></div><div id="msForm" hidden></div>'
        : '<div id="msForm"></div>') + '</div>';
    document.body.appendChild(w);
    function form() {
      var f = document.getElementById('msForm'); f.hidden = false;
      f.innerHTML = '<label for="msTok">Clé GitHub</label><input id="msTok" type="password" autocomplete="off" placeholder="github_pat_…">' +
        '<p class="n">Celle de l\'Atelier de cadrans convient si elle a <b>Gists : Read and write</b> (github.com › Settings › Developer settings › Fine-grained tokens). ' + (CONF.token ? 'Laissez vide pour garder la clé actuelle.' : '') + '</p>' +
        '<label for="msPh">Phrase secrète</label><input id="msPh" type="password" autocomplete="new-password" placeholder="au moins 8 caractères">' +
        '<p class="n">La même sur tous vos appareils. Elle n\'est envoyée nulle part ; si vous l\'oubliez, les données synchronisées ne peuvent plus être lues (celles de chaque appareil restent).</p>' +
        '<p id="msErr" class="ko" hidden></p><div class="r"><button class="p" id="msSave">Enregistrer et synchroniser</button><button id="msX2">Fermer</button></div>';
      document.getElementById('msSave').onclick = function () {
        var b = this, e = document.getElementById('msErr'); b.disabled = true; b.textContent = 'Vérification…'; e.hidden = true;
        configurer(document.getElementById('msTok').value, document.getElementById('msPh').value).then(function () { ouvrir(); }, function (x) { e.textContent = x.message || String(x); e.hidden = false; b.disabled = false; b.textContent = 'Enregistrer et synchroniser'; });
      };
      document.getElementById('msX2').onclick = fermer;
      setTimeout(function () { var t = document.getElementById(CONF.token ? 'msPh' : 'msTok'); if (t) t.focus(); }, 50);
    }
    function fermer() { w.remove(); }
    w.addEventListener('click', function (e) { if (e.target === w) fermer(); });
    w.querySelectorAll('[data-app]').forEach(function (c) { c.onchange = function () { CONF.offApps = CONF.offApps || {}; if (c.checked) delete CONF.offApps[c.dataset.app]; else CONF.offApps[c.dataset.app] = 1; saveConf(); }; });
    if (!CONF.cle) form();
    else {
      document.getElementById('msGo').onclick = function () { synchroniser(); };
      document.getElementById('msRegl').onclick = form;
      document.getElementById('msOff').onclick = function () { if (confirm('Arrêter la synchronisation sur cet appareil ? Les données restent ici et sur les autres appareils.')) { oublier(); ouvrir(); } };
      document.getElementById('msX').onclick = fermer;
    }
  }

  /* ---------------- canaux : petits messages chiffrés entre appareils (télécommande de Majordome) ----------------
     Un fichier du gist par canal (« canal-<nom>.json »), écrit en entier par l'appareil qui envoie.
     Lecture légère : requête conditionnelle (ETag) ; GitHub répond 304 sans rien renvoyer si rien n'a changé. */
  var etag = '', dernierGist = null;
  function gistFrais() {
    var h = { 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Authorization': 'Bearer ' + CONF.token };
    if (etag && dernierGist) h['If-None-Match'] = etag;
    return fetch(API + '/gists/' + CONF.gist, { headers: h, cache: 'no-store' }).then(function (r) {
      if (r.status === 304 && dernierGist) return dernierGist;
      if (!r.ok) { var e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
      etag = r.headers.get('ETag') || ''; return r.json().then(function (g) { dernierGist = g; return g; });
    });
  }
  function canalLire(nom) {
    if (!pret()) return Promise.reject(new Error('synchro non réglée'));
    return gistFrais().then(function (g) { return fichier(g, 'canal-' + nom + '.json'); }).then(function (enc) { return enc && enc.ct ? dechiffrer(enc) : null; });
  }
  function canalEcrire(nom, obj) {
    if (!pret()) return Promise.reject(new Error('synchro non réglée'));
    return chiffrer(obj).then(function (enc) { var files = {}; files['canal-' + nom + '.json'] = { content: JSON.stringify(enc) }; return gh('/gists/' + CONF.gist, { method: 'PATCH', body: { files: files } }); })
      .then(function (g) { etag = ''; return g; });
  }

  window.MAGSync = {
    app: function (o) {
      if (!o || !o.id || !Array.isArray(o.cles)) return;
      APPS[o.id] = new Appli(o);
      if (pret()) bientot(1200);
    },
    ouvrir: ouvrir,
    synchroniser: synchroniser,
    actif: function () { return !!CONF.cle; },
    pret: pret,
    canalLire: canalLire,
    canalEcrire: canalEcrire,
    etat: function () { return { pret: pret(), at: ETAT.at || CONF.at || 0, err: ETAT.err, enCours: ETAT.enCours }; },
    _t: { fiches: fiches, reconstruire: reconstruire, hache: hache }
  };
})();
