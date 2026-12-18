/* COPIE GÉNÉRÉE par pc/build-pc.py depuis applis/www-majordome/mj-pc.js : ne pas modifier ici. */
/* =====================================================================
   Majordome › PC (programme Suite MAG seulement : window.MAGEXE). Le téléphone et la tablette ne chargent pas ce fichier.
   1. Whisper : reconnaissance vocale hors ligne très précise (pc-exe/whisper.js) : installation du modèle, choix,
      préchauffage, vocabulaire de Majordome donné à Whisper (noms des routines, des listes, de l'assistant).
   2. Internet utile (pc-exe/internet.js, services publics gratuits, sans clé) :
      - trajets : « combien de temps pour aller à Fos-sur-Mer ? », « c'est loin, Avignon ? », « itinéraire pour Martigues » ;
        « à quelle heure dois-je partir pour mon rendez-vous ? » (prochain rendez-vous de l'agenda qui a un lieu) ;
        temps de route habituel (IGN, OpenStreetMap en secours), sans le trafic en direct : lien Google Maps pour le voir.
      - carburants : « prix du gazole », « où faire le plein le moins cher ? », « prix du SP98 à Salon » (flux officiel).
      - « cherche sur internet … » : réponse parlée de Claude avec recherche (clé API, mj-ia.js), sinon le navigateur.
   3. Écran Jarvis (mj-visage.js) : la sphère suit le niveau du micro et de la voix, « réflexion » pendant que Whisper
      écrit, minuteurs et rappels de Majordome affichés avec leur compte à rebours (fj-pc.js côté écran).
   ===================================================================== */
