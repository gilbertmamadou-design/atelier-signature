/* COPIE GÉNÉRÉE par pc/build-pc.py depuis pc/shared/fond-jarvis/fj-pc.js : ne pas modifier ici. */
/* =====================================================================
   Écran Jarvis de Majordome › PC (programme Suite MAG seulement : chargé si window.MAGEXE, écran de Majordome ?mj=1).
   Le téléphone, la tablette, Lively et le navigateur ne chargent pas ce fichier.
   - Sphère plus vivante : elle suit le niveau du micro pendant l'écoute et celui de la voix pendant la réponse
     (messages « niveau » / « voix » de mj-pc.js), halo coloré selon l'état (écoute, réflexion, réponse),
     onde qui part à chaque attaque de voix.
   - Minuteurs, réveils et rappels de Majordome : affichés sous la barre avec leur compte à rebours ; ✕ les arrête.
   - Démarrage animé : séquence « initialisation » (vérifie vraiment micro, voix, écoute, réseau, maison, agenda),
     environ 3 secondes, un clic ou une touche la passe. Réglage : Majordome › Réglages › Whisper (PC) › Démarrage animé.
   - Agenda : Google Agenda du programme (Majordome › Réglages › Google) affiché dans le panneau Agenda.
   ===================================================================== */
(function (root) {
  'use strict';
  var FJ = root.FJ, doc = root.document;
  if (!FJ || FJ.mode !== 'mj' || !root.MAGEXE || root.MAG_VEILLE || !root.BroadcastChannel) return;
  var $ = function (id) { return doc.getElementById(id); }, esc = FJ.esc;
  var bc = new BroadcastChannel('mag-visage');
  function post(m) { try { bc.postMessage(m); } catch (e) { } }

  var st = doc.createElement('style');
  st.textContent =
    '#mjTimers{display:flex;flex-wrap:wrap;justify-content:center;gap:.5em;margin-top:.4em}#mjTimers:empty{display:none}' +
    'html.plein #mjTimers:empty{display:none!important}' +
    '#mjTimers .tm small{opacity:.75;margin-left:.3em}' +
    'a[target="_blank"]{color:rgb(var(--c,70 217 194));text-underline-offset:2px}' +
    '#mjTimers .tm.bientot b{color:rgb(var(--warn,255 190 90))}' +
    '#pcHalo{position:absolute;left:50%;top:50%;width:62%;height:62%;transform:translate(-50%,-50%) scale(var(--s,1));border-radius:50%;pointer-events:none;' +
      'background:radial-gradient(circle,rgb(var(--hc,70 217 194)/var(--a,.0)) 0%,rgb(var(--hc,70 217 194)/calc(var(--a,.0)*.45)) 38%,transparent 70%);transition:background .5s;mix-blend-mode:screen;z-index:0}' +
    '#pcOndes{position:absolute;inset:0;pointer-events:none;z-index:0}' +
    '#pcOndes i{position:absolute;left:50%;top:50%;width:40%;height:40%;border-radius:50%;border:2px solid rgb(var(--hc,70 217 194)/.7);transform:translate(-50%,-50%) scale(.6);opacity:.9;animation:pcOnde 1.1s ease-out forwards}' +
    '@keyframes pcOnde{to{transform:translate(-50%,-50%) scale(1.9);opacity:0}}' +
    'html[data-etat="think"] #pcHalo{animation:pcPense 1.6s ease-in-out infinite}' +
    '@keyframes pcPense{50%{transform:translate(-50%,-50%) scale(1.08)}}' +
    '#pcBoot{position:fixed;inset:0;z-index:80;background:#02060b;color:#8fe9da;display:flex;align-items:center;justify-content:center;flex-direction:column;font:500 14px/1.5 "Rajdhani","Segoe UI",system-ui,sans-serif;letter-spacing:.12em;cursor:pointer;transition:opacity .6s}' +
    '#pcBoot.fin{opacity:0;pointer-events:none}' +
    '#pcBoot .an{position:relative;width:min(46vmin,420px);height:min(46vmin,420px);margin-bottom:2.2em}' +
    '#pcBoot .an i{position:absolute;inset:0;border-radius:50%;border:2px solid rgb(70 217 194/.55);border-left-color:transparent;border-right-color:transparent;animation:pcTourne 2.4s linear infinite}' +
    '#pcBoot .an i:nth-child(2){inset:12%;border-color:rgb(70 217 194/.35);border-top-color:transparent;animation-duration:1.7s;animation-direction:reverse}' +
    '#pcBoot .an i:nth-child(3){inset:26%;border-width:1px;border-style:dashed;border-color:rgb(143 233 218/.5);animation-duration:5s}' +
    '#pcBoot .an b{position:absolute;inset:39%;border-radius:50%;background:radial-gradient(circle,#e9fffb 0%,#46d9c2 45%,rgb(70 217 194/0) 72%);animation:pcCoeur 1.2s ease-in-out infinite}' +
    '#pcBoot .an .pct{position:absolute;left:0;right:0;top:100%;margin-top:.6em;text-align:center;font-size:12px;opacity:.7}' +
    '@keyframes pcTourne{to{transform:rotate(360deg)}}@keyframes pcCoeur{50%{transform:scale(1.15);filter:brightness(1.4)}}' +
    '#pcBoot ul{list-style:none;margin:0;padding:0;min-width:min(80vw,440px);font-size:13px}' +
    '#pcBoot li{display:flex;gap:1em;opacity:0;transform:translateY(4px);transition:opacity .25s,transform .25s;border-bottom:1px solid rgb(70 217 194/.12);padding:.25em 0}' +
    '#pcBoot li.on{opacity:1;transform:none}#pcBoot li span{flex:1}#pcBoot li b{font-weight:600;color:#e9fffb}#pcBoot li b.ko{color:#ffbe5a}' +
    '#pcBoot h1{margin:1.4em 0 0;font-size:clamp(20px,3.4vw,34px);font-weight:600;letter-spacing:.3em;color:#e9fffb;opacity:0;transition:opacity .4s}#pcBoot h1.on{opacity:1}' +
    '#pcBoot small{position:fixed;bottom:18px;opacity:.45;font-size:11px}' +
    '@media (prefers-reduced-motion:reduce){#pcBoot .an i,#pcBoot .an b,#pcOndes i{animation:none}}';
  doc.head.appendChild(st);

  /* ---------------- Démarrage animé ---------------- */
  var bootOn = true;
  try { bootOn = localStorage.getItem('mj:demarrage') !== 'off'; } catch (e) { }
  var nomAI = FJ.aiName ? FJ.aiName() : 'Majordome', whisperOk = false;
  function verifs() {
    var l = [], X = root.MAGEXE;
    l.push(['Noyau ' + nomAI, Promise.resolve('actif')]);
    l.push(['Microphone', navigator.mediaDevices && navigator.mediaDevices.enumerateDevices ? navigator.mediaDevices.enumerateDevices().then(function (d) { return d.some(function (x) { return x.kind === 'audioinput'; }) ? 'détecté' : '!absent'; }, function () { return '!inconnu'; }) : Promise.resolve('!inconnu')]);
    l.push(['Écoute', X.whisper ? X.whisper.etat().then(function (w) { whisperOk = w && w.state === 'ready'; return whisperOk ? 'Whisper (hors ligne)' : 'Vosk (hors ligne)'; }, function () { return 'Vosk'; }) : Promise.resolve('Vosk')]);
    l.push(['Réseau', Promise.resolve(navigator.onLine !== false ? 'en ligne' : '!hors ligne')]);
    l.push(['Maison', Promise.resolve((function () {
      try { var h = JSON.parse(X.maison && X.maison.hueInfo() || '{}'), s = JSON.parse(X.maison && X.maison.somfyInfo() || '{}'), p = [];
        if (h.paired) p.push('Hue'); if (s.set) p.push('TaHoma'); return p.length ? p.join(' + ') : '!non reliée'; } catch (e) { return '!non reliée'; }
    })())]);
    l.push(['Agenda', X.google ? X.google.etat().then(function (g) { return g && g.ical ? 'Google Agenda' : '!non relié'; }, function () { return '!—'; }) : Promise.resolve('!—')]);
    l.push(['Système', X.systeme ? X.systeme().then(function (s) { return s && s.cpu ? (s.cpu.load != null ? 'processeur ' + Math.round(s.cpu.load) + ' %' : 'prêt') : 'prêt'; }, function () { return 'prêt'; }) : Promise.resolve('prêt')]);
    return l;
  }
  function demarrage() {
    if (!bootOn) return;
    var b = doc.createElement('div'); b.id = 'pcBoot'; b.setAttribute('role', 'status');
    b.innerHTML = '<div class="an"><i></i><i></i><i></i><b></b><div class="pct">0 %</div></div><ul></ul><h1></h1><small>Clic ou touche : passer</small>';
    doc.body.appendChild(b);
    var ul = b.querySelector('ul'), pct = b.querySelector('.pct'), h1 = b.querySelector('h1'), fini = false;
    function fermer() { if (fini) return; fini = true; b.classList.add('fin'); setTimeout(function () { b.remove(); }, 700); doc.removeEventListener('keydown', fermer, true); }
    b.addEventListener('click', fermer); doc.addEventListener('keydown', fermer, true);
    var l = verifs(), t0 = Date.now();
    l.forEach(function (v, i) {
      var li = doc.createElement('li'); li.innerHTML = '<span>' + esc(v[0].toUpperCase()) + '</span><b>…</b>'; ul.appendChild(li);
      setTimeout(function () {
        li.classList.add('on'); pct.textContent = Math.round((i + 1) / l.length * 100) + ' %';
        v[1].then(function (r) { r = String(r || ''); var ko = r.charAt(0) === '!'; var x = li.querySelector('b'); x.textContent = (ko ? r.slice(1) : r).toUpperCase(); if (ko) x.className = 'ko'; });
      }, 250 + i * 260);
    });
    setTimeout(function () { h1.textContent = (nomAI + ' en ligne').toUpperCase(); h1.classList.add('on'); }, 250 + l.length * 260 + 250);
    setTimeout(fermer, 250 + l.length * 260 + 1500);
    setTimeout(fermer, 9000);   // sécurité
    void t0;
  }
  try { if (!sessionStorage.getItem('mj:demarre')) { sessionStorage.setItem('mj:demarre', '1'); demarrage(); } } catch (e) { demarrage(); }

  /* ---------------- Sphère plus vivante ---------------- */
  var box = $('orbBox'), halo = null, ondes = null, etat = 'idle', env = 0, dernierPic = 0;
  var COUL = { idle: '70 217 194', listen: '96 255 160', think: '150 128 255', speak: '125 200 255' };
  if (box) {
    halo = doc.createElement('div'); halo.id = 'pcHalo'; box.insertBefore(halo, box.firstChild);
    ondes = doc.createElement('div'); ondes.id = 'pcOndes'; box.insertBefore(ondes, box.firstChild);
  }
  function couleur() { var c = COUL[etat] || COUL.idle; if (halo) halo.style.setProperty('--hc', c); if (ondes) ondes.style.setProperty('--hc', c); }
  function niveau(v) {
    // suiveur d'enveloppe : monte vite, redescend doucement
    env = v > env ? env + (v - env) * 0.6 : env + (v - env) * 0.12;
    if (halo) { halo.style.setProperty('--a', (0.10 + env * 0.55).toFixed(3)); halo.style.setProperty('--s', (1 + env * 0.18).toFixed(3)); }
    if (v > 0.45 && v > env * 1.4 && Date.now() - dernierPic > 260 && ondes) {
      dernierPic = Date.now();
      var i = doc.createElement('i'); ondes.appendChild(i); setTimeout(function () { i.remove(); }, 1200);
    }
  }
  var repos = setInterval(function () { if (etat === 'idle' || etat === 'think') niveau(etat === 'think' ? 0.25 : 0); }, 120);
  void repos;
  function setEtat(s) {
    etat = s || 'idle'; doc.documentElement.setAttribute('data-etat', etat); couleur();
    if (etat === 'idle' && halo) { halo.style.setProperty('--a', '.06'); }
  }
  setEtat('idle');

  /* ---------------- Minuteurs de Majordome ---------------- */
  var tm = doc.createElement('div'); tm.id = 'mjTimers'; tm.setAttribute('aria-live', 'polite');
  var tmAnc = $('timers'); if (tmAnc && tmAnc.parentNode) tmAnc.parentNode.insertBefore(tm, tmAnc.nextSibling);
  var M = { list: [], ringing: [], sw: null, decal: 0 };
  function horloge(ms) { ms = Math.max(0, ms); var s = Math.round(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (x < 10 ? '0' : '') + x; }
  function hm(t) { var d = new Date(t); return d.getHours() + ' h ' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes(); }
  function rendre() {
    var now = Date.now() + M.decal, h = '';
    M.list.slice().sort(function (a, b) { return a.at - b.at; }).forEach(function (o) {
      var ring = M.ringing.indexOf(o.id) >= 0, left = o.at - now, ico = o.kind === 'timer' ? 'horloge' : 'agenda';
      var lab = ring ? 'Terminé' : o.kind === 'timer' ? horloge(left) : hm(o.at);
      var nom = o.kind === 'timer' ? (o.label || 'Minuteur') : o.kind === 'alarm' ? 'Réveil' : (o.text || 'Rappel');
      h += '<span class="tm' + (ring ? ' ring' : '') + (!ring && o.kind === 'timer' && left < 60000 ? ' bientot' : '') + '" data-id="' + esc(o.id) + '">' + (root.FJI ? root.FJI.svg(ico) : '') +
        '<b>' + esc(lab) + '</b><small>' + esc(nom) + '</small><button type="button" aria-label="Arrêter">✕</button></span>';
    });
    var sw = M.sw; if (sw && (sw.run || sw.acc)) h += '<span class="tm"><b>' + horloge(sw.acc + (sw.run ? now - sw.start : 0)) + '</b><small>Chrono' + (sw.run ? '' : ' (arrêté)') + '</small></span>';
    if (tm.innerHTML !== h) { var avait = !!tm.innerHTML; tm.innerHTML = h; if (avait !== !!h && FJ.relayout) FJ.relayout(); }
  }
  tm.addEventListener('click', function (e) { var b = e.target.closest('button'), s = e.target.closest('[data-id]'); if (b && s) post({ t: 'minuteurStop', id: s.dataset.id }); });
  setInterval(function () { if (M.list.length || (M.sw && M.sw.run)) rendre(); }, 500);

  /* ---------------- Agenda : Google Agenda du programme ---------------- */
  function agenda() {
    var G = root.MAGEXE.google; if (!G || !root.MAGPC || !root.MAGPC.loadScript || !FJ.ag) return;
    G.etat().then(function (e) {
      if (!e || !e.ical) return;
      root.MAGPC.loadScript('../shared/apps/agenda.js').then(function () {
        if (!root.MAGAgenda) return;
        FJ.ag.suite = root.MAGAgenda;
        // l'agenda Google remplace un ancien fichier .ics importé à la main (sinon les rendez-vous seraient en double)
        FJ.ag.events = null;
        var rendu = FJ.agendaRender;
        var etiquette = function () { var s = $('agSrc'), g = root.MAGAgendaGoogle && root.MAGAgendaGoogle.etat(); if (s && g && g.on) s.textContent = 'Google Agenda' + (g.old ? ' (hors ligne)' : ''); };
        FJ.agendaRender = function () { rendu(); etiquette(); };
        var lire = root.MAGAgendaGoogle ? root.MAGAgendaGoogle.lire(true) : Promise.resolve();
        Promise.resolve(lire).then(function () { FJ.agendaRender(); });
        setInterval(function () { FJ.agendaRender(); }, 60000);
      }).catch(function () { });
    }, function () { });
  }
  setTimeout(agenda, 600);


  /* ---------------- Quiz sécurité (mj-quiz.js) : en grand, lisible au vidéoprojecteur ---------------- */
  var qst = doc.createElement('style');
  qst.textContent =
    '#pcQuiz{position:fixed;inset:0;z-index:70;display:flex;align-items:center;justify-content:center;background:rgb(2 8 12/.80);backdrop-filter:blur(3px);font-family:"Rajdhani","Segoe UI",system-ui,sans-serif;color:#e6fbff}' +
    '#pcQuiz[hidden]{display:none}' +
    '#pcQuiz .qp{width:min(1150px,90vw);max-height:92vh;overflow:auto;border:1px solid rgb(var(--c,70 217 194)/.45);border-radius:14px;background:rgb(4 16 22/.92);box-shadow:0 0 40px rgb(var(--c,70 217 194)/.18);padding:clamp(18px,2.6vw,36px)}' +
    '#pcQuiz .qh{display:flex;justify-content:space-between;align-items:center;gap:1em;flex-wrap:wrap;font-size:clamp(14px,1.3vw,19px);letter-spacing:.14em;text-transform:uppercase;color:rgb(var(--c,70 217 194))}' +
    '#pcQuiz .dots{display:flex;gap:.45em}#pcQuiz .dots i{width:.8em;height:.8em;transform:rotate(45deg);background:rgb(255 255 255/.15)}#pcQuiz .dots i.ok{background:#4ade80}#pcQuiz .dots i.ko{background:#ff6b7d}#pcQuiz .dots i.now{background:rgb(var(--c,70 217 194))}' +
    '#pcQuiz .qq{font:600 clamp(26px,3.3vw,48px)/1.2 "Rajdhani","Segoe UI",sans-serif;margin:.6em 0 .7em;text-wrap:balance}' +
    '#pcQuiz .qt{font-size:clamp(14px,1.2vw,18px);opacity:.7;margin:.8em 0 0}' +
    '#pcQuiz .ch{display:grid;grid-template-columns:1fr 1fr;gap:.6em}' +
    '#pcQuiz .ch button{display:flex;gap:.6em;align-items:center;text-align:left;min-height:2.8em;padding:.5em .8em;font:500 clamp(19px,2.1vw,30px)/1.25 "Inter","Segoe UI",sans-serif;color:#e6fbff;background:rgb(255 255 255/.04);border:1px solid rgb(var(--c,70 217 194)/.35);border-radius:10px;cursor:pointer}' +
    '#pcQuiz .ch button b{flex:none;display:inline-flex;align-items:center;justify-content:center;width:1.7em;height:1.7em;border-radius:50%;border:1px solid currentColor;font-size:.85em;color:rgb(var(--c,70 217 194))}' +
    '#pcQuiz .ch button:hover{background:rgb(var(--c,70 217 194)/.12)}#pcQuiz .ch button:disabled{cursor:default}' +
    '#pcQuiz .ch button.ok{background:rgb(74 222 128/.16);border-color:#4ade80;color:#4ade80;font-weight:700}#pcQuiz .ch button.ok b{color:#4ade80}' +
    '#pcQuiz .ch button.ko{background:rgb(255 107 125/.14);border-color:#ff6b7d;color:#ff6b7d}#pcQuiz .ch button.ko b{color:#ff6b7d}' +
    '#pcQuiz .ch button.off{opacity:.45}' +
    '#pcQuiz .ch.vf button{justify-content:center;font-weight:700;font-size:clamp(24px,2.8vw,40px)}' +
    '#pcQuiz .ex{margin:.9em 0 0;padding:.7em 1em;border-radius:10px;background:rgb(255 255 255/.05);font:400 clamp(17px,1.7vw,25px)/1.4 "Inter","Segoe UI",sans-serif}' +
    '#pcQuiz .ex.ok{border-left:4px solid #4ade80}#pcQuiz .ex.ko{border-left:4px solid #ff6b7d}#pcQuiz .ex.in{border-left:4px solid #ffd23f}' +
    '#pcQuiz .bt{display:flex;flex-wrap:wrap;gap:.6em;margin-top:1.1em}' +
    '#pcQuiz .bt button{font:600 clamp(15px,1.3vw,19px) "Inter","Segoe UI",sans-serif;padding:.55em 1.1em;border-radius:8px;border:1px solid rgb(var(--c,70 217 194)/.5);background:transparent;color:rgb(var(--c,70 217 194));cursor:pointer}' +
    '#pcQuiz .bt button.pri{background:rgb(var(--c,70 217 194));color:#04141a}' +
    '#pcQuiz .tb{position:relative;height:.55em;border-radius:1em;background:rgb(255 255 255/.08);overflow:hidden;margin-top:.8em}#pcQuiz .tb i{position:absolute;inset:0 auto 0 0;background:rgb(var(--c,70 217 194))}#pcQuiz .tb i.vite{background:#ff6b7d}' +
    '#pcQuiz .sc{font:700 clamp(56px,8vw,110px)/1 "Rajdhani",sans-serif;color:rgb(var(--c,70 217 194))}' +
    '#pcQuiz .bd{display:inline-block;padding:.3em .8em;border-radius:8px;font-weight:700;font-size:clamp(18px,1.8vw,26px)}#pcQuiz .bd.ok{background:rgb(74 222 128/.16);color:#4ade80}#pcQuiz .bd.ko{background:rgb(255 107 125/.14);color:#ff6b7d}' +
    '#pcQuiz ol{margin:.8em 0 0;padding-left:1.3em;font:400 clamp(15px,1.4vw,20px)/1.4 "Inter","Segoe UI",sans-serif}#pcQuiz ol li{margin:.35em 0}#pcQuiz ol small{opacity:.75}' +
    '#pcQuiz .wt{display:flex;gap:.6em;margin:1.2em 0}#pcQuiz .wt i{width:.9em;height:.9em;transform:rotate(45deg);background:rgb(var(--c,70 217 194));animation:pcQz 1s infinite alternate}#pcQuiz .wt i:nth-child(2){animation-delay:.2s}#pcQuiz .wt i:nth-child(3){animation-delay:.4s}' +
    '@keyframes pcQz{to{opacity:.2}}' +
    '@media (max-width:760px){#pcQuiz .ch{grid-template-columns:1fr}}';
  doc.head.appendChild(qst);
  var QZ = doc.createElement('div'); QZ.id = 'pcQuiz'; QZ.hidden = true; QZ.setAttribute('role', 'dialog'); QZ.setAttribute('aria-label', 'Quiz sécurité');
  doc.body.appendChild(QZ);
  var qzD = null, qzT = 0, qzSig = '';
  function qzDots(d) { var h = ''; for (var j = 0; j < d.n; j++) h += '<i class="' + (j < d.res.length ? (d.res[j] ? 'ok' : 'ko') : j === d.i ? 'now' : '') + '"></i>'; return '<span class="dots">' + h + '</span>'; }
  function qzRendre() {
    var d = qzD; clearInterval(qzT);
    if (!d) { QZ.hidden = true; QZ.innerHTML = ''; qzSig = ''; return; }
    var sig = JSON.stringify(d); if (sig === qzSig) return; qzSig = sig;
    QZ.hidden = false; var h = '<div class="qp">';
    if (d.phase === 'prepare') h += '<div class="qh"><span>Quiz · ' + esc(d.label) + '</span></div><p class="qq">' + esc(d.msg || 'Je prépare les questions…') + '</p><div class="wt"><i></i><i></i><i></i></div>';
    else if (d.phase === 'bilan' && d.bilan) {
      var b = d.bilan;
      h += '<div class="qh"><span>' + (d.revision ? 'Bilan de la révision' : 'Bilan') + ' · ' + esc(d.label) + '</span>' + qzDots(d) + '</div>' +
        '<div style="display:flex;align-items:center;gap:1em;flex-wrap:wrap;margin-top:.4em"><span class="sc">' + b.s + '/' + b.n + '</span><span><span class="bd ' + (b.ok ? 'ok' : 'ko') + '">' + (b.ok ? '✓ Réussi' : '✗ À revoir') + '</span><br><span class="qt">' + b.pc + ' % de bonnes réponses · seuil de réussite 75 %</span></span></div>' +
        '<p class="ex">' + esc(b.msg) + '</p><ol>' + (b.detail || []).map(function (x) { return '<li>' + (x.ok ? '✅ ' : '❌ ') + esc(x.q) + (x.ok ? '' : '<br><small>Bonne réponse : ' + esc(x.bonne) + '</small>') + '</li>'; }).join('') + '</ol>' +
        '<div class="bt">' + (b.rates ? '<button class="pri" data-c="revoir">Revoir mes erreurs</button>' : '') + '<button data-c="encore">Un autre quiz</button><button data-c="stop">Terminer</button></div>';
    } else if (d.x) {
      var x = d.x, vf = x.t === 'vf', rep = d.phase === 'reponse';
      h += '<div class="qh"><span>' + (d.revision ? '' : 'Quiz · ') + esc(d.label) + ' · question ' + (d.i + 1) + ' sur ' + d.n + '</span>' + qzDots(d) + '</div>' +
        (d.fin && !rep ? '<div class="tb"><i id="qzTb"></i></div>' : '') +
        '<p class="qt">' + (vf ? 'Vrai ou faux' : 'Une seule bonne réponse') + '</p><p class="qq">' + esc(x.q) + '</p>' +
        '<div class="ch' + (vf ? ' vf' : '') + '">' + x.c.map(function (c, j) {
          var cl = rep ? (j === x.b ? 'ok' : j === d.pick ? 'ko' : 'off') : '';
          return '<button type="button" data-j="' + j + '" class="' + cl + '"' + (rep ? ' disabled' : '') + '>' + (vf ? '' : '<b>' + 'ABCD'.charAt(j) + '</b>') + '<span>' + esc(c) + '</span></button>';
        }).join('') + '</div>' +
        (d.indice && !rep ? '<p class="ex in">💡 ' + esc(d.indice) + '</p>' : '') +
        (rep ? '<p class="ex ' + (d.pick === x.b ? 'ok' : 'ko') + '">' + (d.pick === x.b ? '✓ ' : d.pick === -1 ? '⏱ Temps écoulé. ' : d.pick === -2 ? '' : '✗ ') + esc(x.e || '') + '</p>' : '') +
        '<div class="bt">' + (rep ? '<button class="pri" data-c="suite">' + (d.i >= d.n - 1 ? 'Voir le bilan' : 'Question suivante') + '</button>' + (d.pause ? '' : '<button data-c="pause">Pause</button>') : '<button data-c="indice">💡 Indice</button>') + '<button data-c="stop">✕ Arrêter le quiz</button></div>';
    }
    QZ.innerHTML = h + '</div>';
    if (d.fin && d.phase === 'question') {
      var tot = Math.max(1000, d.fin - Date.now());
      qzT = setInterval(function () { var i = $('qzTb'); if (!i) return clearInterval(qzT); var left = Math.max(0, d.fin - Date.now()); i.style.width = (left / tot * 100) + '%'; if (left < 5000) i.className = 'vite'; if (!left) clearInterval(qzT); }, 100);
    }
    // halo de la sphère : vert ou rouge le temps de la réponse
    if (d.phase === 'reponse' && halo && d.x) { var bon = d.pick === d.x.b; halo.style.setProperty('--hc', bon ? '74 222 128' : '255 107 125'); halo.style.setProperty('--a', '.45'); setTimeout(couleur, 2500); }
  }
  QZ.addEventListener('click', function (e) {
    var b = e.target.closest('[data-j]'), c = e.target.closest('[data-c]');
    if (b && !b.disabled) post({ t: 'quizRep', j: +b.dataset.j });
    if (c) post({ t: 'quizCmd', c: c.dataset.c });
  });

  /* ---------------- Messages de Majordome ---------------- */
  bc.addEventListener('message', function (e) {
    var m = e.data || {};
    if (m.t === 'etat') { setEtat(m.s); return; }
    if (m.t === 'niveau') { if (etat === 'listen') { niveau(+m.v || 0); if (FJ.orb && FJ.orb.level) try { FJ.orb.level(+m.v || 0, m.b || undefined); } catch (x) { } } return; }
    if (m.t === 'voix') { niveau((+m.v || 0) * 0.9); if (FJ.orb && FJ.orb.voice) try { FJ.orb.voice(+m.v || 0); } catch (x) { } return; }
    if (m.t === 'minuteurs') { M.list = m.list || []; M.ringing = m.ringing || []; M.sw = m.sw || null; M.decal = (m.now || Date.now()) - Date.now(); rendre(); return; }
    if (m.t === 'quiz') { qzD = m.d || null; qzRendre(); return; }
    if (m.t === 'nomAssistant') { nomAI = m.nom || nomAI; whisperOk = !!m.whisper; return; }
  });
  post({ t: 'ecranPret' });
  setTimeout(function () { post({ t: 'ecranPret' }); }, 1500);
})(window);
