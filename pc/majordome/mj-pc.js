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

  /* =========================== 2. Internet utile =========================== */
  function web(url) { return E.web(url).then(function (r) { if (!r || !r.ok) throw new Error(r && r.err || 'pas de réponse'); return r.json; }); }
  function lieuNom(f) { var p = f.properties || {}; return p.city && p.type !== 'municipality' ? (p.name ? p.name + ', ' : '') + p.city : p.label || p.city || p.name; }
  function geocode(q) {
    var m = maison();
    return web('https://data.geopf.fr/geocodage/search/?limit=1&q=' + encodeURIComponent(q) + '&lat=' + m.lat + '&lon=' + m.lon).then(function (j) {
      var f = (j.features || [])[0];
      if (f && (f.properties || {}).score > 0.45) return { lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], name: lieuNom(f) };
      throw new Error('inconnu');
    }).catch(function () {
      return web('https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=fr&q=' + encodeURIComponent(q)).then(function (l) {
        if (!l || !l[0]) throw new Error('Je ne trouve pas « ' + q + ' ».');
        return { lon: +l[0].lon, lat: +l[0].lat, name: String(l[0].display_name || q).split(',').slice(0, 2).join(',') };
      });
    });
  }
  function route(a, b) {
    var ign = 'https://data.geopf.fr/navigation/itineraire?resource=bdtopo-osrm&profile=car&optimization=fastest&getSteps=false&getBbox=false&distanceUnit=kilometer&timeUnit=minute' +
      '&start=' + a.lon + ',' + a.lat + '&end=' + b.lon + ',' + b.lat;
    return web(ign).then(function (j) {
      if (j && isFinite(j.duration) && isFinite(j.distance)) return { min: +j.duration, km: +j.distance, src: 'IGN' };
      throw new Error('ign');
    }).catch(function () {
      return web('https://router.project-osrm.org/route/v1/driving/' + a.lon + ',' + a.lat + ';' + b.lon + ',' + b.lat + '?overview=false').then(function (j) {
        var r = j && j.routes && j.routes[0]; if (!r) throw new Error('Pas d\'itinéraire trouvé.');
        return { min: r.duration / 60, km: r.distance / 1000, src: 'OpenStreetMap' };
      });
    });
  }
  function dureeSay(min) { min = Math.round(min); if (min < 60) return min + ' minute' + (min > 1 ? 's' : ''); var h = Math.floor(min / 60), m = min % 60; return h + ' heure' + (h > 1 ? 's' : '') + (m ? ' ' + m : ''); }
  function lienCarte(a, b) { return 'https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=' + a.lat + ',' + a.lon + '&destination=' + b.lat + ',' + b.lon; }
  function carteHtml(titre, gros, sous, a, b) {
    return '<div class="k">' + esc(titre) + '</div><div class="big">' + esc(gros) + '</div><p>' + esc(sous) + '</p>' +
      '<p class="note">Temps habituel, sans le trafic en direct. <a href="' + esc(lienCarte(a, b)) + '" target="_blank" rel="noopener">Voir le trafic sur Google Maps</a></p>';
  }
  function horsLigne() { return X.answer('Il me faut internet pour ça, et la connexion ne répond pas.').done; }

  H.trajet = function (p) {
    if (!X.online()) return horsLigne();
    var dest = String(p.dest || '').trim(); if (!dest) return X.answer('Pour aller où ?').done;
    X.toast('Je calcule le trajet…');
    var dep = p.depuis ? geocode(p.depuis) : Promise.resolve(maison());
    return Promise.all([dep, geocode(dest)]).then(function (pts) {
      var a = pts[0], b = pts[1];
      return route(a, b).then(function (r) {
        var say = 'Pour aller à ' + b.name + (p.depuis ? ' depuis ' + a.name : '') + ', comptez environ ' + dureeSay(r.min) + ' en voiture, pour ' + Math.round(r.km) + ' kilomètres, hors bouchons.';
        return X.answer({ say: say, html: carteHtml('Trajet · ' + b.name, dureeSay(r.min), Math.round(r.km) + ' km depuis ' + a.name + ' (itinéraire ' + r.src + ')', a, b), k: 'Trajet' }).done;
      });
    }).catch(function (e) { return X.answer(String(e && e.message || e).length < 90 && !/^(ign|inconnu)$/.test(e.message) ? e.message : 'Je n\'ai pas pu calculer ce trajet.').done; });
  };
  H.partir = function (p) {
    if (!X.online()) return horsLigne();
    var B = window.MAGMajordome;
    if (!B || !B.loadAgenda) return X.answer('Je n\'ai pas accès à l\'agenda ici.').done;
    return Promise.resolve(B.loadAgenda()).then(function (A) {
      var now = Date.now(), l = J(A && A.instances ? A.instances(now, now + 3 * 864e5) : [], []) || [];
      var ev = l.filter(function (e) { return e && !e.all && e.b > now + 5 * 60000 && String(e.l || '').trim(); }).sort(function (a, b) { return a.b - b.b; })[0];
      if (!ev) return X.answer('Je ne vois pas de rendez-vous avec une adresse dans les trois prochains jours. Dites-moi plutôt : combien de temps pour aller à… et le lieu.').done;
      return geocode(ev.l).then(function (b) {
        var a = maison();
        return route(a, b).then(function (r) {
          var marge = r.min > 45 ? 15 : 10, quand = ev.b - (r.min + marge) * 60000, d = new Date(ev.b);
          var jour = new Date(ev.b).toDateString() === new Date().toDateString() ? '' : ' ' + (new Date(now + 864e5).toDateString() === d.toDateString() ? 'demain' : d.toLocaleDateString('fr-FR', { weekday: 'long' }));
          var say = 'Pour « ' + (ev.t || 'votre rendez-vous') + ' »' + jour + ' à ' + X.hmSay(ev.b) + ', à ' + b.name + ' : partez vers ' + X.hmSay(quand) + '. ' +
            'Le trajet prend environ ' + dureeSay(r.min) + ', j\'ai ajouté ' + marge + ' minutes de marge.';
          return X.answer({ say: say, html: carteHtml('Départ conseillé', X.hm(quand), (ev.t || 'Rendez-vous') + ' à ' + X.hm(ev.b) + ' · ' + b.name + ' · ' + dureeSay(r.min) + ' de route + ' + marge + ' min', a, b), k: 'Départ' }).done;
        });
      });
    }).catch(function (e) { return X.answer('Je n\'ai pas pu calculer l\'heure de départ' + (e && e.message && e.message.length < 80 ? ' : ' + e.message : '') + '.').done; });
  };

  var CARB = { gazole: ['gazole', 'Gazole'], sp95: ['sp95', 'SP95'], e10: ['e10', 'SP95-E10'], sp98: ['sp98', 'SP98'], e85: ['e85', 'E85 (bioéthanol)'], gpl: ['gplc', 'GPL'] };
  H.carburant = function (p) {
    if (!X.online()) return horsLigne();
    var c = CARB[p.carb] || CARB[S.carburant] || CARB.gazole, f = c[0];
    var lieu = p.ou ? geocode(p.ou) : Promise.resolve(maison());
    X.toast('Je regarde les prix…');
    return lieu.then(function (m) {
      var where = 'within_distance(geom, geom\'POINT(' + m.lon + ' ' + m.lat + ')\', ' + (p.km || 10) + 'km) and ' + f + '_prix is not null';
      var url = 'https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/prix-des-carburants-en-france-flux-instantane-v2/records?limit=20&order_by=' + f + '_prix%20asc&where=' + encodeURIComponent(where);
      return web(url).then(function (j) {
        var lim = Date.now() - 8 * 864e5;
        var l = (j.results || []).filter(function (r) { var t = Date.parse(r[f + '_maj'] || ''); return isFinite(+r[f + '_prix']) && (!isFinite(t) || t > lim); }).slice(0, 5);
        if (!l.length) return X.answer('Je ne trouve pas de prix récent du ' + c[1] + ' à moins de ' + (p.km || 10) + ' kilomètres de ' + m.name + '.').done;
        var prix = function (r) { return (+r[f + '_prix']).toFixed(3).replace('.', ','); };
        var nomSt = function (r) { return cap(String(r.adresse || '').toLowerCase()) + ', ' + cap(String(r.ville || '').toLowerCase()); };
        var b = l[0];
        var say = 'Le ' + c[1] + ' le moins cher près de ' + m.name + ' : ' + prix(b).replace(/0$/, '') + ' euro le litre, ' + nomSt(b) + '.' +
          (l[1] ? ' Ensuite ' + prix(l[1]).replace(/0$/, '') + ' euro à ' + cap(String(l[1].ville || '').toLowerCase()) + '.' : '');
        var html = '<div class="k">' + esc(c[1]) + ' · autour de ' + esc(m.name) + '</div>' + l.map(function (r, i) {
          return '<p style="margin:.3em 0"><b>' + prix(r) + ' €</b> ' + esc(nomSt(r)) + '</p>';
        }).join('') + '<p class="note">Prix officiels (prix-carburants.gouv.fr), mis à jour par les stations.</p>';
        return X.answer({ say: say, html: html, k: 'Carburant' }).done;
      });
    }).catch(function (e) { return X.answer('Je n\'ai pas pu lire les prix des carburants' + (e && e.message && e.message.length < 60 ? ' (' + e.message + ')' : '') + '.').done; });
  };

  // « cherche sur internet … » : avec la clé, réponse parlée (Claude cherche) ; sinon, la page de résultats comme avant
  var prevSearch = H.websearch;
  H.websearch = function (p, r) {
    var q = String(p.q || '').trim(), pr = q && MJ.iaQuestion ? MJ.iaQuestion(q, true) : null;
    if (!pr) return prevSearch(p, r);
    X.toast('Je cherche sur internet…');
    return pr.then(function (res) {
      if (res && res.reponse) return X.answer({ say: res.reponse, k: 'Sur internet' }).done;
      return prevSearch(p, r);
    }, function () { return prevSearch(p, r); });
  };

  // phrases reconnues ici, avant l'analyse habituelle (sinon « à quelle heure partir » serait l'heure, « SP98 » la bourse…)
  var reTrajet = /^(?:dis moi |peux tu me dire |tu peux me dire )?(?:(?:en )?combien de temps|combien d heures?|combien de minutes|combien de (?:km|kilometres)|quel temps de trajet|le temps de trajet|temps de trajet|duree du trajet|itineraire|trajet|quelle distance|a quelle distance|je mets combien de temps|il faut combien de temps|ca prend combien de temps|on met combien de temps|c est loin|est ce que c est loin|est ce loin)\b(.*)$/;
  function destination(rest) {
    var t = ' ' + rest + ' ', dep = null, m;
    if ((m = /\b(?:depuis|en partant de|a partir de)\s+(.+?)\s+(?:pour aller|pour|jusqu a|jusqu au|vers|a)\s+(.+)$/.exec(rest))) { dep = m[1]; t = ' ' + m[2] + ' '; }
    else if ((m = /\bde\s+([a-z].+?)\s+(?:a|au|jusqu a|jusqu au)\s+(.+)$/.exec(rest)) && !/^(route|voiture|trajet)/.test(m[1])) { dep = m[1]; t = ' ' + m[2] + ' '; }
    t = t.replace(/^\s*(?:me |m |pour |d ici |)?(?:aller|rouler|me rendre|se rendre|rejoindre|y aller|arriver)?\s*/, ' ')
      .replace(/^\s*(?:a|au|aux|en|jusqu a|jusqu au|jusqu aux|vers|pour|entre ici et|d ici a|d ici au|d ici jusqu a|a la|a l|chez)\s+/, ' ')
      .replace(/\s(?:en voiture|en auto|par la route|d ici|depuis ici|depuis chez moi|depuis la maison|maintenant|aujourd hui|s il te plait|s il vous plait|stp|svp)\b/g, ' ')
      .replace(/^\s*(?:la |le |les |l )/, ' ').replace(/\s+/g, ' ').trim();
    return { dest: t, depuis: dep };
  }
  var FUEL = [[/\b(gazole|gasoil|gas oil|diesel|gazoil)\b/, 'gazole'], [/\b(sp ?98|sans plomb 98|super 98)\b/, 'sp98'], [/\b(e ?10|sp95 e10|sp ?95 e ?10)\b/, 'e10'], [/\b(sp ?95|sans plomb 95|sans plomb)\b/, 'sp95'], [/\b(e ?85|bioethanol|ethanol|superethanol)\b/, 'e85'], [/\b(gpl|gplc)\b/, 'gpl']];
  function analyse(text) {
    var t = deacc(text).replace(/^(?:majordome|jarvis|ok|dis|hey|alors|euh)\s+/, '').replace(/\s+(?:majordome|jarvis)$/, '');
    if (!t || /^(?:j ai|je viens de|ajoute|note|depense|paye|j ai paye)\b/.test(t)) return null;
    // paramètres de Windows (« ouvre les paramètres de Windows ») ; « ouvre les paramètres » seul reste ceux de Majordome
    if (E.windows && /\b(parametres|reglages) (?:de |du |d )?(?:windows|l ordinateur|l ordi|ordinateur|pc|du pc|systeme)\b/.test(t)) return { intent: 'open_sys', p: { what: 'settings', sub: '', name: 'les paramètres de Windows' }, t: t, raw: text };
    // heure de départ pour le prochain rendez-vous
    if (/\b(?:a quelle heure|quand|vers quelle heure)\b.*\b(?:partir|je pars|dois je partir|je dois partir|faut il partir|il faut partir|faut que je parte|dois partir|prendre la route)\b/.test(t) &&
      !/\b(?:pour aller|jusqu|vers) [a-z]/.test(t.replace(/\b(?:pour aller a mon|pour mon|pour ma|pour le|pour la)\b/g, ''))) return { intent: 'partir', p: {}, t: t, raw: text };
    var m = reTrajet.exec(t);
    var loin = m && /^(?:c est loin|est ce que c est loin|est ce loin)$/.test(t.slice(0, t.length - m[1].length).trim());
    if (m && (loin || /\b(?:aller|rendre|rejoindre|jusqu|vers|pour|a|au|en|d ici|depuis|de)\b/.test(m[1])) && !/\b(minuteur|cuisson|cuire|chrono|reste t il|reste il|il reste|ca fait)\b/.test(t)) {
      var d = destination(m[1].trim());
      if (d.dest && d.dest.length > 1 && !/^(?:la|le|chez moi|la maison|maison|ici|travail|boulot)$/.test(d.dest)) return { intent: 'trajet', p: d, t: t, raw: text };
    }
    // carburants
    var carb = null; FUEL.some(function (f) { if (f[0].test(t)) { carb = f[1]; return true; } return false; });
    var plein = /\b(faire le plein|faire de l essence|mettre de l essence|station essence|station service|stations essence|pompe a essence)\b/.test(t);
    var essence = /\b(essence|carburant|carburants)\b/.test(t);
    if ((carb || plein || essence) && (plein || /\b(prix|cout|coute|coutent|tarif|cher|chere|moins cher|moins chere|combien|ou|quel|quelle|quels)\b/.test(t))) {
      var o = /\b(?:a|au|autour de|pres de|vers|sur|du cote de|dans le coin de)\s+([a-z][a-z -]{2,40})$/.exec(t), ou = o ? o[1].replace(/\b(moins cher|moins chere|en ce moment|aujourd hui|maintenant)\b/g, '').trim() : '';
      if (/^(?:moi|la maison|chez moi|ici|cote|coin)$/.test(ou)) ou = '';
      if (!carb && essence && /\bessence\b/.test(t)) carb = 'e10';   // « l'essence » : le sans-plomb le plus courant
      return { intent: 'carburant', p: { carb: carb || '', ou: ou }, t: t, raw: text };
    }
    return null;
  }
  if (NLU && NLU.parse && !NLU.__pc) {
    var orig = NLU.parse;
    NLU.parse = function (text, ctx) {
      if (!ctx || !ctx.expect) { try { var a = analyse(text); if (a) return a; } catch (e) { console.warn(e); } }
      return orig.apply(this, arguments);
    };
    NLU.__pc = true;
  }
  MJ.analysePC = analyse;   // pour les essais
  // exemples (aide « Ce que je sais faire » et liste donnée à Claude pour réécrire les phrases)
  if (Array.isArray(X.HELP)) X.HELP.push(['Trajets et carburants (PC)', ['combien de temps pour aller à Marseille', 'à quelle heure dois-je partir pour mon rendez-vous', 'prix du gazole autour de Lamanon', 'où faire le plein le moins cher', 'cherche sur internet les horaires de la déchetterie']]);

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
