/* COPIE GÉNÉRÉE par pc/build-pc.py depuis applis/www-majordome/mj-quiz.js : ne pas modifier ici. */
/* =====================================================================
   Majordome › Quiz sécurité et voix (programme Suite MAG sur PC seulement : window.MAGEXE).
   1. Quiz sécurité de MAG Formation 13, comme dans Majordome Formation :
      - « lance un quiz sur le harnais », « quiz échafaudage roulant niveau expert, 10 questions », « un quiz » (un peu de tout),
        « quiz avec chrono », « quiz hors ligne » (banque fixe), « quiz avec de nouvelles questions » (Claude) ;
      - questions inventées par Claude quand la clé API est là (mj-ia.js, MJ.iaJSON), sinon banque fixe (mj-quiz-banque.js) ;
      - réponses à la voix (« réponse B », « la deux », « vrai », « je ne sais pas ») ou au clic, dans Majordome ou sur l'écran Jarvis ;
      - « un indice », « répète », « question suivante », « pause », « arrête le quiz », « revoir mes erreurs », « un autre quiz » ;
      - affichage en grand sur l'écran Jarvis (fj-pc.js, message « quiz »), bilan avec seuil de réussite de 75 %.
   2. Voix : « fais-moi écouter les voix d'homme » (Pierre et Gilles, téléchargées au besoin puis essayées),
      « prends la voix Pierre », « voix de femme », « reprends la voix de Windows ».
   ===================================================================== */