(function () {
  'use strict';
  var MJ = window.Majordome; if (!MJ || !MJ._ || !window.MAGEXE) return;
  var X = MJ._, H = X.H, S = X.S, esc = X.esc, E = window.MAGEXE, WX = E.whisper, NLU = window.MJNLU;
  var CERVEAU = /[?&]cerveau=1/.test(location.search);
  function J(s, d) { if (s && typeof s === 'object') return s; try { return JSON.parse(s); } catch (e) { return d; } }
  function deacc(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ').replace(/[^a-z0-9 -]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function cap(s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }
  function maison() { var p = S.place; return p && p.lat != null ? { lat: +p.lat, lon: +p.lon, name: p.name || 'chez vous' } : { lat: 43.6997, lon: 5.0867, name: 'Lamanon' }; }

  /* =========================== 1. Whisper =========================== */
  var W = { dispo: false, state: 'none', modeles: [] };
  function lireEtat() { if (!WX) return Promise.resolve(W); return WX.etat().then(function (e) { if (e) W = e; return W; }, function () { return W; }); }
  var TAILLE = function (o) { return Math.round(o / 1e6) + ' Mo'; };
  function sheetHtml() {
    var h = '<p class="note">Whisper reconnaît votre voix <b>sur ce PC, sans internet</b> : bien plus précis que le petit modèle Vosk, il comprend les phrases naturelles, le bruit et les accents. ' +
      'Il faut le télécharger une seule fois. Le mot de réveil « ' + esc(S.name) + ' » reste écouté par Vosk (plus léger).</p>';
    if (!W.dispo) return h + '<p class="note warn">Le moteur Whisper n\'est pas dans cette version du programme. Installez la dernière version de Suite MAG.</p>';
    if (W.state === 'downloading') h += '<div class="set"><div class="t">Téléchargement en cours<small>' + Math.round((W.progress || 0) * 100) + ' %</small></div><button class="btn sm" data-w="annuler">Annuler</button></div>' +
      '<div style="height:8px;border-radius:4px;background:var(--bg4,#1b2635);overflow:hidden"><div style="height:100%;width:' + Math.round((W.progress || 0) * 100) + '%;background:var(--acc,#46d9c2)"></div></div>';
    (W.modeles || []).forEach(function (m) {
      var actif = W.modele === m.id && m.installe;
      h += '<div class="set"><div class="t">' + esc(m.nom) + (m.id === 'precis' ? ' · conseillé' : '') + '<small>' + TAILLE(m.taille) + ' · ' +
        (m.id === 'rapide' ? 'réponse quasi immédiate, un peu moins juste' : m.id === 'precis' ? 'très bon français, 1 à 2 secondes' : 'le plus juste, plus lent (PC puissant)') +
        (actif ? ' · <b>utilisé</b>' : m.installe ? ' · installé' : '') + '</small></div>' +
        (m.installe ? (actif ? '' : '<button class="btn sm" data-w="choisir" data-id="' + m.id + '">Utiliser</button>') + '<button class="btn sm" data-w="supprimer" data-id="' + m.id + '">Supprimer</button>'
          : W.state === 'downloading' ? '' : '<button class="btn sm pri" data-w="telecharger" data-id="' + m.id + '">Installer</button>') + '</div>';
    });
    if (W.msg) h += '<p class="note warn">' + esc(W.msg) + '</p>';
    if (W.state === 'ready') h += '<div class="set"><div class="t">Écouter avec Whisper<small>' + (S.engine === 'whisper' ? 'Oui : chaque commande passe par Whisper' : 'Non : Majordome utilise encore ' + (S.engine === 'web' ? 'Web Speech' : 'Vosk')) + '</small></div><label class="sw"><input type="checkbox" id="wOn"' + (S.engine === 'whisper' ? ' checked' : '') + '><span></span></label></div>';
    h += '<p class="note">L\'audio de vos commandes reste sur l\'ordinateur. Le modèle vient de Hugging Face (ggerganov/whisper.cpp), licence MIT.</p>';
    return h;
  }
  var ouverte = false;
  function bindSheet(b) {
    if (!b) return;
    b.onclick = function (e) {
      var x = e.target.closest('[data-w]'); if (!x) return;
      var a = x.dataset.w, id = x.dataset.id;
      if (a === 'telecharger') { WX.telecharger(id).then(function (r) { if (r && r.ok) { S.engine = 'whisper'; X.saveS(); X.toast('Whisper est prêt : Majordome l\'utilise maintenant.'); prechauffer(); } else if (r && r.err) X.toast(r.err); }); X.toast('Téléchargement de Whisper…'); }
      else if (a === 'annuler') WX.annuler();
      else if (a === 'choisir') WX.choisir(id);
      else if (a === 'supprimer') WX.supprimer(id).then(function (e2) { W = e2 || W; if (W.state !== 'ready' && S.engine === 'whisper') { S.engine = 'vosk'; X.saveS(); } refresh(); });
    };
    var on = document.getElementById('wOn');
    if (on) on.onchange = function () { S.engine = this.checked ? 'whisper' : 'vosk'; X.saveS(); if (this.checked) prechauffer(); if (X.applyWake) try { X.applyWake(); } catch (x) { } refresh(); };
  }
  function refresh() {
    if (!ouverte || X.curSheet() !== 'whisper') { ouverte = false; return; }
    var b = document.querySelector('.sheet .body, #sheet .body, #shB') || null;
    var cont = document.getElementById('wBox');
    if (cont) { cont.innerHTML = sheetHtml(); bindSheet(cont); }
    else if (b) { b.innerHTML = '<div id="wBox">' + sheetHtml() + '</div>'; bindSheet(document.getElementById('wBox')); }
  }
  MJ.whisperSheet = function () {
    lireEtat().then(function () {
      var b = X.openSheet('Whisper · reconnaissance vocale', '<div id="wBox">' + sheetHtml() + '</div>', 'whisper');
      ouverte = true; bindSheet(document.getElementById('wBox') || b);
    });
  };
  var prevOnW = MJ.onWhisper;
  MJ.onWhisper = function (d) { if (d && typeof d === 'object' && d.state) W = d; refresh(); if (prevOnW) try { prevOnW(d); } catch (e) { } };
  function prechauffer() { if (WX && S.engine === 'whisper') WX.prechauffer().catch(function () { }); }
  // vocabulaire de Majordome donné à Whisper : il écrit mieux ces mots-là
  MJ.amorce = function () {
    var mots = [S.name || 'Majordome'];
    (S.routines || []).slice(0, 12).forEach(function (r) { if (r && r.name) mots.push(r.name); });
    try { Object.keys(J(localStorage.getItem('majordome:listes'), {}) || {}).slice(0, 8).forEach(function (k) { mots.push(k); }); } catch (e) { }
    return mots.join(', ') + '. Allume la lumière du salon. Ferme les volets. Quelle heure est-il ? Mets un minuteur de dix minutes. ' +
      'Météo à ' + maison().name + ', vent et rafales. Formation échafaudage. Prix du gazole. Combien de temps pour aller à Marseille ? Lance un quiz sur le harnais. Réponse A, réponse B, réponse C, réponse D. Vrai ou faux.';
  };
  function bootAnim() { try { return localStorage.getItem('mj:demarrage') !== 'off'; } catch (e) { return true; } }
  // réglages : une ligne « Whisper » sous la reconnaissance vocale (via settingsExtra, en tête des sections ajoutées)
  var prevExtra = MJ.settingsExtra, prevBind = MJ.settingsBind;
  MJ.settingsExtra = function () {
    var h = prevExtra ? prevExtra() : '';
    var ligne = '<div class="sect" id="f-whisper">Whisper (PC)</div><div class="set"><div class="t">Reconnaissance Whisper<small>' +
      (!W.dispo ? 'Absente de cette version du programme' : W.state === 'ready' ? 'Installée' + (S.engine === 'whisper' ? ', utilisée' : ', pas utilisée') : W.state === 'downloading' ? 'Téléchargement ' + Math.round((W.progress || 0) * 100) + ' %' : 'Non installée') +
      '</small></div><button class="btn sm" id="sWhisper">Gérer</button></div>' +
      '<div class="set"><div class="t">Démarrage animé<small>Séquence « initialisation » de l\'écran Jarvis à l\'ouverture (3 secondes, un clic la passe)</small></div><label class="sw"><input type="checkbox" id="sBootAnim"' + (bootAnim() ? ' checked' : '') + '><span></span></label></div>';
    return ligne + h;
  };
  MJ.settingsBind = function (b) {
    if (prevBind) prevBind(b);
    var x = document.getElementById('sWhisper'); if (x) x.onclick = function () { MJ.whisperSheet(); };
    var y = document.getElementById('sBootAnim'); if (y) y.onchange = function () { try { localStorage.setItem('mj:demarrage', this.checked ? 'on' : 'off'); } catch (e) { } };
  };
  lireEtat().then(function () {
    if (CERVEAU) return;
    if (S.engine === 'whisper' && W.state === 'ready') prechauffer();
    // première fois : proposer Whisper une fois
    if (W.dispo && W.state !== 'ready' && !S.whisperPropose) {
      S.whisperPropose = true; X.saveS();
      setTimeout(function () {
        X.ask('Nouveau : Whisper, une reconnaissance vocale bien plus précise, sur ce PC et sans internet. Je l\'installe ? Il faut télécharger environ 190 Mo une seule fois.', 'yesno', { yes: 'Oui, installer', k: 'Whisper' })
          .then(function (y) { if (y) { MJ.whisperSheet(); WX.telecharger('precis').then(function (r) { if (r && r.ok) { S.engine = 'whisper'; X.saveS(); prechauffer(); X.answer('Whisper est installé. Je vous écoute avec lui désormais.'); } }); } });
      }, 4000);
    }
  });

  /* =========================== 2. Paramètres de Windows (phrase reconnue avant l'analyse habituelle) =========================== */
  // trajets, carburants et recherche sur internet : mj-trajets.js (commun avec le téléphone)
  if (NLU && NLU.parse && !NLU.__pcwin && E.windows) {
    var orig0 = NLU.parse;
    NLU.parse = function (text, ctx) {
      if (!ctx || !ctx.expect) {
        var t = deacc(text).replace(/^(?:majordome|jarvis|ok|dis|hey|alors|euh)\s+/, '');
        // « ouvre les paramètres de Windows » ; « ouvre les paramètres » seul reste ceux de Majordome
        if (/\b(parametres|reglages) (?:de |du |d )?(?:windows|l ordinateur|l ordi|ordinateur|pc|du pc|systeme)\b/.test(t)) return { intent: 'open_sys', p: { what: 'settings', sub: '', name: 'les paramètres de Windows' }, t: t, raw: text };
      }
      return orig0.apply(this, arguments);
    };
    NLU.__pcwin = true;
  }

  /* =========================== 2 bis. Programmes de Windows =========================== */
  // « ouvre Chrome », « lance Spotify », « ouvre Word », « ouvre les paramètres Wi-Fi » : menu Démarrer de Windows (pc-exe/applis.js)
  var WIN = E.windows, winApps = [];
  function lireWin() { if (!WIN) return; WIN.applis().then(function (l) { winApps = (l || []).map(function (a) { return { label: a.name, pkg: 'win:' + a.id, cls: '' }; }); }, function () { }); }
  if (WIN && !CERVEAU) { setTimeout(lireWin, 2500); setInterval(lireWin, 10 * 60000); }
  else if (WIN) setTimeout(lireWin, 9000);
  var prevCtx2 = MJ.ctxExtra;
  MJ.ctxExtra = function () {
    var o = {}; if (prevCtx2) try { o = Object.assign({}, prevCtx2() || {}); } catch (e) { }
    if (winApps.length) o.apps = (o.apps || []).concat(winApps);
    return o;
  };
  function winLancer(id, nom) {
    return WIN.lancer(id).then(function (r) {
      if (r && r.ok) return X.answer(X.withSir('J\'ouvre ' + (nom || r.nom)) + '.').done;
      return X.answer('Je n\'ai pas pu ouvrir ' + nom + (r && r.err ? ' : ' + r.err : '') + '.').done;
    }, function () { return X.answer('Je n\'ai pas pu ouvrir ' + nom + '.').done; });
  }
  function winCherche(noms) {
    for (var i = 0; i < noms.length; i++) {
      var n = deacc(noms[i]);
      var a = winApps.filter(function (x) { return deacc(x.label) === n; })[0] || winApps.filter(function (x) { return (' ' + deacc(x.label) + ' ').indexOf(' ' + n + ' ') >= 0; })[0];
      if (a) return a;
    }
    return null;
  }
  // grandes marques : le programme de Windows plutôt que l'appli de la Suite (« ouvre Word » → Microsoft Word s'il est installé)
  var MARQUES = /\b(word|excel|power ?point|outlook|onenote|one note|teams|chrome|edge|firefox|acrobat|vlc|spotify)\b/;
  var openApp0 = H.open_app;
  H.open_app = function (p, r) {
    if (WIN && p && p.ext && /^win:/.test(p.pkg || '')) return winLancer(String(p.pkg).slice(4), p.name);
    if (WIN && p && p.alt && /^win:/.test(p.alt.pkg || '') && MARQUES.test(deacc((MJ.cur && MJ.cur.q) || ''))) return winLancer(String(p.alt.pkg).slice(4), p.alt.name);
    // nom partiel d'un programme (« VLC » pour « VLC media player ») : tous les mots dits se retrouvent dans son nom
    if (WIN && p && p.unknown && winApps.length) {
      var mots = deacc(p.unknown).split(' ').filter(function (w) { return w && !/^(le|la|les|l|de|du|des|d|un|une|appli|application|programme|logiciel)$/.test(w); });
      var c = mots.length ? winApps.filter(function (x) { var lb = ' ' + deacc(x.label) + ' '; return mots.every(function (w) { return lb.indexOf(' ' + w + ' ') >= 0 || (w.length >= 4 && lb.indexOf(' ' + w) >= 0); }); }) : [];
      if (c.length === 1) return winLancer(c[0].pkg.slice(4), c[0].label);
      if (c.length > 1 && c.length <= 4) return X.ask('Lequel : ' + c.map(function (x) { return x.label; }).join(', ') + ' ?', 'choice', { choices: c.map(function (x) { return x.label; }), k: 'Ouvrir' })
        .then(function (v) { var a = typeof v === 'number' ? c[v - 1] : null; return a ? winLancer(a.pkg.slice(4), a.label) : X.answer('D\'accord.').done; });
    }
    return openApp0(p, r);
  };
  var SYSWIN = { calculator: ['Calculatrice', 'Calculator'], camera: ['Caméra', 'Camera'], clock: ['Horloge', 'Alarmes et horloge', 'Clock'], email: ['Outlook', 'Courrier', 'Mail'],
    store: ['Microsoft Store'], dialer: ['Lien avec Windows', 'Mobile connecté', 'Phone Link'], sms: ['Lien avec Windows', 'Mobile connecté', 'Phone Link'], gallery: ['Photos'], calendar: ['Calendrier', 'Outlook'], contacts: ['Contacts', 'Outlook'] };
  var openSys0 = H.open_sys;
  H.open_sys = function (p, r) {
    if (WIN && p) {
      if (p.what === 'settings') return WIN.reglage(p.sub || 'settings').then(function (x) { return X.answer(x && x.ok ? X.withSir('J\'ouvre ' + (p.sub ? 'les paramètres ' + (p.name || '').replace(/^les paramètres\s*/, '') : 'les paramètres de Windows')) + '.' : 'Je n\'ai pas pu ouvrir les paramètres de Windows.').done; });
      if (p.what === 'browser') return E.ouvrirLien('https://www.google.fr/').then(function () { return X.answer(X.withSir('J\'ouvre le navigateur') + '.').done; });
      var a = SYSWIN[p.what] ? winCherche(SYSWIN[p.what]) : null;
      if (a) return winLancer(a.pkg.slice(4), a.label);
    }
    return openSys0(p, r);
  };
  if (Array.isArray(X.HELP)) X.HELP.push(['Programmes du PC', ['ouvre Chrome', 'lance Spotify', 'ouvre Microsoft Word', 'ouvre la calculatrice', 'ouvre les paramètres Wi-Fi', 'lance la musique']]);

  /* =========================== 3. Écran Jarvis =========================== */
  if (CERVEAU || !window.BroadcastChannel) return;
  var bc = new BroadcastChannel('mag-visage');
  function post(m) { try { bc.postMessage(m); } catch (e) { } }
  // niveau du micro et de la voix → sphère de l'écran (≈ 20 par seconde)
  function relier() {
    var o = MJ.orb; if (!o || o.__pc) return !!o;
    var lvl = o.level, vox = o.voice, tl = 0, tv = 0;
    if (lvl) o.level = function (v, b) { var n = Date.now(); if (n - tl > 45) { tl = n; post({ t: 'niveau', v: +v || 0, b: b || null }); } return lvl.apply(o, arguments); };
    if (vox) o.voice = function (v) { var n = Date.now(); if (n - tv > 45) { tv = n; post({ t: 'voix', v: +v || 0 }); } return vox.apply(o, arguments); };
    o.__pc = true; return true;
  }
  if (!relier()) { var essais = 0, it = setInterval(function () { if (relier() || ++essais > 40) clearInterval(it); }, 250); }
  // Whisper écrit : la sphère passe en « réflexion »
  window.addEventListener('mj-transcrit', function () { post({ t: 'etat', s: window.MJ_TRANSCRIT ? 'think' : (MJ.listening ? 'listen' : 'idle') }); });
  // minuteurs, réveils et rappels de Majordome → écran (compte à rebours affiché par fj-pc.js)
  var vu = '', vuT = 0;
  function minuteurs(force) {
    var a = X.alarmes ? X.alarmes() : null; if (!a) return;
    var list = a.list.filter(function (o) { return o.kind !== 'hue'; }).map(function (o) { return { id: o.id, kind: o.kind, at: o.at, ms: o.ms || 0, label: o.label || '', text: o.text || '' }; });
    var sig = JSON.stringify([list, a.ringing, a.sw]);
    if (!force && sig === vu && Date.now() - vuT < 5000) return;
    vu = sig; vuT = Date.now();
    post({ t: 'minuteurs', list: list, ringing: a.ringing, sw: a.sw, now: Date.now() });
  }
  setInterval(minuteurs, 1000);
  bc.addEventListener('message', function (e) {
    var m = e.data || {};
    if (m.t === 'minuteurStop' && X.stopAlarm) { X.stopAlarm(String(m.id || '')); minuteurs(true); }
    if (m.t === 'ecranPret') { minuteurs(true); post({ t: 'nomAssistant', nom: S.name || 'Majordome', whisper: S.engine === 'whisper' && W.state === 'ready' }); }
  });
})();
