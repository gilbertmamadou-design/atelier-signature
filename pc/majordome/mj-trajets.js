/* COPIE GÉNÉRÉE par pc/build-pc.py depuis applis/www-majordome/mj-trajets.js : ne pas modifier ici. */
/* =====================================================================
   Majordome › Trajets, carburants et réponses à jour (PC et téléphone).
   - trajets : « combien de temps pour aller à Fos-sur-Mer ? », « c'est loin, Avignon ? », « itinéraire pour Martigues » ;
     « à quelle heure dois-je partir pour mon rendez-vous ? » (prochain rendez-vous de l'agenda qui a un lieu) ;
     temps de route habituel (IGN, OpenStreetMap en secours), sans le trafic en direct : lien Google Maps pour le voir.
   - carburants : « prix du gazole », « où faire le plein le moins cher ? », « prix du SP98 à Salon » (flux officiel).
   - « cherche sur internet … » : réponse parlée de Claude avec recherche (clé API, mj-ia.js), sinon le navigateur.
   Services publics gratuits, sans clé. PC : lus par le programme Suite MAG (pc-exe/internet.js) ;
   téléphone : lus par Android (MAGActualites.http, via X.httpText).
   ===================================================================== */
(function () {
  'use strict';
  var MJ = window.Majordome; if (!MJ || !MJ._) return;
  var X = MJ._, H = X.H, S = X.S, esc = X.esc, E = window.MAGEXE || null, NLU = window.MJNLU;
  if (!E && !X.ANDROID) return;   // navigateur seul : pas de lecteur de pages (CORS)
  function J(s, d) { if (s && typeof s === 'object') return s; try { return JSON.parse(s); } catch (e) { return d; } }
  function deacc(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ').replace(/[^a-z0-9 -]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function cap(s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }
  function maison() { var p = S.place; return p && p.lat != null ? { lat: +p.lat, lon: +p.lon, name: p.name || 'chez vous' } : { lat: 43.6997, lon: 5.0867, name: 'Lamanon' }; }
  // PC : le programme lit la page (pc-exe/internet.js) ; téléphone : requête faite par Android (pas de blocage CORS)
  function web(url) {
    if (E && E.web) return E.web(url).then(function (r) { if (!r || !r.ok) throw new Error(r && r.err || 'pas de réponse'); return r.json; });
    return X.httpText(url, true).then(function (t) { return JSON.parse(t); });
  }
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
    var B = X.B;   // PC : MAGMajordome ; téléphone : agenda d'Android (MAGAgenda)
    if (!window.MAGAgenda && !(B && B.loadAgenda)) return X.answer('Je n\'ai pas accès à l\'agenda ici.').done;
    return Promise.resolve(window.MAGAgenda || Promise.resolve(B.loadAgenda()).then(function (A0) { return A0 && A0.instances ? A0 : window.MAGAgenda; })).then(function (A) {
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
  if (NLU && NLU.parse && !NLU.__trajets) {
    var orig = NLU.parse;
    NLU.parse = function (text, ctx) {
      if (!ctx || !ctx.expect) { try { var a = analyse(text); if (a) return a; } catch (e) { console.warn(e); } }
      return orig.apply(this, arguments);
    };
    NLU.__trajets = true;
  }
  MJ.analysePC = MJ.analyseTrajets = analyse;   // pour les essais
  // exemples (aide « Ce que je sais faire » et liste donnée à Claude pour réécrire les phrases)
  if (Array.isArray(X.HELP)) X.HELP.push(['Trajets et carburants', ['combien de temps pour aller à Marseille', 'à quelle heure dois-je partir pour mon rendez-vous', 'prix du gazole autour de Lamanon', 'où faire le plein le moins cher', 'cherche sur internet les horaires de la déchetterie']]);
})();