(function () {
  'use strict';
  var MJ = window.Majordome; if (!MJ || !MJ._ || !window.MAGEXE) return;
  if (/[?&]cerveau=1/.test(location.search)) return;
  var X = MJ._, S = X.S, esc = X.esc, BANQUE = window.MJQuizBanque || {};
  var bc = window.BroadcastChannel ? new BroadcastChannel('mag-visage') : null;
  function post(m) { try { if (bc) bc.postMessage(m); } catch (e) { } }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* =========================== 1. Quiz =========================== */
  var THEMES = { harnais: 'Harnais et travail en hauteur', gestes: 'Gestes et postures', montage: 'Montage d\'échafaudage', roulant: 'Échafaudage roulant', verif: 'Vérification journalière', reception: 'Mise en service et réception', tout: 'Un peu de tout' };
  var NIVEAUX = {
    decouverte: ['Découverte', 'adultes qui débutent dans le métier (aide monteur, travail en hauteur) mais connaissent déjà le chantier : questions concrètes de terrain sur les gestes et règles de base du poste, jamais évidentes ni infantiles'],
    confirme: ['Confirmé', 'personnes qui travaillent déjà en hauteur ou montent des échafaudages : questions de pratique et de situation, avec des pièges réalistes'],
    expert: ['Expert', 'monteurs et vérificateurs expérimentés : questions pointues (ordre de montage, amarrages, charges, vérifications, cas particuliers) mais sûres']
  };
  var SEUIL = 0.75, L = 'ABCD';
  var Q = { on: false };
  var dernier = lsGet('mj:quiz-cfg', { theme: 'tout', niveau: 'decouverte', n: 5, chrono: 0, src: '' });

  function estVF(x) { return x.t === 'vf' || (x.c.length === 2 && norm(x.c[0]) === 'vrai' && norm(x.c[1]) === 'faux'); }
  function prep(x) { var bonne = x.c[x.b], c = estVF(x) ? x.c.slice() : shuffle(x.c.slice()); return { t: estVF(x) ? 'vf' : 'qcm', q: x.q, c: c, b: c.indexOf(bonne), i: x.i || '', e: x.e || '' }; }

  // banque fixe : questions pas encore vues en priorité
  function banque(theme, n) {
    var pool = [];
    Object.keys(BANQUE).forEach(function (k) { if (theme === 'tout' || k === theme) BANQUE[k].forEach(function (x) { pool.push(x); }); });
    var vues = lsGet('mj:quiz-vues', []);
    var neuves = shuffle(pool.filter(function (x) { return vues.indexOf(x.q.slice(0, 60)) < 0; })), vieilles = shuffle(pool.filter(function (x) { return vues.indexOf(x.q.slice(0, 60)) >= 0; }));
    var l = neuves.concat(vieilles).slice(0, n);
    lsSet('mj:quiz-vues', l.map(function (x) { return x.q.slice(0, 60); }).concat(vues).slice(0, 40));
    return l.map(prep);
  }
  // questions inventées par Claude (clé API)
  function claude(theme, niveau, n) {
    var lv = NIVEAUX[niveau] || NIVEAUX.decouverte, vues = lsGet('mj:quiz-vues-ia-' + theme, []);
    var p = 'Tu es Majordome, l\'assistant de MAG Formation 13, organisme de formation de Gilbert Mamadou à Lamanon (travaux en hauteur, harnais, montage et vérification d\'échafaudages Layher Allround et Plettac Metrix, gestes et postures). ' +
      'Prépare un quiz de ' + n + ' questions pour des stagiaires adultes du secteur industrie. Thème : ' + THEMES[theme] + '. Niveau : ' + lv[0] + ' (' + lv[1] + '). ' +
      'Mélange environ deux tiers de questions "qcm" à 4 réponses courtes dont une seule juste, et un tiers de questions "vf" (vrai ou faux) dont les choix sont exactement ["Vrai","Faux"]. ' +
      'Les questions sont lues à voix haute : phrases courtes, réponses de quelques mots. ' +
      'Varie les situations concrètes de chantier ou d\'atelier, avec le vrai vocabulaire du métier (montant, lisse, moise, diagonale, garde-corps, plinthe, plancher, socle réglable, cale de répartition, amarrage, ancrage, longe, absorbeur d\'énergie, point d\'ancrage, tirant d\'air…). ' +
      'Règles, à vérifier pour chaque question avant de répondre : une seule bonne réponse, sans ambiguïté ; mauvaises réponses plausibles pour quelqu\'un du métier (jamais absurdes ni comiques) ; la bonne réponse n\'est pas toujours la plus longue ; l\'explication confirme exactement la réponse marquée bonne ; pas de double négation ; pas de question dont la réponse est dans l\'énoncé ; pas de culture générale. ' +
      'Uniquement des règles largement reconnues en prévention des risques ; aucun chiffre réglementaire dont tu n\'es pas certain, aucune référence de texte inventée. ' +
      'Pour chaque question : un indice qui aide sans donner la réponse, et une explication exacte d\'une ou deux phrases, au ton courtois et posé d\'un majordome. ' +
      (vues.length ? 'Pose des questions différentes de celles-ci, déjà posées récemment : ' + vues.slice(0, 25).join(' | ') + '. ' : '') +
      'Réponds uniquement avec du JSON valide : {"questions":[{"type":"qcm","q":"…","choix":["…","…","…","…"],"bonne":0,"indice":"…","explication":"…"}]}.';
    var pr = MJ.iaJSON ? MJ.iaJSON(p, { model: 'claude-sonnet-5-5', max: 5000, ms: 90000 }) : null;
    if (!pr) return null;
    return pr.then(function (d) {
      var l = ((d && d.questions) || []).filter(function (x) { return x && x.q && Array.isArray(x.choix) && x.choix.length >= 2 && x.choix.length <= 4 && x.bonne === (x.bonne | 0) && x.bonne >= 0 && x.bonne < x.choix.length; }).slice(0, n)
        .map(function (x) { return prep({ t: x.type === 'vf' ? 'vf' : 'qcm', q: String(x.q), c: x.choix.map(String), b: x.bonne, i: String(x.indice || ''), e: String(x.explication || '') }); });
      if (!l.length) throw new Error('questions illisibles');
      lsSet('mj:quiz-vues-ia-' + theme, l.map(function (x) { return x.q.slice(0, 120); }).concat(vues).slice(0, 40));
      return l;
    });
  }
  function iaDispo() { return !!(MJ.iaJSON && S.iaKey && X.online()); }

  /* --- affichage : Majordome (carte) + écran Jarvis (grand) --- */
  function etatEcran() {
    var x = Q.list && Q.list[Q.i];
    post({ t: 'quiz', d: Q.on ? {
      phase: Q.phase, label: Q.label, i: Q.i, n: Q.list ? Q.list.length : 0, res: Q.res, revision: !!Q.revision,
      x: x ? { t: x.t, q: x.q, c: x.c, b: Q.phase === 'reponse' ? x.b : -1, e: Q.phase === 'reponse' ? x.e : '' } : null,
      pick: Q.phase === 'reponse' ? Q.picks[Q.i] : null, indice: Q.indice ? x && x.i : '', fin: Q.fin || 0, pause: !!Q.pause,
      bilan: Q.phase === 'bilan' ? Q.bilan : null, msg: Q.msg || ''
    } : null });
  }
  function dots() { return '<span style="letter-spacing:.2em">' + Q.list.map(function (_, j) { return j < Q.res.length ? (Q.res[j] ? '🟢' : '🔴') : j === Q.i ? '🔷' : '◇'; }).join('') + '</span>'; }
  function dire(say, html) { return X.answer({ say: say, html: html, k: 'Quiz · ' + Q.label, ecran: false }).done; }
  var actx = null;
  function son(n, type) { if (S.quizSons === false) return; try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); var t0 = actx.currentTime; n.forEach(function (f, i) { var o = actx.createOscillator(), g = actx.createGain(), t = t0 + i * 0.13; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + 0.22); }); } catch (e) { } }

  /* --- écoute automatique de la réponse --- */
  function ecouteDispo() {
    var I = MJ.refresh ? MJ.refresh() : null; if (!I || !X.B || !X.B.listen) return false;
    if (S.engine === 'whisper') return !!(I.whisper && I.whisper.state === 'ready');
    if (S.engine === 'vosk') return !!(I.model && I.model.state === 'ready');
    if (S.engine === 'web') return !!I.web && S.webOk;
    return false;
  }
  var relances = 0;
  function ecouter() { if (!Q.on || Q.phase !== 'question' || S.quizEcoute === false || MJ.listening || !ecouteDispo()) return; try { MJ.listen({ follow: true }); } catch (e) { } }
  var evt0 = window.majordomeEvent;
  if (evt0 && !evt0.__quiz) {
    window.majordomeEvent = function (type, data) {
      var r = evt0.apply(this, arguments);
      // rien entendu pendant une question : on réécoute (deux fois au plus), le temps de réfléchir
      if (type === 'result' && Q.on && Q.phase === 'question') {
        var d = X.J(data, {}) || {};
        if (!(d.text && String(d.text).trim()) && relances < 2) { relances++; setTimeout(ecouter, 300); }
      }
      return r;
    };
    window.majordomeEvent.__quiz = true;
  }

  /* --- déroulé --- */
  var chronoT = 0, suiteT = 0;
  function stopChrono() { clearTimeout(chronoT); chronoT = 0; Q.fin = 0; }
  function demarrer(o) {
    o = o || {};
    var theme = o.theme || 'tout', niveau = o.niveau || 'decouverte', n = Math.max(3, Math.min(20, o.n || 5));
    dernier = { theme: theme, niveau: niveau, n: n, chrono: o.chrono || 0, src: o.src || '' }; lsSet('mj:quiz-cfg', dernier);
    var src = o.src === 'banque' ? 'banque' : o.src === 'ia' ? 'ia' : (iaDispo() ? 'ia' : 'banque');
    Q = { on: true, phase: 'prepare', list: null, i: 0, res: [], picks: [], label: THEMES[theme] + (src === 'ia' ? ' · ' + NIVEAUX[niveau][0] : ''), chrono: o.chrono || 0, theme: theme, src: src };
    if (src === 'ia') {
      if (!iaDispo()) { Q.on = false; etatEcran(); return X.answer(S.iaKey ? 'Il me faut internet pour inventer des questions. Dites plutôt : quiz hors ligne.' : 'Pour inventer de nouvelles questions, il me faut votre clé API, dans les réglages. Dites plutôt : quiz hors ligne.').done; }
      Q.msg = 'Je prépare ' + n + ' questions…'; etatEcran();
      X.toast('Je prépare les questions…');
      var p = dire('Je prépare vos ' + n + ' questions, un instant.', '<p>Je prépare ' + n + ' questions sur « ' + esc(THEMES[theme]) + ' », niveau ' + esc(NIVEAUX[niveau][0]) + '…</p>');
      return Promise.all([claude(theme, niveau, n), p]).then(function (r) { lancer(r[0]); }, function (e) {
        X.toast('Questions de Claude indisponibles (' + (e && e.message || e) + ') : questions fixes.');
        Q.label = THEMES[theme]; Q.src = 'banque'; lancer(banque(theme, n));
      });
    }
    return lancer(banque(theme, n));
  }
  function lancer(list) {
    if (!Q.on) return;
    if (!list.length) { Q.on = false; etatEcran(); return X.answer('Je n\'ai pas de question pour ce thème.').done; }
    Q.list = list; Q.i = 0; Q.res = []; Q.picks = []; Q.msg = '';
    var info = Q.src === 'banque' && list.length < (dernier.n || 5) ? ' J\'ai ' + list.length + ' questions sur ce thème.' : '';
    Q.phase = 'question'; Q.intro = 'C\'est parti.' + info + ' Répondez à la voix, par exemple « réponse B », ou en touchant la réponse. ';
    return question();
  }
  function texteQuestion(x) {
    return 'Question ' + (Q.i + 1) + ' sur ' + Q.list.length + '. ' + (estVF(x) ? 'Vrai ou faux : ' + x.q : x.q + ' ' + x.c.map(function (c, j) { return 'Réponse ' + L[j] + ' : ' + c + '.'; }).join(' '));
  }
  function question() {
    var x = Q.list[Q.i]; Q.phase = 'question'; Q.indice = false; Q.pause = false; relances = 0; clearTimeout(suiteT); stopChrono();
    var html = '<p style="opacity:.75;margin:0 0 .3em">Question ' + (Q.i + 1) + ' sur ' + Q.list.length + ' ' + dots() + '</p><p><b>' + esc(x.q) + '</b></p><div class="row" style="display:flex;flex-wrap:wrap;gap:6px">' +
      x.c.map(function (c, j) { return '<button class="btn sm" data-qz="' + j + '">' + (estVF(x) ? '' : L[j] + '. ') + esc(c) + '</button>'; }).join('') +
      '</div><div class="row" style="display:flex;gap:6px;margin-top:6px"><button class="btn sm" data-qc="indice">💡 Indice</button><button class="btn sm" data-qc="stop">Arrêter</button></div>';
    var intro = Q.intro || ''; Q.intro = '';
    etatEcran();
    var c = X.answer({ say: intro + texteQuestion(x), html: html, k: 'Quiz · ' + Q.label, ecran: false });
    lier(c);
    return c.done.then(function () {
      if (!Q.on || Q.phase !== 'question' || Q.list[Q.i] !== x) return;
      if (Q.chrono) { Q.fin = Date.now() + Q.chrono * 1000; etatEcran(); chronoT = setTimeout(function () { if (Q.on && Q.phase === 'question' && Q.list[Q.i] === x) choisir(-1); }, Q.chrono * 1000); }
      ecouter();
    });
  }
  function lier(c) {
    if (!c || !c.addEventListener) return;
    c.addEventListener('click', function (e) {
      var b = e.target.closest('[data-qz]'), k = e.target.closest('[data-qc]');
      if (b && Q.on && Q.phase === 'question') choisir(+b.dataset.qz);
      if (k) commande(k.dataset.qc);
    });
  }
  var BRAVO = ['Réponse exacte. Bravo.', 'Parfait, c\'est juste.', 'Exact, rien à redire.'], RATE = ['Ce n\'est pas la bonne réponse.', 'Pas tout à fait.', 'Erreur, mais c\'est ainsi que l\'on progresse.'];
  function choisir(j) {
    if (!Q.on || Q.phase !== 'question') return;
    var x = Q.list[Q.i], bon = j === x.b; stopChrono(); clearTimeout(suiteT);
    if (MJ.listening && MJ.stop) try { MJ.stop(); } catch (e) { }
    Q.res.push(bon); Q.picks.push(j); Q.phase = 'reponse';
    bon ? son([660, 880], 'triangle') : son([300, 210], 'square');
    var ligne = j === -1 ? 'Temps écoulé !' : j === -2 ? 'Pas de souci.' : (bon ? BRAVO : RATE)[Q.i % 3];
    var say = ligne + (bon ? '' : ' La bonne réponse était : ' + (estVF(x) ? '' : L[x.b] + ', ') + x.c[x.b] + '.') + (x.e ? ' ' + x.e : '');
    var dernierQ = Q.i === Q.list.length - 1;
    var html = '<p>' + (bon ? '✅ ' : '❌ ') + esc(ligne) + '</p>' + (bon ? '' : '<p>Bonne réponse : <b>' + esc(x.c[x.b]) + '</b></p>') + (x.e ? '<p class="note">' + esc(x.e) + '</p>' : '') +
      '<div class="row" style="display:flex;gap:6px"><button class="btn sm pri" data-qc="suite">' + (dernierQ ? 'Voir le bilan' : 'Question suivante') + '</button><button class="btn sm" data-qc="pause">Pause</button></div>';
    etatEcran();
    var c = X.answer({ say: say, html: html, k: 'Quiz · ' + Q.label, ecran: false }); lier(c);
    var x0 = x;
    return c.done.then(function () {
      // passage automatique à la suite (sauf « pause »)
      if (!Q.on || Q.phase !== 'reponse' || Q.list[Q.i] !== x0 || Q.pause || S.quizAuto === false) return;
      suiteT = setTimeout(function () { if (Q.on && Q.phase === 'reponse' && Q.list[Q.i] === x0 && !Q.pause) suite(); }, 2500);
    });
  }
  function suite() { clearTimeout(suiteT); if (!Q.on) return; if (Q.phase === 'question') return; if (Q.i >= Q.list.length - 1) return bilan(); Q.i++; return question(); }
  function bilan() {
    clearTimeout(suiteT); stopChrono();
    var n = Q.res.filter(Boolean).length, t = Q.list.length, ok = n / t >= SEUIL, pc = Math.round(n / t * 100);
    if (!Q.revision) { var h = lsGet('mj:quiz-hist', []); h.unshift({ d: new Date().toLocaleDateString('fr-FR'), l: Q.label, s: n, n: t }); lsSet('mj:quiz-hist', h.slice(0, 30)); }
    var m = n === t ? 'Sans-faute ! Bravo, vous maîtrisez le sujet.' : ok ? 'Objectif atteint ! Revoyez les quelques erreurs pour progresser encore.' : pc >= 50 ? 'Pas encore les 75 %, mais on y est presque. Revoyez vos erreurs et retentez.' : 'Il reste du travail : revoyez vos erreurs, puis retentez.';
    if (ok) son([523, 659, 784, 1047], 'triangle');
    var rates = Q.list.filter(function (_, i) { return !Q.res[i]; });
    Q.phase = 'bilan'; Q.bilan = { s: n, n: t, pc: pc, ok: ok, msg: m, rates: rates.length, detail: Q.list.map(function (x, i) { return { q: x.q, ok: !!Q.res[i], bonne: x.c[x.b] }; }) };
    etatEcran();
    var html = '<p style="font-size:1.6em;margin:.2em 0"><b>' + n + '/' + t + '</b> · ' + pc + ' % ' + (ok ? '✅ Réussi' : '❌ À revoir') + '</p><p>' + esc(m) + '</p>' +
      '<ol style="padding-left:1.2em">' + Q.list.map(function (x, i) { return '<li>' + (Q.res[i] ? '✅ ' : '❌ ') + esc(x.q) + (Q.res[i] ? '' : '<br><small>Bonne réponse : ' + esc(x.c[x.b]) + '</small>') + '</li>'; }).join('') + '</ol>' +
      '<div class="row" style="display:flex;gap:6px;flex-wrap:wrap">' + (rates.length ? '<button class="btn sm pri" data-qc="revoir">Revoir mes erreurs</button>' : '') + '<button class="btn sm" data-qc="encore">Un autre quiz</button><button class="btn sm" data-qc="stop">Terminer</button></div>';
    var c = X.answer({ say: n + ' sur ' + t + '. ' + m + (rates.length ? ' Dites « revoir mes erreurs », « un autre quiz », ou « terminé ».' : ' Dites « un autre quiz », ou « terminé ».'), html: html, k: 'Quiz · bilan', ecran: false });
    lier(c); return c.done;
  }
  function revoir() {
    var l = Q.list.filter(function (_, i) { return !Q.res[i]; }).map(prep); if (!l.length) return;
    Q.revision = true; Q.label = Q.label.replace(/^Révision · /, ''); Q.label = 'Révision · ' + Q.label;
    Q.intro = 'On reprend les questions ratées. '; Q.list = l; Q.i = 0; Q.res = []; Q.picks = []; return question();
  }
  function arreter(dit) {
    clearTimeout(suiteT); stopChrono(); var etait = Q.on; Q = { on: false }; etatEcran();
    if (MJ.listening && MJ.stop) try { MJ.stop(); } catch (e) { }
    if (dit !== false) return X.answer(etait ? 'Quiz terminé. À votre service.' : 'Il n\'y a pas de quiz en cours.').done;
  }
  function commande(c) {
    if (c === 'stop') return arreter();
    if (!Q.on) return;
    if (c === 'indice') { var x = Q.list && Q.list[Q.i]; if (Q.phase !== 'question' || !x) return; Q.indice = true; etatEcran(); return dire(x.i ? 'Un indice : ' + x.i : 'Je n\'ai pas d\'indice pour celle-ci.', '<p>💡 ' + esc(x.i || 'Pas d\'indice pour celle-ci.') + '</p>').then(ecouter); }
    if (c === 'suite') return Q.phase === 'reponse' ? suite() : Q.phase === 'bilan' ? arreter() : null;
    if (c === 'pause') { Q.pause = true; clearTimeout(suiteT); etatEcran(); return dire('Je fais une pause. Dites « question suivante » pour reprendre.', '<p>⏸ Pause. Dites « question suivante » pour reprendre.</p>'); }
    if (c === 'repete') { var y = Q.list[Q.i]; if (Q.phase === 'question') return dire(texteQuestion(y), '<p>' + esc(y.q) + '</p>').then(ecouter); if (Q.phase === 'reponse') return dire('La bonne réponse était : ' + y.c[y.b] + '. ' + (y.e || ''), '<p>' + esc(y.c[y.b]) + '</p>'); return; }
    if (c === 'revoir') return Q.phase === 'bilan' ? revoir() : null;
    if (c === 'encore') { var d = dernier; arreter(false); return demarrer(d); }
  }

  /* --- comprendre la réponse dite --- */
  var NUM = { 1: 0, un: 0, une: 0, premier: 0, premiere: 0, 2: 1, deux: 1, deuxieme: 1, second: 1, seconde: 1, 3: 2, trois: 2, troisieme: 2, 4: 3, quatre: 3, quatrieme: 3, dernier: -9, derniere: -9 };
  var LET = { a: 0, ah: 0, ha: 0, b: 1, be: 1, bee: 1, bay: 1, baie: 1, bai: 1, bey: 1, c: 2, ce: 2, ces: 2, se: 2, ses: 2, say: 2, d: 3, de: 3, des: 3, dee: 3, day: 3 };
  function reponseDite(t, x) {
    var n = x.c.length, m;
    if (estVF(x)) {
      if (/\b(vrai|c est vrai|exact|juste|oui)\b/.test(t) && !/\bfaux\b/.test(t)) return 0;
      if (/\b(faux|c est faux|non|pas vrai)\b/.test(t)) return 1;
    }
    if ((m = /\b(?:reponse|lettre|la|c est la|c est|je dis|je choisis|je prends|plutot|choix)\s+([a-z]{1,4}|[1-4])\b/.exec(t))) {
      var w = m[1]; if (w in LET && LET[w] < n) return LET[w]; if (w in NUM) return NUM[w] === -9 ? n - 1 : NUM[w] < n ? NUM[w] : null;
    }
    var mots = t.split(' ');
    if (mots.length <= 2) { var w2 = mots[mots.length - 1]; if (w2 in LET && LET[w2] < n) return LET[w2]; if (w2 in NUM && NUM[w2] !== -9 && NUM[w2] < n) return NUM[w2]; }
    // la réponse dite en toutes lettres : les mots du choix
    var best = -1, bs = 0, second = 0;
    x.c.forEach(function (c, j) {
      var cm = norm(c).split(' ').filter(function (w) { return w.length > 3; }); if (!cm.length) return;
      var s = cm.filter(function (w) { return t.indexOf(w) >= 0; }).length / cm.length;
      if (s > bs) { second = bs; bs = s; best = j; } else if (s > second) second = s;
    });
    if (bs >= 0.6 && bs - second >= 0.3) return best;
    return null;
  }

  /* --- lancer un quiz à la voix --- */
  var CHIFFRES = { trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, douze: 12, quinze: 15, vingt: 20 };
  function demande(t) {
    if (!/\b(quiz|quizz|qcm|questionnaire)\b|\binterroge (?:moi|nous|les|les stagiaires)\b|\bteste (?:mes|nos|les) connaissances\b/.test(t)) return null;
    if (/\b(calcul|tables?|capitales?|fiches?|mental|multiplication)\b/.test(t)) return null;   // quiz d'apprentissage de Majordome (mj-appris.js)
    if (/\b(arrete|stop|stoppe|termine|quitte|annule|fin)\b/.test(t)) return { stop: true };
    var o = { theme: 'tout', niveau: 'decouverte', n: 5, chrono: 0, src: '' };
    if (/\broulant/.test(t)) o.theme = 'roulant';
    else if (/\b(verif\w*|journalier\w*|controle journalier)\b/.test(t)) o.theme = 'verif';
    else if (/\b(reception|mise en service|remise en service)\b/.test(t)) o.theme = 'reception';
    else if (/\b(harnais|hauteur|antichute|longe|ancrage)\b/.test(t)) o.theme = 'harnais';
    else if (/\b(gestes?|postures?|manutention|port de charges?|dos)\b/.test(t)) o.theme = 'gestes';
    else if (/\b(montage|monteur|monter|echafaudages?|echaf)\b/.test(t)) o.theme = 'montage';
    if (/\b(expert|difficile|dur|avance|pointu)\b/.test(t)) o.niveau = 'expert'; else if (/\b(confirme|moyen|intermediaire)\b/.test(t)) o.niveau = 'confirme';
    var m = /\b(\d{1,2}|trois|quatre|cinq|six|sept|huit|neuf|dix|douze|quinze|vingt) questions?\b/.exec(t); if (m) o.n = +m[1] || CHIFFRES[m[1]] || 5;
    if (/\b(chrono|chronometre|minute|minutee|minuterie|temps limite)\b/.test(t)) { var s = /\b(\d{2}) secondes\b/.exec(t); o.chrono = s ? Math.max(10, Math.min(120, +s[1])) : 30; }
    if (/\b(hors ligne|fixes?|banque|sans internet|habituelles?)\b/.test(t)) o.src = 'banque'; else if (/\b(nouvelles?|inventees?|claude|ia)\b/.test(t)) o.src = 'ia';
    return o;
  }

  /* =========================== 2. Voix =========================== */
  var VX = MJ.VX, NOMS = { pierre: 'Pierre', gilles: 'Gilles', siwis: 'Siwis', jessica: 'Jessica' };
  function avoirVoix(id) {
    if (!VX) return Promise.reject(new Error('voix Piper absentes de cette version'));
    if (VX.hasVoice(id)) return Promise.resolve();
    var mo = Math.round(VX.size(id) / 1e6), pct = -1;
    X.toast('Téléchargement de la voix ' + NOMS[id] + ' (' + mo + ' Mo)…');
    return VX.download(id, function (f) { var p = Math.floor(f * 10) * 10; if (p !== pct && p > 0 && p < 100) { pct = p; X.toast('Voix ' + NOMS[id] + ' : ' + p + ' %'); } });
  }
  function prendre(id) {
    S.tts = 'piper'; S.piperVoice = id; X.saveS();
    if (VX && VX.warm) VX.warm(id).catch(function () { });
  }
  function choisirVoix(id) {
    return avoirVoix(id).then(function () { prendre(id); return X.answer('Entendu. Je parle désormais avec la voix ' + NOMS[id] + '.').done; },
      function (e) { return X.answer('Je n\'ai pas pu installer la voix ' + NOMS[id] + ' : ' + (e && e.message || e) + '.').done; });
  }
  // « fais-moi écouter les voix d'homme » : chacune se présente, puis on choisit
  function essai(ids) {
    var avant = { tts: S.tts, v: S.piperVoice };
    X.toast('Je prépare les voix…');
    return ids.reduce(function (p, id) { return p.then(function () { return avoirVoix(id); }); }, Promise.resolve()).then(function () {
      return ids.reduce(function (p, id) {
        return p.then(function () { S.tts = 'piper'; S.piperVoice = id; return X.answer({ say: 'Bonjour, je suis ' + NOMS[id] + '. Je peux être la voix de votre majordome.', k: 'Voix ' + NOMS[id] }).done; });
      }, Promise.resolve());
    }).then(function () {
      S.tts = avant.tts; S.piperVoice = avant.v;
      return X.ask('Quelle voix gardez-vous ? ' + ids.map(function (id, i) { return (i + 1) + ' : ' + NOMS[id]; }).join(', ') + '.', 'choice', { choices: ids.map(function (id) { return NOMS[id]; }).concat(['Garder la voix actuelle']), k: 'Voix' });
    }).then(function (c) {
      if (c && c <= ids.length) { prendre(ids[c - 1]); return X.answer('Parfait. Je garde la voix ' + NOMS[ids[c - 1]] + '.').done; }
      return X.answer('Je garde ma voix actuelle.').done;
    }, function (e) { S.tts = avant.tts; S.piperVoice = avant.v; return X.answer('Je n\'ai pas pu préparer les voix : ' + (e && e.message || e) + '.').done; });
  }
  function voixDemande(t) {
    if (!/\bvoix\b/.test(t)) return null;
    if (/\b(windows|systeme|d origine|de base|par defaut)\b/.test(t) && /\b(reprends|remets|prends|mets|utilise|passe|retour)\b/.test(t)) return function () { S.tts = 'system'; X.saveS(); return X.answer('Je reprends la voix de Windows.').done; };
    var m = /\b(pierre|gilles|siwis|jessica)\b/.exec(t);
    if (m && /\b(prends|mets|utilise|passe|choisis|garde|parle avec|adopte|essaie|ecoute|change)\b/.test(t)) return /\b(essaie|ecoute|fais moi ecouter)\b/.test(t) ? function () { return essai([m[1]]); } : function () { return choisirVoix(m[1]); };
    if (/\b(homme|masculine?|d un homme)\b/.test(t)) return function () { return essai(['pierre', 'gilles']); };
    if (/\b(femme|feminine|d une femme)\b/.test(t)) return function () { return essai(['siwis', 'jessica']); };
    if (/\b(ecouter|essayer|entendre) (?:les|des|tes|vos) (?:autres )?voix\b/.test(t)) return function () { return essai(['pierre', 'gilles', 'siwis', 'jessica']); };
    return null;
  }

  /* =========================== Branchement =========================== */
  var prevPre = MJ.preHandle;
  MJ.preHandle = function (text, via) {
    var t = norm(text).replace(/^(?:ok |dis |hey |alors |euh )*/, '');
    var nom = norm(S.name || 'majordome'); if (nom) t = t.replace(new RegExp('^(?:' + nom + '|majordome|jarvis)\\s+'), '');
    // pendant un quiz : commandes et réponses d'abord
    if (Q.on && Q.list) {
      var c = /\b(arrete|stop|stoppe|termine|quitte|annule|fin)\b.*\b(quiz|quizz|questionnaire)\b|^(stop|arrete|termine|c est fini|fin du quiz|on arrete)$/.test(t) ? 'stop'
        : /\b(indice|aide moi|un petit indice)\b/.test(t) ? 'indice'
        : /^(attends|attendez|pause|fais une pause|une seconde|un instant)$/.test(t) ? 'pause'
        : /\b(repete|repeter|redis|relis|pardon|j ai pas compris|j ai pas entendu|je n ai pas entendu)\b/.test(t) && Q.phase !== 'bilan' ? 'repete'
        : /\b(suivante|suivant|continue|on continue|la suite|passe a la suite|on y va)\b/.test(t) && Q.phase !== 'question' ? 'suite'
        : /\b(revoir|refaire|reprendre|reviser)\b.*\b(erreurs?|fautes?|ratees?)\b/.test(t) ? 'revoir'
        : /\b(un autre quiz|nouveau quiz|on recommence|encore un|on en refait un|rejouer)\b/.test(t) ? 'encore'
        : Q.phase === 'bilan' && /^(termine|terminer|c est bon|merci|fini)$/.test(t) ? 'stop' : '';
      if (c) { commande(c); return true; }
      if (Q.phase === 'question') {
        var x = Q.list[Q.i];
        if (/\b(je ne sais pas|je sais pas|j en sais rien|aucune idee|joker|je passe|passe|suivante|question suivante)\b/.test(t)) { choisir(-2); return true; }
        var j = reponseDite(t, x);
        if (j != null) { choisir(j); return true; }
        if (t.split(' ').length <= 5) { dire(estVF(x) ? 'Je n\'ai pas compris : dites vrai ou faux.' : 'Je n\'ai pas compris : dites réponse A, B' + (x.c.length > 2 ? ', C' : '') + (x.c.length > 3 ? ' ou D' : '') + '.', '<p>Dites « réponse A », « B »… ou touchez la réponse.</p>').then(ecouter); return true; }
      }
    }
    var d = demande(t);
    if (d) { if (d.stop) arreter(); else { if (Q.on) arreter(false); demarrer(d); } return true; }
    var v = voixDemande(t);
    if (v) { v(); return true; }
    return prevPre ? prevPre(text, via) : false;
  };
  // clics sur l'écran Jarvis
  if (bc) bc.addEventListener('message', function (e) {
    var m = e.data || {};
    if (m.t === 'quizRep') { if (Q.on && Q.phase === 'question') choisir(+m.j); return; }
    if (m.t === 'quizCmd') { commande(String(m.c || '')); return; }
    if (m.t === 'ecranPret') etatEcran();
  });
  MJ.quiz = { demarrer: demarrer, arreter: arreter, etat: function () { return Q; }, reponseDite: reponseDite, demande: demande, voixDemande: voixDemande, banque: banque };

  // réglages : section « Quiz sécurité »
  var prevExtra = MJ.settingsExtra, prevBind = MJ.settingsBind;
  MJ.settingsExtra = function () {
    var h = prevExtra ? prevExtra() : '';
    var hist = lsGet('mj:quiz-hist', []).slice(0, 5);
    return h + '<div class="sect" id="f-quiz">Quiz sécurité (PC)</div>' +
      '<div class="set"><div class="t">Écouter la réponse<small>Après chaque question, j\'écoute la réponse des stagiaires (« réponse B », « vrai »)</small></div><label class="sw"><input type="checkbox" id="qzEc"' + (S.quizEcoute !== false ? ' checked' : '') + '><span></span></label></div>' +
      '<div class="set"><div class="t">Enchaîner tout seul<small>Après l\'explication, la question suivante arrive seule (dites « pause » pour discuter)</small></div><label class="sw"><input type="checkbox" id="qzAuto"' + (S.quizAuto !== false ? ' checked' : '') + '><span></span></label></div>' +
      '<div class="set"><div class="t">Sons<small>Petit son pour une bonne ou une mauvaise réponse</small></div><label class="sw"><input type="checkbox" id="qzSon"' + (S.quizSons !== false ? ' checked' : '') + '><span></span></label></div>' +
      '<p class="note">Questions : ' + (S.iaKey ? 'inventées par Claude à chaque quiz (clé API, quelques centimes), questions fixes sans internet' : 'questions fixes ; avec la clé API, Claude en invente de nouvelles à chaque quiz') + '. Dites « lance un quiz sur le harnais », « quiz roulant niveau expert, 10 questions ».</p>' +
      (hist.length ? '<p class="note">Derniers résultats : ' + hist.map(function (x) { return esc(x.d + ' · ' + x.l + ' · ' + x.s + '/' + x.n); }).join(' ; ') + '</p>' : '');
  };
  MJ.settingsBind = function (b) {
    if (prevBind) prevBind(b);
    var g = function (id) { return document.getElementById(id); };
    if (g('qzEc')) g('qzEc').onchange = function () { S.quizEcoute = this.checked; X.saveS(); };
    if (g('qzAuto')) g('qzAuto').onchange = function () { S.quizAuto = this.checked; X.saveS(); };
    if (g('qzSon')) g('qzSon').onchange = function () { S.quizSons = this.checked; X.saveS(); };
  };
  if (Array.isArray(X.HELP)) {
    X.HELP.push(['Quiz sécurité (PC)', ['lance un quiz sur le harnais', 'quiz échafaudage roulant niveau expert, 10 questions', 'quiz avec chrono', 'réponse B', 'un indice', 'question suivante', 'revoir mes erreurs', 'arrête le quiz']]);
    X.HELP.push(['Voix (PC)', ['fais-moi écouter les voix d\'homme', 'prends la voix Pierre', 'prends la voix Gilles', 'reprends la voix de Windows']]);
  }
})();
