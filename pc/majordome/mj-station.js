/* COPIE GÉNÉRÉE par pc/build-pc.py depuis applis/www-majordome/mj-station.js : ne pas modifier ici. */
/* =====================================================================
   Majordome › Station (tablette) : télécommande tactile de la maison, sans la voix.
   - Gros boutons : scènes (Matin, Soirée, Film, Je pars, Nuit, à régler soi-même), lumières par pièce
     (appui = allumer / éteindre, ⋯ = luminosité et scènes Hue), volets (▲ ■ ▼, position, tout ouvrir / fermer).
   - Autour : heure, météo (dernière lue par Majordome, rafraîchie ici), agenda et caméras (au choix).
   - Écran toujours allumé ; la nuit (heures réglables), après une minute sans toucher : grande horloge et
     luminosité au plus bas ; un toucher réveille.
   - Passe par la partie Android de Majordome (pont Hue et boîtier TaHoma déjà réglés), comme les tuiles de Socle :
     B.stationCall(méthode, arg) et B.stationData() ; pas de micro.
   Entrée : menu ☰ › Station tablette ; réglage « Ouvrir Majordome sur la Station » pour une tablette au mur.
   ===================================================================== */
(function () {
  'use strict';
  // page légère station.html : seul ce fichier est chargé (ni le noyau de Majordome, ni l'écran Jarvis)
  var MJ = window.Majordome || {};
  var B = window.MAGMajordome || null;
  if (!B || !B.stationCall || !B.stationData) return;   // Android seulement
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var KEY = 'majordome:station';
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); }
  function $(id) { return document.getElementById(id); }
  function pad(n) { return String(n).padStart(2, '0'); }
  var JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'], MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

  var DEF_SCENES = [
    { id: 'matin', nom: 'Matin', ic: '☀', volets: 'open', off: false, pieces: { cuisine: 70 } },
    { id: 'soiree', nom: 'Soirée', ic: '◐', volets: 'close', off: false, pieces: { salon: 60, cuisine: 50 } },
    { id: 'film', nom: 'Film', ic: '▶', volets: 'close', off: false, pieces: { salon: 15, cuisine: 0 } },
    { id: 'pars', nom: 'Je pars', ic: '⏻', volets: 'close', off: true, pieces: {} },
    { id: 'nuit', nom: 'Nuit', ic: '☾', volets: 'close', off: true, pieces: {} }
  ];
  var C = lsGet(KEY, null) || {};
  if (!Array.isArray(C.scenes) || !C.scenes.length) C.scenes = DEF_SCENES;
  if (C.cams == null) C.cams = true; if (C.agenda == null) C.agenda = true;
  if (C.auto == null) C.auto = /Android/i.test(navigator.userAgent) && Math.min(screen.width, screen.height) >= 600;   // tablette : Station au démarrage
  C.infos = Object.assign({ prev: true, air: true, vig: true, actu: true, bat: true, clim: true, radio: true }, C.infos || {});
  if (!Array.isArray(C.progs)) C.progs = [];
  C.vent = Object.assign({ on: true, seuil: 40 }, C.vent || {});
  C.abs = Object.assign({ on: false, pieces: [], fin: 23 }, C.abs || {});
  C.charge = Object.assign({ prise: '', min: 30, max: 80 }, C.charge || {});
  if (!Array.isArray(C.poub)) C.poub = [];
  C.infos = Object.assign({ courses: true, miniradio: true, temps: true }, C.infos);
  C.veille = Object.assign({ quand: 'nuit', delai: 60, lum: 0.02, aff: 'meteo' }, C.veille || {});
  if (C.nuitDe == null) C.nuitDe = 22; if (C.nuitA == null) C.nuitA = 7;
  function save() { lsSet(KEY, C); }

  /* ---------------- affichage ---------------- */
  var st = document.createElement('style');
  st.textContent =
    '#station{--st-c1:#141c25;--st-c2:#16212c;position:fixed;inset:0;z-index:50;background:#070b10 center/cover no-repeat;color:#e8eef3;font:16px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow:auto;padding:max(16px,env(safe-area-inset-top)) 18px 18px;-webkit-user-select:none;user-select:none}' +
    '#station[hidden]{display:none}#station.fond{--st-c1:rgba(16,24,33,.78);--st-c2:rgba(22,33,44,.8)}#station.fond .st-tools button,#station.fond .st-sec h3 button,#station.fond .st-vb button{background:rgba(29,40,51,.85)}#station.fond .st-sec h3,#station.fond .st-d{text-shadow:0 1px 3px #000}' +
    '#station button{font:inherit;color:inherit;border:0;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
    '.st-top{display:flex;align-items:flex-end;gap:18px;flex-wrap:wrap}' +
    '.st-h{font-size:64px;font-weight:300;line-height:1;letter-spacing:.02em}' +
    '.st-d{color:#9fb0bf;font-size:17px;margin-top:4px}' +
    '.st-wx{margin-left:28px;text-align:left;padding-bottom:4px}.st-wx b{font-size:34px;font-weight:400}.st-wx small{display:block;color:#9fb0bf;font-size:15px}' +
    '.st-tc{margin-left:auto;align-self:flex-start;display:flex;flex-direction:column;align-items:flex-end;gap:8px}.st-tools{display:flex;gap:10px}' +
    '.st-bat{display:flex;align-items:center;gap:8px;font-size:15px;color:#9fb0bf}.st-bat .g{position:relative;width:46px;height:20px;border:2px solid #9fb0bf;border-radius:5px;padding:2px}.st-bat .g::after{content:"";position:absolute;right:-6px;top:5px;width:3px;height:7px;background:#9fb0bf;border-radius:0 2px 2px 0}.st-bat .g i{display:block;height:100%;border-radius:2px;background:#5fd38a}.st-bat.bas .g i{background:#ff7a6a}' +
    '.st-tools button{min-width:54px;height:54px;border-radius:16px;background:#141c25;font-size:15px;padding:0 14px}' +
    '.st-sec{margin-top:16px}.st-sec h3{margin:0 0 10px;font-size:15px;font-weight:500;color:#9fb0bf;letter-spacing:.08em;text-transform:uppercase;display:flex;align-items:center;gap:10px}' +
    '.st-sec h3 span{flex:1}.st-sec h3 button{text-transform:none;letter-spacing:0;background:#141c25;border-radius:12px;padding:10px 16px;font-size:15px;color:#e8eef3}' +
    '.st-scn{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px}' +
    '.st-scn button{height:44px;border-radius:14px;background:var(--st-c2);border:1px solid rgba(255,255,255,.08)!important;font-size:16px;display:flex;align-items:center;justify-content:center;gap:8px}' +
    '.st-scn button svg{width:20px;height:20px;flex:none}.st-scn button.ok{filter:brightness(1.5)}' +
    '.st-scn [data-id=matin]{background:rgba(255,190,60,.34);color:#ffe2a6}.st-scn [data-id=matin] svg{color:#ffc93c}' +
    '.st-scn [data-id=soiree]{background:rgba(255,120,60,.34);color:#ffd0b5}.st-scn [data-id=soiree] svg{color:#ff8a4c}' +
    '.st-scn [data-id=film]{background:rgba(170,110,255,.36);color:#e2d2ff}.st-scn [data-id=film] svg{color:#b98cff}' +
    '.st-scn [data-id=pars]{background:rgba(255,90,100,.32);color:#ffc7cc}.st-scn [data-id=pars] svg{color:#ff6b78}' +
    '.st-scn [data-id=nuit]{background:rgba(90,120,255,.36);color:#cdd6ff}.st-scn [data-id=nuit] svg{color:#8aa0ff}' +
    '.st-scn [data-id=repas]{background:rgba(255,150,80,.3)}.st-scn [data-id=repas] svg{color:#ffa66b}.st-scn [data-id=lecture]{background:rgba(120,200,160,.28)}.st-scn [data-id=lecture] svg{color:#8fe0b6}' +
    '.st-scn [data-id=fete]{background:rgba(255,80,200,.3)}.st-scn [data-id=fete] svg{color:#ff7ad9}.st-scn [data-id=detente]{background:rgba(160,120,80,.32)}.st-scn [data-id=detente] svg{color:#e0b88a}' +
    '.st-scn [data-id=reveil]{background:rgba(255,220,90,.28)}.st-scn [data-id=reveil] svg{color:#ffe066}.st-scn [data-id=maison]{background:rgba(70,200,130,.28)}.st-scn [data-id=maison] svg{color:#7fe0a8}' +
    '.st-scn [data-id=menage]{background:rgba(80,200,220,.28)}.st-scn [data-id=menage] svg{color:#7fe3f0}.st-scn [data-id=travail]{background:rgba(150,160,190,.28)}.st-scn [data-id=travail] svg{color:#c8d0e8}' +
    '.st-scn [data-id=autre] svg{color:#7cc4f5}' +
    '.st-main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:0 22px}' +
    '.st-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}' +
    '.st-l{position:relative;height:104px;border-radius:20px;background:var(--st-c1);text-align:left;padding:14px 16px;display:flex;flex-direction:column;justify-content:space-between}' +
    '.st-l b{font-size:18px;font-weight:500;padding-right:36px;overflow:hidden;line-height:1.2;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;word-break:break-word}.st-l small{color:#9fb0bf;font-size:15px}' +
    '.st-l.on{background:#f5b83d;color:#2b1c00}.st-l.on small{color:#5c3d00}' +
    '.st-l .st-more{position:absolute;top:8px;right:8px;width:40px;height:40px;border-radius:12px;background:rgba(255,255,255,.08);font-size:20px;line-height:40px;text-align:center}' +
    '.st-l.on .st-more{background:rgba(0,0,0,.12)}' +
    '.st-v{border-radius:20px;background:var(--st-c1);padding:14px 16px}' +
    '.st-v b{font-size:18px;font-weight:500;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.st-v small{color:#9fb0bf;font-size:15px}' +
    '.st-bar{height:6px;border-radius:3px;background:#24303c;margin:8px 0 10px;overflow:hidden}.st-bar i{display:block;height:100%;background:#7cc4f5}' +
    '.st-vb{display:flex;gap:8px}.st-vb button{flex:1;height:52px;border-radius:14px;background:#1d2833;font-size:18px}' +
    '#station .st-vb button[data-vc=open]{background:rgba(70,200,130,.22);color:#8ff0b8}#station .st-vb button[data-vc=stop]{background:rgba(255,200,70,.18);color:#ffd77a}#station .st-vb button[data-vc=close]{background:rgba(80,150,255,.22);color:#9cc6ff}' +
    '#station [data-st=alloff]{background:rgba(255,90,100,.22)!important;color:#ffc7cc}#station [data-st=vall][data-a=open]{background:rgba(70,200,130,.22)!important;color:#8ff0b8}#station [data-st=vall][data-a=close]{background:rgba(80,150,255,.22)!important;color:#9cc6ff}' +
    '#station #stApps{background:rgba(124,196,245,.22);color:#d4ecff}.st-apps{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px}.st-apps button{background:#1d2833;border-radius:16px;padding:16px 8px;font-size:16px;min-height:64px}.st-apps button.mag{background:#1f3550;color:#d4ecff}' +
    '#station #stClim{background:rgba(80,170,255,.25);color:#cfe6ff}#station #stRadio{background:rgba(255,80,160,.24);color:#ffd0e8}#station #stActu{background:rgba(255,110,80,.25);color:#ffd0c2}#station #stCam{background:rgba(60,200,200,.22);color:#a8f0f0}#station #stSet{background:rgba(150,160,180,.2)}' +
    '.st-l:not(.on){box-shadow:inset 0 0 0 1px rgba(245,184,61,.18)}' +
    '.st-ag{display:grid;gap:8px}.st-ag div{background:var(--st-c1);border-radius:16px;padding:12px 16px;display:flex;gap:14px;font-size:17px}.st-ag div span{color:#7cc4f5;min-width:165px}' +
    '.st-msg{color:#ff9a8a;font-size:15px;margin:-4px 0 10px}' +
    '.st-vide{color:#9fb0bf;font-size:16px;padding:16px;background:var(--st-c1);border-radius:16px}' +
    '.st-inf{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:12px}.st-inf>div{background:var(--st-c1);border-radius:18px;padding:14px 16px}' +
    '.st-inf h4{margin:0 0 8px;font-size:14px;font-weight:500;color:#9fb0bf;letter-spacing:.06em;text-transform:uppercase}.st-inf .st-kv{display:flex;justify-content:space-between;gap:14px;padding:3px 0;font-size:16px;text-align:right}.st-inf .st-kv span{color:#9fb0bf;flex:none;text-align:left}' +
    '.st-hr{display:flex;gap:6px;overflow-x:auto}.st-hr div{flex:1 0 54px;text-align:center;font-size:14px;color:#9fb0bf}.st-hr b{display:block;font-size:19px;font-weight:400;color:#e8eef3;margin:2px 0}.st-hr i{font-style:normal;display:block;height:30px}' +
    '#stVig{margin-top:14px;border-radius:16px;padding:12px 16px;font-size:17px}#stVig.j{background:#5a4a00;color:#ffe680}#stVig.o{background:#6b3500;color:#ffc58a}#stVig.r{background:#6b0f0f;color:#ffb0b0}' +
    '.st-pluie{color:#7cc4f5;font-size:16px;margin-top:6px}' +
    '@media (orientation:portrait){.st-tc{margin-left:0;width:100%;flex-direction:row;align-items:center;justify-content:space-between;margin-top:12px}.st-tools{flex-wrap:wrap}.st-tools button{height:48px;min-width:48px}#station .st-grid{grid-template-columns:repeat(auto-fill,minmax(200px,1fr))}.st-h{font-size:58px}}' +
    '@media (orientation:landscape) and (max-width:1100px){.st-tools{gap:6px}.st-tools button{padding:0 8px;font-size:13px;height:46px;min-width:44px}#station #stRef{font-size:19px}#station #stMin{font-size:0}#station #stMin::before{content:"⏱";font-size:20px}#station #stActu{font-size:0}#station #stActu::before{content:"Actus";font-size:13px}.st-tools button{padding:0 7px}.st-wx{margin-left:14px}.st-h{font-size:56px}}' +
    '#stNuit.v-noir b,#stNuit.v-noir span{display:none}#stNuit span svg{vertical-align:middle;opacity:.8}' +
    '.st-lune{font-size:14px;color:#c9d3dc;margin-top:4px;display:flex;align-items:center;gap:6px;flex-wrap:wrap}.st-lune span{display:inline-flex;align-items:center;gap:3px}#station #stRef{font-size:22px;background:rgba(150,160,180,.2)}#stRef.tourne{animation:stTr 1s linear}@keyframes stTr{to{transform:rotate(360deg)}}' +
    '#station #stMin{background:rgba(255,200,70,.25);color:#ffe2a0}#station #stTimP{background:#f5b83d;color:#2b1c00;font-weight:600;font-variant-numeric:tabular-nums;font-size:18px}' +
    '#stSonne{position:fixed;inset:0;z-index:70;background:rgba(40,25,0,.92);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;color:#ffe2a0;font:600 34px system-ui,sans-serif;text-align:center;animation:stCl 1s infinite}#stSonne[hidden]{display:none}' +
    '#stSonne button{font:inherit;font-size:26px;background:#f5b83d;color:#2b1c00;border:0;border-radius:20px;padding:18px 48px}@keyframes stCl{50%{background:rgba(90,55,0,.95)}}' +
    '#stNPh{position:absolute;inset:0;background:#000 center/contain no-repeat;transition:background-image 1.2s}#stNuit b,#stNuit span{position:relative}#stNuit.v-photos{justify-content:flex-end;align-items:flex-start;padding:24px 32px}#stNuit.v-photos b{font-size:64px;color:#fff;text-shadow:0 2px 8px #000}#stNuit.v-photos span{color:#fff;text-shadow:0 1px 4px #000}#stNuit:not(.v-photos) #stNPh{display:none}' +
    '.st-ban{margin-top:12px;border-radius:16px;padding:12px 16px;font-size:17px}.st-ban.vent{background:#14425e;color:#cfe8ff}.st-ban.poub{background:#2b2f1a;color:#eef2c8}' +
    '#station #stAbs{background:rgba(150,160,180,.18);color:#e8eef3}#station #stAbs.on{background:rgba(70,200,130,.35);color:#c8ffd9}' +
    '.st-coadd{display:flex;gap:8px;margin-bottom:10px}.st-coadd input{flex:1;font:inherit;font-size:17px;background:var(--st-c1);color:#e8eef3;border:1px solid rgba(255,255,255,.1);border-radius:14px;padding:12px 14px}.st-coadd button{width:52px;border-radius:14px;background:#1f4a6b;font-size:24px}' +
    '.st-col{display:flex;flex-wrap:wrap;gap:8px}.st-coi{background:var(--st-c1);border-radius:14px;padding:10px 14px;font-size:17px;display:flex;align-items:center;gap:8px}.st-coi i{font-style:normal;width:22px;height:22px;border-radius:6px;border:2px solid #7cc4f5;display:inline-grid;place-items:center;font-size:14px;color:#7cc4f5}.st-coi.fait{opacity:.5;text-decoration:line-through}' +
    '#station #stCoSy{text-transform:none;letter-spacing:0;font-size:14px;padding:8px 12px;border-radius:12px}#station #stCoSy.sy-non{background:rgba(255,160,60,.25);color:#ffd2a6}#station #stCoSy.sy-ok{background:rgba(70,200,130,.18);color:#b8f0cf}' +
    '.st-coclr{margin-top:10px;background:none;color:#9fb0bf;font-size:15px;text-decoration:underline}' +
    '.st-ra{display:flex;flex-wrap:wrap;gap:8px}.st-ra button{background:rgba(255,80,160,.18);color:#ffd0e8;border-radius:14px;padding:10px 14px;font-size:16px}.st-ra button.on{background:rgba(255,80,160,.5);color:#fff}' +
    '#stNuit{position:fixed;inset:0;z-index:58;background:#000;color:#6f8597;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px}' +
    '#stNuit[hidden]{display:none}#stNuit b{font-size:min(28vw,220px);font-weight:200;line-height:1}#stNuit span{font-size:22px}' +
    '#stSheet{position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center}#stSheet[hidden]{display:none}' +
    '#stSheet>div{width:min(640px,100%);max-height:88vh;overflow:auto;background:#121a22;border-radius:24px 24px 0 0;padding:20px 22px 28px}' +
    '#stSheet h2{margin:0 0 12px;font-size:22px;font-weight:500}' +
    '#stSheet input[type=range]{width:100%;height:44px;accent-color:#f5b83d}' +
    '#stSheet .st-row{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #1f2a35}#stSheet .st-row>span{flex:1}' +
    '#stSheet select{font:inherit;font-size:16px;background:#1d2833;color:#e8eef3;border:0;border-radius:10px;padding:8px 10px}' +
    '#stSheet .st-sw{background:var(--c)!important;color:#1a1a1a!important;font-weight:500}#stSheet .st-row[hidden]{display:none}#stSheet .st-pj{min-width:52px}#stSheet .st-pj.on{background:#1f4a6b!important;color:#cfe6ff}' +
    '#stSheet .st-chips{display:flex;flex-wrap:wrap;gap:10px;margin:10px 0}#stSheet .st-chips button{background:#1d2833;border-radius:14px;padding:14px 18px;font-size:17px}' +
    '#stSheet,#stToast,#stNuit{font:16px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}#stSheet button{font:inherit;color:#e8eef3;border:0;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
    '#stSheet input{font:inherit}#stSheet .st-cxb{background:#1d2833;border-radius:12px;padding:10px 14px;font-size:15px;margin-left:6px}' +
    '#stSheet .st-ok{width:100%;height:54px;border-radius:16px;background:#1f4a6b;font-size:18px;margin-top:16px}' +
    '#stToast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:61;background:#1f4a6b;color:#fff;padding:12px 20px;border-radius:14px;font-size:17px;pointer-events:none;opacity:0;transition:opacity .25s}#stToast.on{opacity:1}';
  document.head.appendChild(st);

  var root = document.createElement('div'); root.id = 'station'; root.hidden = true;
  root.innerHTML =
    '<div class="st-top"><div><div class="st-h" id="stH">--:--</div><div class="st-d" id="stD"></div></div>' +
    '<div class="st-wx" id="stWx"></div>' +
    '<div class="st-tc"><div class="st-tools"><button type="button" id="stTimP" hidden></button><button type="button" id="stMin" aria-label="Minuteur">Minuteur</button><button type="button" id="stClim" aria-label="Climatisation">Clim</button><button type="button" id="stRadio" aria-label="Radio">Radio</button><button type="button" id="stActu" aria-label="Actualités">Actualités</button><button type="button" id="stCam" aria-label="Caméras">Caméras</button><button type="button" id="stApps" aria-label="Toutes les applis">Applis</button><button type="button" id="stRef" aria-label="Actualiser" title="Actualiser">↻</button><button type="button" id="stSet" aria-label="Réglages de la Station">⚙</button><button type="button" id="stClose" aria-label="Quitter la Station">✕</button></div><div class="st-bat" id="stBat" hidden></div></div></div>' +
    '<div id="stVig" hidden></div><div id="stVent" class="st-ban" hidden></div><div id="stPoub" class="st-ban" hidden></div>' +
    '<div class="st-sec"><h3><span>Scènes</span><button type="button" id="stAbs" title="Simulation de présence">Absence : non</button></h3><div class="st-scn" id="stScn"></div></div>' +
    '<div class="st-main"><div class="st-sec"><h3><span>Lumières</span><button type="button" data-st="alloff">Tout éteindre</button></h3><div id="stLum"></div></div>' +
    '<div class="st-sec"><h3><span>Volets</span><button type="button" data-st="vall" data-a="open">Tout ▲</button><button type="button" data-st="vall" data-a="close">Tout ▼</button></h3><div id="stVol"></div></div></div>' +
    '<div class="st-sec" id="stPrS" hidden><h3><span>Prises</span><button type="button" data-st="tpref">↻</button></h3><div id="stPr"></div></div>' +
    '<div class="st-sec" id="stAgS"><h3><span>Agenda</span></h3><div class="st-ag" id="stAg"></div></div>' +
    '<div class="st-main"><div class="st-sec" id="stCoS"><h3><span>Courses</span><button type="button" id="stCoSy" data-cosync="1"></button></h3><div id="stCo"></div></div>' +
    '<div class="st-sec" id="stRaS"><h3><span>Radio</span><button type="button" data-st="rstop">■ Arrêter</button></h3><div id="stRa"></div></div></div>' +
    '<div class="st-sec" id="stInfS"><h3><span>Aujourd\'hui</span></h3><div class="st-inf" id="stInf"></div></div>' +
    '<div class="st-sec" id="stActS" hidden><h3><span>Actualités</span></h3><div class="st-ag" id="stAct"></div></div>';
  document.body.appendChild(root);
  var nuit = document.createElement('div'); nuit.id = 'stNuit'; nuit.hidden = true; nuit.innerHTML = '<div id="stNPh"></div><b id="stNH"></b><span id="stND"></span>'; document.body.appendChild(nuit);
  var sheet = document.createElement('div'); sheet.id = 'stSheet'; sheet.hidden = true; sheet.innerHTML = '<div id="stSB"></div>'; document.body.appendChild(sheet);
  var toastEl = document.createElement('div'); toastEl.id = 'stToast'; document.body.appendChild(toastEl);
  var toastT = 0;
  function toast(t) { toastEl.textContent = t; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('on'); }, 2200); }

  /* ---------------- données (partie Android de Majordome) ---------------- */
  var D = {};
  function lire() { try { D = JSON.parse(B.stationData() || '{}') || {}; } catch (e) { D = {}; } }
  function rooms() { return D.hue && Array.isArray(D.hue.rooms) ? D.hue.rooms : []; }
  function devs() { return D.somfy && Array.isArray(D.somfy.devs) ? D.somfy.devs : []; }
  function tuyas() { return D.tuya && Array.isArray(D.tuya.devs) ? D.tuya.devs : []; }
  function call(m, arg) { try { return !!B.stationCall(m, arg == null ? '' : String(arg)); } catch (e) { return false; } }
  var relT = 0;
  function relire(ms) { clearTimeout(relT); relT = setTimeout(function () { lire(); dessiner(); }, ms || 2500); }
  var lastRefresh = 0;
  function rafraichir(force) {
    if (!force && Date.now() - lastRefresh < 25000) return;
    lastRefresh = Date.now();
    call('hue_refresh'); call('somfy_refresh'); if (tuyas().length) call('tuya_refresh');
    relire(3500);
  }
  function errTxt(e) { return e === 'unauthorized' ? 'clé refusée : refais la connexion avec ⚙ › Connexions' : e === 'unreachable' ? 'pas de réponse (Wi-Fi de la maison ?)' : 'erreur ' + e; }

  /* ---------------- dessin ---------------- */
  function dessinerHeure() {
    var d = new Date(), h = pad(d.getHours()) + ':' + pad(d.getMinutes()), j = JOURS[d.getDay()] + ' ' + d.getDate() + ' ' + MOIS[d.getMonth()];
    $('stH').textContent = h; $('stD').textContent = j.charAt(0).toUpperCase() + j.slice(1);
    $('stNH').textContent = h; $('stND').innerHTML = esc(j) + (WX && C.veille.aff === 'meteo' ? ' · ' + (WX.ic || '') + ' ' + WX.t + '° ' + esc(WX.txt) : '') + (C.veille.aff !== 'noir' ? ' · ' + luneSvg(26) : '');
  }
  // icônes dessinées (les symboles comme ⏻ manquent dans certaines polices de tablette)
  var SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
  var ICS = {
    matin: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    soiree: '<path d="M3 18h18M6 18a6 6 0 0 1 12 0M12 6V3M5.6 9.6 3.5 7.5M18.4 9.6l2.1-2.1"/>',
    film: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
    pars: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    nuit: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    repas: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 2-2 6 0 8v10"/>',
    lecture: '<path d="M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2zM22 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z"/>',
    fete: '<path d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8zM19 14l.9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9zM5 15l.7 1.6 1.6.7-1.6.7L5 19.6l-.7-1.6-1.6-.7 1.6-.7z"/>',
    detente: '<path d="M17 8h1a4 4 0 0 1 0 8h-1M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4zM6 2v3M10 2v3M14 2v3"/>',
    reveil: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M5 3 2 6M22 6l-3-3"/>',
    maison: '<path d="M3 10.5 12 3l9 7.5V21H3zM9 21v-6h6v6"/>',
    menage: '<path d="M19 3 9 13M7 13l4 4-2 4H3l1-6zM14 8l2 2"/>',
    travail: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    autre: '<circle cx="12" cy="12" r="8"/>'
  };
  function icoDe(s) { return ICS[s.ico] ? s.ico : ICS[s.id] ? s.id : 'autre'; }
  function icone(s) { return SVG + ICS[icoDe(s)] + '</svg>'; }
  var ICO_NOMS = { matin: 'Soleil', soiree: 'Coucher de soleil', film: 'Film', pars: 'Départ', nuit: 'Lune', repas: 'Repas', lecture: 'Lecture', fete: 'Fête', detente: 'Détente', reveil: 'Réveil', maison: 'Maison', menage: 'Ménage', travail: 'Travail', autre: 'Rond' };
  function dessinerScenes() {
    $('stScn').innerHTML = C.scenes.map(function (s, i) { return '<button type="button" data-scn="' + i + '" data-id="' + esc(icoDe(s)) + '">' + icone(s) + esc(s.nom) + '</button>'; }).join('');
  }
  function dessinerLum() {
    var r = rooms(), h = '';
    if (D.hue && D.hue.err) h += '<div class="st-msg">Pont Hue : ' + esc(errTxt(D.hue.err)) + '</div>';
    if (!D.hue) h += '<div class="st-vide">Lumières : jumelle le pont Philips Hue avec ⚙ › Connexions.</div>';
    else if (!r.length) h += '<div class="st-vide">Lecture des pièces…</div>';
    else h += '<div class="st-grid">' + r.map(function (x) {
      return '<button type="button" class="st-l' + (x.on ? ' on' : '') + '" data-lr="' + esc(x.id) + '"><b>' + esc(x.name) + '</b><small>' + (x.on ? 'Allumée' + (x.bri != null ? ' · ' + x.bri + ' %' : '') : 'Éteinte') + (x.temp != null && C.infos.temps ? ' · ' + String(x.temp).replace('.', ',') + '°' : '') + '</small><span class="st-more" data-lm="' + esc(x.id) + '" role="button" aria-label="Réglages de ' + esc(x.name) + '">⋯</span></button>';
    }).join('') + '</div>';
    $('stLum').innerHTML = h;
  }
  function posTxt(v) { var bn = v.k === 'banne' || /Awning|Pergola/.test(v.ui || ''), o = bn ? 'Sorti' : 'Ouvert', f = bn ? 'Rentré' : 'Fermé'; return v.pos != null ? (v.pos >= 98 ? o : v.pos <= 2 ? f : o + ' à ' + v.pos + ' %') : v.oc === 'open' ? o : v.oc === 'closed' ? f : ''; }
  function dessinerVol() {
    var l = devs(), s = D.somfy, h = '';
    if (s && s.err) h += '<div class="st-msg">TaHoma : ' + esc(errTxt(s.err)) + '</div>';
    if (!s || s.set === false) h += '<div class="st-vide">' + (s ? 'Volets : connecte le boîtier Somfy TaHoma avec ⚙ › Connexions.' : 'Lecture des volets…') + '</div>';
    else if (!l.length) h += '<div class="st-vide">' + (s.at ? 'Aucun volet trouvé.' : 'Lecture des volets…') + '</div>';
    else h += '<div class="st-grid" style="grid-template-columns:repeat(auto-fill,minmax(190px,1fr))">' + l.map(function (v) {
      var u = esc(v.u);
      return '<div class="st-v"><b>' + esc(v.n) + '</b><small>' + esc(posTxt(v) || ' ') + '</small><div class="st-bar"><i style="width:' + (v.pos != null ? v.pos : v.oc === 'open' ? 100 : 0) + '%"></i></div>' +
        '<div class="st-vb"><button type="button" data-vc="open" data-u="' + u + '" aria-label="Ouvrir">▲</button><button type="button" data-vc="stop" data-u="' + u + '" aria-label="Stop">■</button><button type="button" data-vc="close" data-u="' + u + '" aria-label="Fermer">▼</button>' +
        (v.c && (v.c.setClosure || v.c.setDeployment || v.c.my) ? '<button type="button" data-vm="' + u + '" aria-label="Position" style="flex:.7">⋯</button>' : '') + '</div></div>';
    }).join('') + '</div>';
    $('stVol').innerHTML = h;
  }
  function prErr(e) { return e === 'unreachable' || e === 'noip' ? 'Introuvable sur le Wi-Fi' : e === 'key' ? 'Clé refusée' : 'Pas de réponse'; }
  function dessinerPrises() {
    var l = tuyas(); $('stPrS').hidden = !l.length; if (!l.length) return;
    $('stPr').innerHTML = '<div class="st-grid">' + l.map(function (p) {
      return '<button type="button" class="st-l' + (p.on && !p.err ? ' on' : '') + '" data-tp="' + esc(p.id) + '"><b>' + esc(p.n || 'Prise') + '</b><small>' + (p.err ? prErr(p.err) : p.on ? 'Allumée' + (p.w != null ? ' · ' + String(p.w).replace('.', ',') + ' W' : '') : p.on === false ? 'Éteinte' : 'Lecture…') + '</small></button>';
    }).join('') + '</div>';
  }
  function hm(ms) { var d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function dessinerAgenda() {
    var sec = $('stAgS'), A = window.MAGAgenda;
    if (!C.agenda || !A || !A.instances) { sec.hidden = true; return; }
    if (A.perm && !A.perm()) { sec.hidden = false; $('stAg').innerHTML = '<div style="color:#9fb0bf;align-items:center">L\'agenda de la tablette n\'est pas encore autorisé.<button type="button" data-agp="1" style="margin-left:auto;background:#1f4a6b;border-radius:12px;padding:10px 16px">Autoriser l\'agenda</button></div>'; return; }
    var t = Date.now(), l = [];
    try { l = JSON.parse(A.instances(t - 86400000, t + 7 * 86400000)) || []; } catch (e) { l = []; }
    l = l.filter(function (e) { return e.e > t; }).sort(function (a, b) { return a.b - b.b; }).slice(0, 5);
    sec.hidden = false;
    var auj = new Date().toDateString(), dem = new Date(t + 86400000).toDateString();
    $('stAg').innerHTML = l.length ? l.map(function (e) {
      var db = new Date(e.b), ds = db.toDateString(), j = e.all && db.getTime() < t ? 'Aujourd\'hui' : ds === auj ? 'Aujourd\'hui' : ds === dem ? 'Demain' : JOURS[db.getDay()] + ' ' + db.getDate();
      return '<div><span>' + esc(j.charAt(0).toUpperCase() + j.slice(1)) + (e.all ? '' : ' ' + hm(e.b)) + '</span>' + esc(e.t || 'Sans titre') + '</div>';
    }).join('') : '<div style="color:#9fb0bf">Rien de prévu dans les 7 jours.</div>';
  }
  function dessiner() { dessinerHeure(); dessinerLum(); dessinerVol(); dessinerPrises(); $('stCam').hidden = !C.cams || !B.camerasShow; $('stActu').hidden = !C.infos.actu || !B.appLaunch; $('stClim').hidden = !C.infos.clim || !B.appLaunch; $('stRadio').hidden = !C.infos.radio || !B.appLaunch; $('stClose').hidden = !!C.auto; $('stApps').hidden = !B.appList; }

  /* ---------------- météo : dernière lue par Majordome, rafraîchie toutes les 30 min ---------------- */
  var WX = null, WXN = { 0: 'Ciel clair', 1: 'Plutôt dégagé', 2: 'Peu nuageux', 3: 'Couvert', 45: 'Brouillard', 48: 'Brouillard', 51: 'Bruine', 53: 'Bruine', 55: 'Bruine', 61: 'Pluie faible', 63: 'Pluie', 65: 'Forte pluie', 66: 'Pluie verglaçante', 67: 'Pluie verglaçante', 71: 'Neige faible', 73: 'Neige', 75: 'Forte neige', 80: 'Averses', 81: 'Averses', 82: 'Fortes averses', 85: 'Averses de neige', 86: 'Averses de neige', 95: 'Orages', 96: 'Orages', 99: 'Orages' };
  function meteo() {
    var c = lsGet('majordome:meteo', null), mine = lsGet(KEY + '-meteo', null);
    var src = mine && (C.lieu || !c || mine.at > c.at) ? mine : c;
    if (src && src.d && src.d.current) {
      var cu = src.d.current, dl = src.d.daily || {};
      WX = { t: Math.round(cu.temperature_2m), ic: wmoIc(cu.weather_code, nuitA(Date.now()), 30), txt: WXN[cu.weather_code] || '', where: String(src.where || '').replace(/^à /, ''), mx: dl.temperature_2m_max ? Math.round(dl.temperature_2m_max[0]) : null, mn: dl.temperature_2m_min ? Math.round(dl.temperature_2m_min[0]) : null };
      $('stWx').innerHTML = wmoIc(cu.weather_code, nuitA(Date.now()), 40) + ' <b>' + WX.t + '°</b> ' + esc(WX.txt) + '<small>' + (WX.mn != null ? WX.mn + '° / ' + WX.mx + '°' : '') + (WX.where ? ' · ' + esc(WX.where) : '') + '</small>' + '<div class="st-lune">' + soleilHtml(dl) + luneSvg(22) + ' ' + esc(lune().split(' · ')[0]) + '</div>';
    } else $('stWx').innerHTML = '<small>Météo : choisis ta ville avec ⚙</small><div class="st-lune">' + luneSvg(22) + ' ' + esc(lune().split(' · ')[0]) + '</div>';
    var k = C.lieu ? C.lieu.lat + ',' + C.lieu.lon : c && c.k;
    if (!k) { if (!meteo.gps && navigator.geolocation) { meteo.gps = 1; navigator.geolocation.getCurrentPosition(function (p) { C.lieu = { lat: +p.coords.latitude.toFixed(2), lon: +p.coords.longitude.toFixed(2), nom: '' }; save(); meteo(); }, function () { }, { timeout: 15000, maximumAge: 3600000 }); } return; }
    if (!navigator.onLine) return;
    if (src && src === mine && mine.k === k && mine.d.hourly && Date.now() - src.at < 30 * 60000) return;
    var ll = k.split(',');
    fetch('https://api.open-meteo.com/v1/forecast?latitude=' + encodeURIComponent(ll[0]) + '&longitude=' + encodeURIComponent(ll[1]) +
      '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_gusts_10m,relative_humidity_2m,precipitation' +
      '&minutely_15=precipitation&hourly=temperature_2m,precipitation_probability,weather_code&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max,weather_code' +
      '&timezone=auto&forecast_days=2&forecast_minutely_15=8&wind_speed_unit=kmh')
      .then(function (r) { return r.json(); }).then(function (d) { if (d && d.current) { lsSet(KEY + '-meteo', { at: Date.now(), d: d, k: k, where: C.lieu ? C.lieu.nom : c && c.where }); meteo(); infos(); if (!VIG) vigilance(true); } }).catch(function () { });
  }

  /* ---------------- Aujourd'hui : prévisions, vent, soleil, lune, air, pollens, UV, batterie ---------------- */
  var AIR = null, BAT = null;
  // icônes météo en couleur (soleil jaune, nuages gris, pluie bleue, neige blanche, orage, brouillard) ; nuit = lune
  function wmoIc(c, nuit, px) {
    if (c == null) return '';
    var z = px || 26, o = '<svg viewBox="0 0 32 32" width="' + z + '" height="' + z + '" style="vertical-align:middle">';
    var sol = nuit ? '<path d="M20 5a9 9 0 1 0 8 12A8 8 0 0 1 20 5z" fill="#cfd8ff"/>' : '<circle cx="12" cy="12" r="6" fill="#ffc93c"/><g stroke="#ffc93c" stroke-width="2" stroke-linecap="round"><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2 2M17.4 17.4l2 2M4.6 19.4l2-2M17.4 6.6l2-2"/></g>';
    var nu = function (f) { return '<path d="M9 27h15a6 6 0 0 0 .6-12A8 8 0 0 0 9.2 16.6 5.2 5.2 0 0 0 9 27z" fill="' + f + '"/>'; };
    var gouttes = '<g stroke="#4fb3ff" stroke-width="2.2" stroke-linecap="round"><path d="M11 28l-1.5 3M17 28l-1.5 3M23 28l-1.5 3"/></g>';
    if (c === 0) return o + (nuit ? '<path d="M18 4a11 11 0 1 0 10 15A10 10 0 0 1 18 4z" fill="#cfd8ff"/>' : '<g transform="translate(4 4)">' + sol + '</g>') + '</svg>';
    if (c <= 2) return o + sol + nu('#d7dee6') + '</svg>';
    if (c === 3) return o + '<path d="M7 16h11a5 5 0 0 0 .4-10A6.5 6.5 0 0 0 6.8 8 4.2 4.2 0 0 0 7 16z" fill="#8fa0b2"/>' + nu('#c3ccd6') + '</svg>';
    if (c <= 48) return o + '<g stroke="#b8c4d0" stroke-width="2.4" stroke-linecap="round"><path d="M4 10h24M7 16h20M4 22h22M9 28h16"/></g></svg>';
    if (c <= 67 || (c >= 80 && c <= 82)) return '<svg viewBox="0 0 32 34" width="' + z + '" height="' + z + '" style="vertical-align:middle">' + (c >= 80 ? sol : '') + nu(c >= 80 ? '#c3ccd6' : '#9fb0c2').replace(/27/g, '25').replace('Z', 'z') + gouttes.replace(/28/g, '27') + '</svg>';
    if (c <= 77 || c === 85 || c === 86) return o + nu('#dfe6ee').replace(/27/g, '22') + '<g fill="#ffffff"><circle cx="10" cy="27" r="1.8"/><circle cx="16" cy="29" r="1.8"/><circle cx="22" cy="27" r="1.8"/></g></svg>';
    return o + nu('#7d8a99').replace(/27/g, '22') + '<path d="M17 19l-5 7h4l-2 6 7-9h-4l2-4z" fill="#ffd23c"/></svg>';
  }
  function nuitA(t) { var m = lsGet(KEY + '-meteo', null), dl = m && m.d && m.d.daily; if (!dl || !dl.sunrise) { var h = new Date(t).getHours(); return h < 7 || h >= 19; } var lv = Date.parse(dl.sunrise[0]), co = Date.parse(dl.sunset[0]), x = new Date(t), y = new Date(lv); var mins = x.getHours() * 60 + x.getMinutes(); return mins < y.getHours() * 60 + y.getMinutes() || mins >= new Date(co).getHours() * 60 + new Date(co).getMinutes(); }
  // lever et coucher du soleil du jour (prévisions Open-Meteo), petits soleils dessinés
  function soleilHtml(dl) {
    if (!dl || !dl.sunrise || !dl.sunset) return '';
    var f = function (s) { var x = new Date(Date.parse(s)); return pad(x.getHours()) + ':' + pad(x.getMinutes()); };
    var ic = function (up) { return '<svg viewBox="0 0 24 24" width="22" height="22" style="vertical-align:middle"><path d="M3 17h18" stroke="#ffb35c" stroke-width="2" stroke-linecap="round"/><path d="M7 17a5 5 0 0 1 10 0" fill="#ffc93c"/><path d="M12 ' + (up ? '9V3m-3 3 3-3 3 3' : '3v6m-3-3 3 3 3-3') + '" stroke="#ffc93c" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>'; };
    return '<span title="Lever du soleil">' + ic(true) + ' ' + f(dl.sunrise[0]) + '</span><span title="Coucher du soleil" style="margin-right:10px">' + ic(false) + ' ' + f(dl.sunset[0]) + '</span>';
  }
  function luneJ() { var j = ((Date.now() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000) % 29.530588853; return j < 0 ? j + 29.53 : j; }
  // la lune du jour, dessinée : partie éclairée à droite quand elle croît, à gauche quand elle décroît
  function luneSvg(z) {
    var p = luneJ() / 29.530588853, r = 10, c = 12, rx = Math.abs(r * Math.cos(2 * Math.PI * p)).toFixed(2), cr = p < 0.5;
    var d = 'M' + c + ' ' + (c - r) + 'A' + r + ' ' + r + ' 0 0 ' + (cr ? 1 : 0) + ' ' + c + ' ' + (c + r) + 'A' + rx + ' ' + r + ' 0 0 ' + (cr ? (p < 0.25 ? 0 : 1) : (p < 0.75 ? 0 : 1)) + ' ' + c + ' ' + (c - r) + 'Z';
    return '<svg viewBox="0 0 24 24" width="' + z + '" height="' + z + '" style="vertical-align:middle"><title>' + esc(lune()) + '</title><circle cx="12" cy="12" r="10" fill="#2a3442"/><path d="' + d + '" fill="#f2efe2"/><circle cx="12" cy="12" r="10" fill="none" stroke="#f2efe2" stroke-opacity=".35"/></svg>';
  }
  function lune() {
    var j = luneJ();
    var n = j < 1.8 ? 'Nouvelle lune' : j < 5.5 ? 'Premier croissant' : j < 9.2 ? 'Premier quartier' : j < 12.9 ? 'Gibbeuse croissante' : j < 16.6 ? 'Pleine lune' : j < 20.3 ? 'Gibbeuse décroissante' : j < 24 ? 'Dernier quartier' : j < 27.7 ? 'Dernier croissant' : 'Nouvelle lune';
    var pl = 14.77 - j; if (pl < 0) pl += 29.53; pl = Math.round(pl);
    return n + (pl > 0 && pl < 30 && n !== 'Pleine lune' ? ' · pleine lune dans ' + pl + ' j' : '');
  }
  function infos() {
    var sec = $('stInfS'), m = lsGet(KEY + '-meteo', null), d = m && m.d, out = '';
    if (d && d.hourly && C.infos.prev) {
      var cu = d.current || {}, h = d.hourly, now = Date.now(), i0 = 0;
      for (var i = 0; i < h.time.length; i++) if (Date.parse(h.time[i]) <= now) i0 = i;
      var hr = '';
      for (var j = i0 + 1; j < Math.min(h.time.length, i0 + 9); j++) hr += '<div>' + new Date(Date.parse(h.time[j])).getHours() + ' h<b>' + Math.round(h.temperature_2m[j]) + '°</b><i>' + wmoIc(h.weather_code[j], nuitA(Date.parse(h.time[j])), 28) + '</i><br>' + (h.precipitation_probability[j] != null ? h.precipitation_probability[j] + ' %' : '') + '</div>';
      var pluie = '';
      if (d.minutely_15 && d.minutely_15.precipitation) {
        var q = d.minutely_15, k0 = -1;
        for (var z = 0; z < q.time.length; z++) if (Date.parse(q.time[z]) > now - 15 * 60000 && q.precipitation[z] >= 0.1) { k0 = z; break; }
        if (k0 >= 0) { var dm = Math.max(0, Math.round((Date.parse(q.time[k0]) - now) / 60000)); pluie = '<div class="st-pluie">☂ ' + (dm <= 5 ? 'Il pleut ou va pleuvoir' : 'Pluie dans ' + dm + ' min') + '</div>'; }
      }
      out += '<div><h4>Prochaines heures</h4><div class="st-hr">' + hr + '</div>' + pluie + '</div>';
      var dl = d.daily || {}, hm2 = function (s) { var x = new Date(Date.parse(s)); return pad(x.getHours()) + ':' + pad(x.getMinutes()); };
      out += '<div><h4>Maintenant</h4>' +
        '<div class="st-kv"><span>Ressenti</span>' + Math.round(cu.apparent_temperature) + '°</div>' +
        '<div class="st-kv"><span>Vent</span>' + Math.round(cu.wind_speed_10m) + ' km/h' + (cu.wind_gusts_10m > cu.wind_speed_10m + 10 ? ' · rafales ' + Math.round(cu.wind_gusts_10m) : '') + '</div>' +
        '<div class="st-kv"><span>Humidité</span>' + Math.round(cu.relative_humidity_2m) + ' %</div>' +
        (dl.sunrise ? '<div class="st-kv"><span>Soleil</span>↑ ' + hm2(dl.sunrise[0]) + ' · ↓ ' + hm2(dl.sunset[0]) + '</div>' : '') +
        '<div class="st-kv"><span>Lune</span>' + esc(lune()) + '</div>' +
        (dl.temperature_2m_max && dl.temperature_2m_max.length > 1 ? '<div class="st-kv"><span>Demain</span>' + wmoIc(dl.weather_code ? dl.weather_code[1] : null, false, 22) + ' ' + Math.round(dl.temperature_2m_min[1]) + '° / ' + Math.round(dl.temperature_2m_max[1]) + '°' + (dl.precipitation_probability_max ? ' · pluie ' + dl.precipitation_probability_max[1] + ' %' : '') + '</div>' : '') +
        '</div>';
    }
    if (C.infos.air && (AIR || (d && d.daily && d.daily.uv_index_max))) {
      var uv = d && d.daily && d.daily.uv_index_max ? Math.round(d.daily.uv_index_max[0]) : null, a = AIR && AIR.current || {};
      var aqiTxt = function (v) { return v == null ? '' : v <= 20 ? 'bonne' : v <= 40 ? 'correcte' : v <= 60 ? 'moyenne' : v <= 80 ? 'mauvaise' : 'très mauvaise'; };
      var pol = [['grass_pollen', 'Graminées'], ['birch_pollen', 'Bouleau'], ['olive_pollen', 'Olivier'], ['ragweed_pollen', 'Ambroisie'], ['alder_pollen', 'Aulne'], ['mugwort_pollen', 'Armoise']]
        .filter(function (p) { return a[p[0]] != null && a[p[0]] >= 10; }).map(function (p) { return p[1] + (a[p[0]] >= 50 ? ' (fort)' : ''); });
      out += '<div><h4>Air et soleil</h4>' +
        (a.european_aqi != null ? '<div class="st-kv"><span>Qualité de l\'air</span>' + aqiTxt(a.european_aqi) + ' (' + Math.round(a.european_aqi) + ')</div>' : '') +
        (AIR ? '<div class="st-kv"><span>Pollens</span>' + (pol.length ? esc(pol.join(', ')) : 'faibles') + '</div>' : '') +
        (uv != null ? '<div class="st-kv"><span>UV max</span>' + uv + (uv >= 6 ? ' · protection' : '') + '</div>' : '') + '</div>';
    }
    montreBat();
    var tl = D.hue && Array.isArray(D.hue.temps) ? D.hue.temps : [];
    if (C.infos.temps && tl.length) { out += '<div><h4>Températures (capteurs Hue)</h4>' + tl.map(function (x) { return '<div class="st-kv"><span>' + esc(x.name) + '</span>' + String(x.t).replace('.', ',') + '°</div>'; }).join('') + '</div>'; sec.hidden = false; $('stInf').innerHTML = out; }
    sec.hidden = !out; $('stInf').innerHTML = out;
    // qualité de l'air : une fois par heure
    var k = m && m.k;
    if (C.infos.air && k && navigator.onLine && (!AIR || AIR.k !== k || Date.now() - AIR.at > 3600000) && !infos.air) {
      infos.air = 1; var ll = k.split(',');
      fetch('https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' + encodeURIComponent(ll[0]) + '&longitude=' + encodeURIComponent(ll[1]) + '&current=european_aqi,grass_pollen,birch_pollen,olive_pollen,ragweed_pollen,alder_pollen,mugwort_pollen&timezone=auto')
        .then(function (r) { return r.json(); }).then(function (x) { infos.air = 0; if (x && x.current) { AIR = { at: Date.now(), k: k, current: x.current }; infos(); } }).catch(function () { infos.air = 0; });
    }
  }
  function montreBat() {
    var el = $('stBat'); if (!C.infos.bat || !BAT) { el.hidden = true; return; }
    var p = Math.round(BAT.level * 100); el.hidden = false; el.className = 'st-bat' + (p <= 20 && !BAT.charging ? ' bas' : '');
    el.innerHTML = (BAT.charging ? '⚡ ' : '') + p + ' %<span class="g"><i style="width:' + p + '%"></i></span>';
  }
  /* Charge de la tablette : une prise connectée (Hue ou TaHoma) allume le chargeur sous le seuil bas et le coupe au seuil haut,
     pour ne pas garder la batterie à 100 % en permanence (elle s'use et chauffe moins). */
  var CH = { at: 0, w: null, msg: '' };
  function prisesDispo() {
    var l = [];
    rooms().forEach(function (r) { (r.lamps || []).forEach(function (x) { l.push({ v: 'h:' + x.id, n: 'Hue · ' + r.name + ' › ' + x.name }); }); });
    (D.somfy && Array.isArray(D.somfy.plugs) ? D.somfy.plugs : []).forEach(function (p) { l.push({ v: 's:' + p.u, n: 'TaHoma · ' + p.n }); });
    tuyas().forEach(function (p) { l.push({ v: 't:' + p.id, n: 'Prise · ' + p.n }); });
    return l;
  }
  function prise(on) {
    var p = C.charge.prise || '', id = p.slice(2);
    if (p.indexOf('h:') === 0) return call('hue_lamp', id + ':' + (on ? 'on' : 'off'));
    if (p.indexOf('s:') === 0) return call('somfy_cmd', JSON.stringify({ a: on ? 'on' : 'off', u: [id] }));
    if (p.indexOf('t:') === 0) { relire(5000); return call('tuya_set', id + ':' + (on ? 'on' : 'off')); }
    return false;
  }
  function hmNow() { var d = new Date(); return d.getHours() + ':' + ('0' + d.getMinutes()).slice(-2); }
  function chargeCheck() {
    if (!C.charge.prise || !BAT) return;
    var p = Math.round(BAT.level * 100), w = null;
    if (p <= C.charge.min && !BAT.charging) w = true; else if (p >= C.charge.max && BAT.charging) w = false;
    if (w === null || (CH.w === w && Date.now() - CH.at < 5 * 60000)) return;   // nouvel essai toutes les 5 min si la prise n'a pas réagi
    CH.w = w; CH.at = Date.now(); prise(w);
    CH.msg = (w ? "chargeur allumé à " : "chargeur coupé à ") + hmNow() + ' (' + p + ' %)';
  }
  setInterval(chargeCheck, 60000);
  try { if (navigator.getBattery) navigator.getBattery().then(function (b) { var f = function () { BAT = { level: b.level, charging: b.charging }; chargeCheck(); if (!root.hidden) infos(); }; f(); b.addEventListener('levelchange', f); b.addEventListener('chargingchange', f); }); } catch (e) { }

  /* vigilance Météo-France (flux MeteoAlarm, département le plus proche) et titres franceinfo : par le pont Actualités d'Android */
  var HW = {}, VIG = null, ACT = null;
  window.actuHttp = function (key, code, body) { var f = HW[key]; if (f) { delete HW[key]; f(code === 200 ? body : null); } };
  function get(url, cb) { var A = window.MAGActualites; if (!A || !A.http) return cb(null); var key = 'st' + Date.now() + Math.random().toString(36).slice(2, 6); HW[key] = cb; setTimeout(function () { if (HW[key]) { delete HW[key]; cb(null); } }, 25000); try { A.http(key, url); } catch (e) { delete HW[key]; cb(null); } }
  // département du lieu : par l'API officielle (geo.api.gouv.fr), sinon la préfecture la plus proche
  function dept(cb) {
    var m = lsGet(KEY + '-meteo', null), k = m && m.k, D2 = window.MJDepts || []; if (!k || !D2.length) return cb(null);
    var byCode = function (code) { return D2.filter(function (x) { return x.code === code; })[0] || null; };
    if (C.dep && C.dep.k === k) return cb(byCode(C.dep.code));
    var ll = k.split(','), la = +ll[0], lo = +ll[1];
    get('https://geo.api.gouv.fr/communes?lat=' + la + '&lon=' + lo + '&fields=codeDepartement&format=json', function (t) {
      var code = null; try { var r = JSON.parse(t || '[]'); code = r[0] && r[0].codeDepartement; } catch (e) { }
      if (code && byCode(code)) { C.dep = { k: k, code: code }; save(); return cb(byCode(code)); }
      var best = null, bd = 1e9;
      D2.forEach(function (x) { var dx = (x.lon - lo) * Math.cos(la * Math.PI / 180), dy = x.lat - la, v = dx * dx + dy * dy; if (v < bd) { bd = v; best = x; } });
      cb(best);
    });
  }
  function vigilance(force) {
    var el = $('stVig');
    if (!C.infos.vig) { el.hidden = true; return; }
    if (VIG && !force && Date.now() - VIG.at < 30 * 60000) return montreVig();
    dept(function (dp) { if (dp) vigDe(dp); });
  }
  function vigDe(dp) {
    get('https://feeds.meteoalarm.org/feeds/meteoalarm-legacy-atom-france', function (xml) {
      if (!xml) return;
      try {
        var doc = new DOMParser().parseFromString(xml, 'application/xml'), es = doc.getElementsByTagName('entry'), lv = 0, ph = {}, geo = 'FR' + ('000' + dp.code).slice(-3), dn = norm(dp.name);
        for (var i = 0; i < es.length; i++) {
          var e = es[i], txt = function (tag) { var x = e.getElementsByTagName(tag)[0]; return x ? x.textContent : ''; };
          var area = norm(txt('cap:areaDesc')), vals = [].map.call(e.getElementsByTagName('value'), function (v) { return v.textContent.trim(); });
          if (area !== dn && vals.indexOf(geo) < 0) continue;
          var exp = Date.parse(txt('cap:expires')); if (exp && exp < Date.now()) continue;
          var al = txt('cap:awareness_level') + ' ' + txt('title'), mm = /(\d)\s*;\s*(green|yellow|orange|red)/i.exec(al), l = mm ? +mm[1] : /red/i.test(al) ? 4 : /orange/i.test(al) ? 3 : /yellow/i.test(al) ? 2 : 1;
          if (l < 2) continue;
          var ev = norm(txt('cap:event') || txt('title')), nm = /thunder|orage/.test(ev) ? 'orages' : /wind|vent/.test(ev) ? 'vent violent' : /rain|pluie/.test(ev) ? 'pluie-inondation' : /flood|crue/.test(ev) ? 'crues' : /snow|ice|neige|verglas/.test(ev) ? 'neige-verglas' : /heat|canicule|high temp/.test(ev) ? 'canicule' : /cold|froid|low temp/.test(ev) ? 'grand froid' : /avalanche/.test(ev) ? 'avalanches' : /coast|vague|submersion/.test(ev) ? 'vagues-submersion' : 'météo';
          ph[nm] = Math.max(ph[nm] || 0, l); lv = Math.max(lv, l);
        }
        VIG = { at: Date.now(), lv: lv, dep: dp.name, list: Object.keys(ph).sort(function (a, b) { return ph[b] - ph[a]; }).map(function (k2) { return { 2: 'jaune', 3: 'orange', 4: 'rouge' }[ph[k2]] + ' ' + k2; }) };
        montreVig();
      } catch (e) { }
    });
  }
  function montreVig() {
    var el = $('stVig'); if (!VIG || VIG.lv < 2 || !C.infos.vig) { el.hidden = true; return; }
    el.className = VIG.lv >= 4 ? 'r' : VIG.lv === 3 ? 'o' : 'j'; el.hidden = false;
    el.textContent = '⚠ Vigilance ' + VIG.list.join(', ') + ' · ' + VIG.dep;
  }
  function actus(force) {
    var sec = $('stActS'); sec.hidden = true; return;   // remplacé par le bouton Actualités (l'appli s'ouvre)
    if (!C.infos.actu || !window.MAGActualites) { sec.hidden = true; return; }
    if (ACT && !force && Date.now() - ACT.at < 30 * 60000) return montreActus();
    get('https://www.franceinfo.fr/titres.rss', function (xml) {
      if (!xml) return;
      try {
        var doc = new DOMParser().parseFromString(xml, 'application/xml'), it = doc.getElementsByTagName('item'), l = [];
        for (var i = 0; i < it.length && l.length < 4; i++) { var t = it[i].getElementsByTagName('title')[0], ln = it[i].getElementsByTagName('link')[0]; if (t) l.push({ t: t.textContent.trim(), u: ln ? ln.textContent.trim() : '' }); }
        ACT = { at: Date.now(), l: l }; montreActus();
      } catch (e) { }
    });
  }
  function montreActus() {
    var sec = $('stActS'); if (!ACT || !ACT.l.length) { sec.hidden = true; return; }
    sec.hidden = false;
    $('stAct').innerHTML = ACT.l.map(function (x) { return '<div' + (x.u ? ' data-news="' + esc(x.u) + '"' : '') + ' style="cursor:pointer">' + esc(x.t) + '</div>'; }).join('');
  }

  /* ---------------- actions ---------------- */
  function trouverPiece(nom) { var n = norm(nom); return rooms().filter(function (r) { return norm(r.name) === n; })[0] || rooms().filter(function (r) { return norm(r.name).indexOf(n) >= 0; })[0]; }
  // volets d'une scène : « Tout ouvrir / fermer » (volets seulement, pas le store) + réglage appareil par appareil
  // (ouvrir, fermer ou position en %), l'appareil réglé à part n'est pas repris dans « tout »
  function voletsScene(glob, par) {
    par = par || {}; var out = [], g = { open: [], close: [] }, pre = Object.keys(par);
    if (glob === 'open' || glob === 'close') {
      if (!pre.length) out.push(['somfy_cmd', JSON.stringify({ u: 'all', a: glob })]);
      else devs().forEach(function (v) { if (v.k === 'volet' && pre.indexOf(v.u) < 0) g[glob].push(v.u); });
    }
    pre.forEach(function (u) { var x = par[u]; if (x === 'open' || x === 'close') g[x].push(u); else if (/^p:\d+$/.test(x)) out.push(['somfy_cmd', JSON.stringify({ u: [u], a: 'pos', p: +x.slice(2) })]); });
    ['open', 'close'].forEach(function (a) { if (g[a].length) out.unshift(['somfy_cmd', JSON.stringify({ u: g[a], a: a })]); });
    return out;
  }
  function lancerScene(s) {
    var n = 0;
    if (s.off) { call('hue_all_off'); n++; }
    Object.keys(s.pieces || {}).forEach(function (k) {
      var r = trouverPiece(k), v = s.pieces[k]; if (!r || v == null || v === '') return;
      if (+v > 0) call('hue_bri', r.id + ':' + Math.round(+v)); else call('hue_off', r.id);
      n++;
    });
    voletsScene(s.volets, s.devs).forEach(function (st) { call(st[0], st[1]); n++; });
    toast(n ? 'Scène « ' + s.nom + ' »' : 'Scène « ' + s.nom + ' » vide : règle-la avec ⚙');
    relire(2500); setTimeout(function () { rafraichir(true); }, 25000);
  }
  function volets(u, a, p) {
    if (!call('somfy_cmd', JSON.stringify({ u: u, a: a, p: p }))) return toast('Volets indisponibles');
    toast({ open: 'Ouverture…', close: 'Fermeture…', stop: 'Arrêt', my: 'Position favorite…', pos: 'Réglage à ' + p + ' %…' }[a]);
    relire(4500); setTimeout(function () { lastRefresh = 0; rafraichir(true); }, 25000);
  }

  /* ---------------- feuilles (pièce, volet, réglages) ---------------- */
  function ouvrirFeuille(h) { $('stSB').innerHTML = h; sheet.hidden = false; }
  function fermerFeuille() { sheet.hidden = true; $('stSB').innerHTML = ''; }
  sheet.addEventListener('click', function (e) { if (e.target === sheet) fermerFeuille(); });
  var BLANCS = [['Bougie', 500, '#ffb35c'], ['Chaud', 454, '#ffc98a'], ['Doux', 370, '#ffe0b5'], ['Neutre', 285, '#fff3e0'], ['Froid', 200, '#e6f0ff'], ['Jour', 153, '#d6e6ff']];
  var COULEURS = [['Rouge', '0.675,0.322', '#ff3b30'], ['Orange', '0.58,0.39', '#ff8c1a'], ['Jaune', '0.49,0.47', '#ffd60a'], ['Vert', '0.214,0.709', '#34c759'], ['Turquoise', '0.17,0.36', '#30d5c8'], ['Bleu', '0.153,0.048', '#2f6bff'], ['Violet', '0.25,0.1', '#a259ff'], ['Rose', '0.45,0.22', '#ff5fa8']];
  function feuillePiece(id) {
    var r = rooms().filter(function (x) { return x.id === id; })[0]; if (!r) return;
    var b = r.bri != null ? r.bri : 60;
    ouvrirFeuille('<h2>' + esc(r.name) + '</h2><div style="color:#9fb0bf">Luminosité <b id="stBv">' + b + ' %</b></div><input type="range" min="1" max="100" value="' + b + '" id="stBri" data-id="' + esc(r.id) + '">' +
      '<div class="st-chips"><button type="button" data-pb="' + esc(r.id) + '" data-v="20">20 %</button><button type="button" data-pb="' + esc(r.id) + '" data-v="50">50 %</button><button type="button" data-pb="' + esc(r.id) + '" data-v="100">100 %</button><button type="button" data-poff="' + esc(r.id) + '">Éteindre</button></div>' +
      (r.ct !== false ? '<div style="color:#9fb0bf;margin-top:8px">Blancs</div><div class="st-chips">' + BLANCS.map(function (w) { return '<button type="button" class="st-sw" data-ct="' + esc(r.id) + '" data-v="' + w[1] + '" style="--c:' + w[2] + '">' + w[0] + '</button>'; }).join('') + '</div>' : '') +
      (r.col !== false ? '<div style="color:#9fb0bf;margin-top:8px">Couleurs</div><div class="st-chips">' + COULEURS.map(function (w) { return '<button type="button" class="st-sw" data-xy="' + esc(r.id) + '" data-v="' + w[1] + '" style="--c:' + w[2] + '">' + w[0] + '</button>'; }).join('') + '</div>' : '') +
      (r.lamps && r.lamps.length ? '<div style="color:#9fb0bf;margin-top:8px">Lampes</div>' + r.lamps.map(function (l) { return '<div class="st-row"><span>' + esc(l.name) + '</span><input type="range" min="1" max="100" value="' + (l.bri != null ? l.bri : 60) + '" data-lb="' + esc(l.id) + '" style="width:40%;height:36px"><input type="checkbox" data-lo="' + esc(l.id) + '"' + (l.on ? ' checked' : '') + ' style="width:28px;height:28px" aria-label="Allumée"></div>'; }).join('') : '') +
      (r.scenes && r.scenes.length ? '<div style="color:#9fb0bf;margin-top:8px">Scènes Hue</div><div class="st-chips">' + r.scenes.map(function (s) { return '<button type="button" data-hs="' + esc(s.id) + '" data-room="' + esc(r.id) + '">' + esc(s.name) + '</button>'; }).join('') + '</div>' : '') +
      '<button type="button" class="st-ok" data-fermer="1">Fermer</button>');
  }
  function feuilleVolet(u) {
    var v = devs().filter(function (x) { return x.u === u; })[0]; if (!v) return;
    var p = v.pos != null ? v.pos : 50, e = esc(u);
    ouvrirFeuille('<h2>' + esc(v.n) + '</h2><div style="color:#9fb0bf">' + esc(posTxt(v) || 'Position inconnue') + '</div>' +
      (v.c && (v.c.setClosure || v.c.setDeployment) ? '<div style="color:#9fb0bf;margin-top:10px">Ouverture <b id="stPv">' + p + ' %</b></div><input type="range" min="0" max="100" step="5" value="' + p + '" id="stPos" data-u="' + e + '">' : '') +
      '<div class="st-chips">' + (v.c && v.c.my ? '<button type="button" data-vc="my" data-u="' + e + '">★ Position favorite</button>' : '') + '</div>' +
      '<button type="button" class="st-ok" data-fermer="1">Fermer</button>');
  }
  var OPTS = '<option value="">—</option><option value="0">Éteinte</option>' + [10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map(function (v) { return '<option value="' + v + '">' + v + ' %</option>'; }).join('');
  function feuilleReglages() {
    var noms = rooms().map(function (r) { return r.name; });
    C.scenes.forEach(function (s) { Object.keys(s.pieces || {}).forEach(function (k) { if (!noms.some(function (n) { return norm(n) === norm(k); }) && !trouverPiece(k)) noms.push(k); }); });
    var h = '<h2>Réglages de la Station</h2>' + connexionsHtml() + progsHtml();
    C.scenes.forEach(function (s, i) {
      h += '<div style="margin-top:16px;font-size:18px;color:#7cc4f5;display:flex;align-items:center;gap:8px"><span style="width:22px;height:22px;display:inline-flex">' + icone(s) + '</span>' +
        '<input data-snom="' + i + '" value="' + esc(s.nom) + '" maxlength="20" style="flex:1;font:inherit;font-size:18px;background:#1d2833;color:#e8eef3;border:0;border-radius:10px;padding:6px 10px">' +
        '<select data-sico="' + i + '">' + Object.keys(ICO_NOMS).map(function (k) { return '<option value="' + k + '"' + (icoDe(s) === k ? ' selected' : '') + '>' + ICO_NOMS[k] + '</option>'; }).join('') + '</select>' +
        '<button type="button" class="st-cxb" data-sdel="' + i + '" aria-label="Supprimer la scène">✕</button></div>';
      h += '<div class="st-row"><span>Volets</span><select data-sv="' + i + '"><option value="">Ne rien faire</option><option value="open"' + (s.volets === 'open' ? ' selected' : '') + '>Tout ouvrir</option><option value="close"' + (s.volets === 'close' ? ' selected' : '') + '>Tout fermer</option></select></div>';
      devs().forEach(function (v) { h += '<div class="st-row"><span>' + esc(v.n) + '</span><select data-sd="' + i + '" data-u="' + esc(v.u) + '">' + optsVolet(v, (s.devs || {})[v.u] || '') + '</select></div>'; });
      h += '<div class="st-row"><span>Éteindre toutes les lumières d\'abord</span><input type="checkbox" data-so="' + i + '"' + (s.off ? ' checked' : '') + ' style="width:26px;height:26px"></div>';
      noms.forEach(function (n) {
        var k = Object.keys(s.pieces || {}).filter(function (x) { return norm(x) === norm(n) || (trouverPiece(x) && norm(trouverPiece(x).name) === norm(n)); })[0], v = k != null ? String(s.pieces[k]) : '';
        h += '<div class="st-row"><span>' + esc(n) + '</span><select data-sp="' + i + '" data-n="' + esc(n) + '">' + OPTS.replace('value="' + v + '"', 'value="' + v + '" selected') + '</select></div>';
      });
    });
    h += '<button type="button" class="st-cxb" data-sadd="1" style="margin:12px 0 0">+ Ajouter une scène</button>';
    h += '<div style="margin-top:18px;font-size:18px;color:#7cc4f5">Affichage</div>' +
      '<div class="st-row"><span>Image de fond</span><select id="stFond"><option value="">Aucune</option><option value="aube"' + (C.fond === 'aube' ? ' selected' : '') + '>Aube bleue</option><option value="nuit"' + (C.fond === 'nuit' ? ' selected' : '') + '>Ciel de nuit</option><option value="photo"' + (C.fond === 'photo' ? ' selected' : '') + '>Ma photo</option></select></div>' +
      '<div class="st-row"><span>Ma photo de fond</span><button type="button" class="st-cxb" data-photo="1">' + (lsGet(KEY + '-photo', null) ? 'Changer la photo' : 'Choisir une photo') + '</button><input type="file" id="stPhoto" accept="image/*" hidden></div>' +
      reglagesPlusHtml() +
      '<div class="st-row"><span>Ville pour la météo</span><input id="stVille" value="' + esc(C.lieu && C.lieu.nom || '') + '" placeholder="Lamanon" style="background:#1d2833;color:#e8eef3;border:0;border-radius:10px;padding:8px;width:11em"></div>' +
      '<div class="st-row"><span>Prévisions heure par heure, vent, soleil</span><input type="checkbox" data-inf="prev"' + (C.infos.prev ? ' checked' : '') + ' style="width:26px;height:26px"></div>' +
      '<div class="st-row"><span>Qualité de l\'air, pollens, UV</span><input type="checkbox" data-inf="air"' + (C.infos.air ? ' checked' : '') + ' style="width:26px;height:26px"></div>' +
      '<div class="st-row"><span>Vigilance Météo (jaune, orange, rouge)</span><input type="checkbox" data-inf="vig"' + (C.infos.vig ? ' checked' : '') + ' style="width:26px;height:26px"></div>' +
      '<div class="st-row"><span>Bouton Clim (ouvre Panasonic Comfort Cloud)</span><input type="checkbox" data-inf="clim"' + (C.infos.clim ? ' checked' : '') + ' style="width:26px;height:26px"></div>' +
      '<div class="st-row"><span>Bouton Radio (ouvre l\'appli Radio)</span><input type="checkbox" data-inf="radio"' + (C.infos.radio ? ' checked' : '') + ' style="width:26px;height:26px"></div>' +
      '<div class="st-row"><span>Bouton Actualités (ouvre l\'appli)</span><input type="checkbox" data-inf="actu"' + (C.infos.actu ? ' checked' : '') + ' style="width:26px;height:26px"></div>' +
      '<div class="st-row"><span>Jauge de batterie (sous Actualités et Caméras)</span><input type="checkbox" data-inf="bat"' + (C.infos.bat ? ' checked' : '') + ' style="width:26px;height:26px"></div>' +
      '<div class="st-row"><span>Bouton Caméras</span><input type="checkbox" id="stOCam"' + (C.cams ? ' checked' : '') + ' style="width:26px;height:26px"></div>' +
      '<div class="st-row"><span>Agenda (7 prochains jours)</span><input type="checkbox" id="stOAg"' + (C.agenda ? ' checked' : '') + ' style="width:26px;height:26px"></div>' +
      '<div style="margin-top:18px;font-size:18px;color:#7cc4f5">Mise en veille</div>' +
      '<div class="st-row"><span>Quand</span><select id="stVQ"><option value="nuit"' + (C.veille.quand === 'nuit' ? ' selected' : '') + '>La nuit seulement</option><option value="toujours"' + (C.veille.quand === 'toujours' ? ' selected' : '') + '>Jour et nuit</option><option value="jamais"' + (C.veille.quand === 'jamais' ? ' selected' : '') + '>Jamais</option></select></div>' +
      '<div class="st-row"><span>Après</span><select id="stVD">' + [[30, '30 s'], [60, '1 min'], [120, '2 min'], [300, '5 min'], [600, '10 min'], [1800, '30 min']].map(function (x) { return '<option value="' + x[0] + '"' + (C.veille.delai === x[0] ? ' selected' : '') + '>' + x[1] + ' sans toucher</option>'; }).join('') + '</select></div>' +
      '<div class="st-row"><span>Luminosité en veille</span><select id="stVL">' + [[0.01, 'Au plus bas'], [0.03, 'Très sombre'], [0.1, 'Sombre'], [0.3, 'Moyenne']].map(function (x) { return '<option value="' + x[0] + '"' + (Math.abs(C.veille.lum - x[0]) < 0.005 ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></div>' +
      '<div class="st-row"><span>Écran de veille</span><select id="stVA"><option value="heure"' + (C.veille.aff === 'heure' ? ' selected' : '') + '>Heure et date</option><option value="meteo"' + (C.veille.aff === 'meteo' ? ' selected' : '') + '>Heure, date et météo</option><option value="photos"' + (C.veille.aff === 'photos' ? ' selected' : '') + '>Mes photos (cadre photo)</option><option value="noir"' + (C.veille.aff === 'noir' ? ' selected' : '') + '>Écran noir</option></select></div>' +
      '<div class="st-row"><span>Photos du cadre <small style="color:#9fb0bf" id="stPhN"></small></span><button type="button" class="st-cxb" data-phadd="1">Ajouter des photos</button><button type="button" class="st-cxb" data-phclr="1">Tout effacer</button><input type="file" id="stPhs" accept="image/*" multiple hidden></div>' +
      '<div class="st-row"><span>Horloge de nuit de</span><select id="stNDe">' + heures(C.nuitDe) + '</select><span style="flex:0">à</span><select id="stNA">' + heures(C.nuitA) + '</select></div>' +
      '<div class="st-row"><span>Ouvrir Majordome directement sur la Station (décoché : bouton ✕ pour revenir à Majordome complet)</span><input type="checkbox" id="stOAuto"' + (C.auto ? ' checked' : '') + ' style="width:26px;height:26px"></div>' +
      '<button type="button" class="st-ok" data-enreg="1">Enregistrer</button>';
    ouvrirFeuille(h);
  }
  function heures(v) { var h = '<option value="-1"' + (v === -1 ? ' selected' : '') + '>jamais</option>'; for (var i = 0; i < 24; i++) h += '<option value="' + i + '"' + (+v === i ? ' selected' : '') + '>' + i + ' h</option>'; return h; }
  function confirmeSuppr(s) { return C.scenes.length > 1 || (toast('Garde au moins une scène'), false); }
  // relit les réglages des scènes affichés (nom, icône, volets, pièces) sans fermer la feuille
  function collecter() {
    var sb = $('stSB'); if (!sb.querySelector('[data-enreg]')) return;
    C.scenes.forEach(function (s, i) {
      var sn = sb.querySelector('[data-snom="' + i + '"]'), si = sb.querySelector('[data-sico="' + i + '"]');
      if (sn && sn.value.trim()) s.nom = sn.value.trim().slice(0, 20); if (si) s.ico = si.value;
      var sv = sb.querySelector('[data-sv="' + i + '"]'), so = sb.querySelector('[data-so="' + i + '"]'); if (!sv) return;
      s.volets = sv.value; s.off = !!(so && so.checked); s.pieces = {};
      [].forEach.call(sb.querySelectorAll('[data-sp="' + i + '"]'), function (el) { if (el.value !== '') s.pieces[el.dataset.n] = +el.value; });
      var sd = sb.querySelectorAll('[data-sd="' + i + '"]'); if (sd.length) { s.devs = {}; [].forEach.call(sd, function (el) { if (el.value) s.devs[el.dataset.u] = el.value; }); }
    });
  }
  function enregistrer() {
    var sb = $('stSB'); if (!sb.querySelector('[data-enreg]')) return;
    collecter(); dessinerScenes();
    if (0) C.scenes.forEach(function (s, i) {
      var sv = sb.querySelector('[data-sv="' + i + '"]'), so = sb.querySelector('[data-so="' + i + '"]');
      s.volets = sv ? sv.value : ''; s.off = !!(so && so.checked); s.pieces = {};
      [].forEach.call(sb.querySelectorAll('[data-sp="' + i + '"]'), function (el) { if (el.value !== '') s.pieces[el.dataset.n] = +el.value; });
    });
    [].forEach.call(sb.querySelectorAll('[data-inf]'), function (el) { C.infos[el.dataset.inf] = el.checked; });
    C.fond = $('stFond').value; appliquerFond();
    C.cams = $('stOCam').checked; C.agenda = $('stOAg').checked; C.auto = $('stOAuto').checked;
    C.nuitDe = +$('stNDe').value; C.nuitA = +$('stNA').value;
    C.veille = { quand: $('stVQ').value, delai: +$('stVD').value, lum: +$('stVL').value, aff: $('stVA').value };
    enregPlus();
    var v = ($('stVille').value || '').trim();
    if (v && (!C.lieu || C.lieu.nom !== v)) fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=fr&format=json&name=' + encodeURIComponent(v)).then(function (r) { return r.json(); }).then(function (d) {
      var x = d && d.results && d.results[0]; if (!x) return toast('Ville « ' + v + ' » introuvable');
      C.lieu = { lat: +x.latitude.toFixed(2), lon: +x.longitude.toFixed(2), nom: x.name }; save(); meteo();
    }).catch(function () { toast('Météo : pas de connexion'); });
    save(); syncProg(); fermerFeuille(); dessiner(); dessinerAgenda(); infos(); vigilance(true); actus(true); toast('Réglages enregistrés');
  }

  /* ---------------- Programmes : heures et jours (ex. du lundi au vendredi, 8 h, ouvrir tous les volets) ----------------
     Gardés ici (C.progs) et transmis à la partie Android de Majordome (alarmes) : ils tournent même Station fermée,
     tablette allumée et sur le Wi-Fi de la maison. Les scènes sont traduites en commandes à chaque enregistrement. */
  var JC = ['', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  function joursTxt(j) {
    j = (j || []).slice().sort(); var k = j.join(',');
    return k === '1,2,3,4,5,6,7' ? 'Tous les jours' : k === '1,2,3,4,5' ? 'Lun–Ven' : k === '6,7' ? 'Week-end' : j.map(function (x) { return JC[x]; }).join(', ') || 'aucun jour';
  }
  function momentTxt(p) { return p.sol ? (p.sol === 'lever' ? 'Lever du soleil' : 'Coucher du soleil') + (p.dec ? (p.dec > 0 ? ' + ' : ' − ') + Math.abs(p.dec) + ' min' : '') : pad(p.h) + ':' + pad(p.m); }
  function actions() {
    var l = [['vopen', 'Ouvrir tous les volets'], ['vclose', 'Fermer tous les volets'], ['off', 'Éteindre toutes les lumières']];
    C.scenes.forEach(function (s) { l.push(['scene:' + s.id, 'Scène ' + s.nom]); });
    devs().forEach(function (v) { l.push(['v1:open:' + v.u, 'Ouvrir ' + v.n]); l.push(['v1:close:' + v.u, 'Fermer ' + v.n]); });
    return l;
  }
  function progTxt(p) {
    if (p.mode !== 'multi') return actTxt(p.act);
    var o = [], f = [], l = [];
    var po = []; Object.keys(p.vol || {}).forEach(function (u) { var v = devs().filter(function (d) { return d.u === u; })[0], n = v ? v.n : 'volet', x = p.vol[u]; if (x === 'open') o.push(n); else if (x === 'close') f.push(n); else po.push(n + ' ' + x.slice(2) + ' %'); }); if (po.length) l.unshift(po.join(', '));
    Object.keys(p.lum || {}).forEach(function (k) { l.push(k + (+p.lum[k] > 0 ? ' ' + p.lum[k] + ' %' : ' éteinte')); });
    return [o.length ? 'Ouvrir ' + o.join(', ') : '', f.length ? 'Fermer ' + f.join(', ') : '', l.join(', ')].filter(Boolean).join(' · ') || 'Rien de choisi';
  }
  function actTxt(a) { var x = actions().filter(function (y) { return y[0] === a; })[0]; return x ? x[1] : a.indexOf('v1:') === 0 ? (a.split(':')[1] === 'open' ? 'Ouvrir un volet' : 'Fermer un volet') : a; }
  function compile(p) {
    var a = p.act || '', st = [];
    if (p.mode === 'multi') {
      var grp = { open: [], close: [] };
      Object.keys(p.vol || {}).forEach(function (u) { if (grp[p.vol[u]]) grp[p.vol[u]].push(u); else if (/^p:\d+$/.test(p.vol[u])) st.push(['somfy_cmd', JSON.stringify({ u: [u], a: 'pos', p: +p.vol[u].slice(2) })]); });
      Object.keys(p.lum || {}).forEach(function (k) { var r = trouverPiece(k), v = p.lum[k]; if (!r || v == null || v === '') return; st.push(+v > 0 ? ['hue_bri', r.id + ':' + Math.round(+v)] : ['hue_off', r.id]); });
      ['open', 'close'].forEach(function (x) { if (grp[x].length) st.push(['somfy_cmd', JSON.stringify({ u: grp[x], a: x })]); });
      return st;
    }
    if (a === 'vopen' || a === 'vclose') st.push(['somfy_cmd', JSON.stringify({ u: 'all', a: a === 'vopen' ? 'open' : 'close' })]);
    else if (a === 'off') st.push(['hue_all_off', '']);
    else if (a.indexOf('v1:') === 0) { var q = a.split(':'), u = q.slice(2).join(':'); st.push(['somfy_cmd', JSON.stringify({ u: [u], a: q[1] })]); }
    else if (a.indexOf('scene:') === 0) {
      var s = C.scenes.filter(function (x) { return x.id === a.slice(6); })[0];
      if (s) {
        if (s.off) st.push(['hue_all_off', '']);
        Object.keys(s.pieces || {}).forEach(function (k) { var r = trouverPiece(k), v = s.pieces[k]; if (!r || v == null || v === '') return; st.push(+v > 0 ? ['hue_bri', r.id + ':' + Math.round(+v)] : ['hue_off', r.id]); });
        voletsScene(s.volets, s.devs).forEach(function (x) { st.push(x); });
      }
    }
    return st;
  }
  function syncProg() {
    if (!B.stationProg) return;
    var m = lsGet(KEY + '-meteo', null), k = C.lieu ? [C.lieu.lat, C.lieu.lon] : m && m.k ? m.k.split(',').map(Number) : [0, 0];
    try { B.stationProg(JSON.stringify({ lat: +k[0] || 0, lon: +k[1] || 0, list: C.progs.map(function (p) { return { id: p.id, on: p.on !== false, h: p.h, m: p.m, sol: p.sol || '', dec: p.dec || 0, jours: p.jours, cond: p.cond || '', nom: progTxt(p), steps: compile(p) }; }) })); } catch (e) { }
  }
  function progsHtml() {
    var nx = {}; try { nx = JSON.parse(B.stationProgNext ? B.stationProgNext() : '{}') || {}; } catch (e) { }
    var o = '<div id="stPg"><div style="margin-top:18px;font-size:18px;color:#7cc4f5">Programmes (heures et jours)</div>';
    if (!B.stationProg) return o + '<div style="color:#9fb0bf">Disponible dans l\'appli Majordome sur Android.</div></div>';
    C.progs.forEach(function (p, i) {
      var n = nx[p.id], d = n ? new Date(n) : null;
      o += '<div class="st-row"><span><b>' + esc(joursTxt(p.jours)) + ' · ' + esc(momentTxt(p)) + '</b><br><small style="color:#9fb0bf">' + esc(progTxt(p)) + (p.cond ? ' · ' + { soleil: 's\'il fait beau', sec: 's\'il ne pleut pas', vent: 'si peu de vent', soleilvent: 's\'il fait beau sans vent fort' }[p.cond] : '') + (p.on !== false && d ? ' · prochain : ' + JOURS[d.getDay()].slice(0, 3) + '. ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) : p.on === false ? ' · en pause' : '') + '</small></span>' +
        '<input type="checkbox" data-pon="' + i + '"' + (p.on !== false ? ' checked' : '') + ' style="width:26px;height:26px" aria-label="Actif">' +
        '<button type="button" class="st-cxb" data-ptest="' + i + '">Essayer</button><button type="button" class="st-cxb" data-pedit="' + i + '">Modifier</button><button type="button" class="st-cxb" data-pdel="' + i + '" aria-label="Supprimer">✕</button></div>';
    });
    return o + '<button type="button" class="st-cxb" data-padd="1" style="margin:8px 0 0">+ Ajouter un programme</button></div>';
  }
  function majProgs() { var el = $('stPg'); if (el) el.outerHTML = progsHtml(); }
  function feuilleProg(i) {
    var p = i >= 0 ? C.progs[i] : { h: 8, m: 0, sol: '', dec: 0, jours: [1, 2, 3, 4, 5], act: 'vopen', on: true };
    var js = '';
    for (var d = 1; d <= 7; d++) js += '<button type="button" class="st-pj' + (p.jours.indexOf(d) >= 0 ? ' on' : '') + '" data-pj="' + d + '">' + JC[d] + '</button>';
    var h = '<h2>' + (i >= 0 ? 'Modifier le programme' : 'Nouveau programme') + '</h2>' +
      '<div class="st-row"><span>Moment</span><select id="stPSol"><option value=""' + (!p.sol ? ' selected' : '') + '>À une heure</option><option value="lever"' + (p.sol === 'lever' ? ' selected' : '') + '>Lever du soleil</option><option value="coucher"' + (p.sol === 'coucher' ? ' selected' : '') + '>Coucher du soleil</option></select></div>' +
      '<div class="st-row" id="stPHeure"' + (p.sol ? ' hidden' : '') + '><span>Heure</span><input type="time" id="stPH" value="' + pad(p.h) + ':' + pad(p.m) + '" style="font:inherit;font-size:20px;background:#1d2833;color:#e8eef3;border:0;border-radius:10px;padding:8px"></div>' +
      '<div class="st-row" id="stPDec"' + (p.sol ? '' : ' hidden') + '><span>Décalage</span><select id="stPD">' + [-60, -45, -30, -15, 0, 15, 30, 45, 60].map(function (v) { return '<option value="' + v + '"' + ((p.dec || 0) === v ? ' selected' : '') + '>' + (v === 0 ? 'à l\'heure exacte' : (v > 0 ? v + ' min après' : -v + ' min avant')) + '</option>'; }).join('') + '</select></div>' +
      '<div style="color:#9fb0bf;margin-top:12px">Jours</div><div class="st-chips">' + js + '</div>' +
      '<div class="st-chips" style="margin-top:0"><button type="button" data-pjp="1,2,3,4,5">Lun–Ven</button><button type="button" data-pjp="6,7">Week-end</button><button type="button" data-pjp="1,2,3,4,5,6,7">Tous les jours</button></div>' +
      '<div class="st-row"><span>Condition</span><select id="stPC">' + [['', 'Toujours'], ['soleil', 'S\'il fait beau (peu de nuages, pas de pluie)'], ['sec', 'S\'il ne pleut pas'], ['vent', 'Si le vent est faible (rafales < 35 km/h)'], ['soleilvent', 'S\'il fait beau et sans vent fort']].map(function (x) { return '<option value="' + x[0] + '"' + ((p.cond || '') === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></div>' +
      '<div class="st-row"><span>Type</span><select id="stPM"><option value=""' + (p.mode !== 'multi' ? ' selected' : '') + '>Une action (ou une scène)</option><option value="multi"' + (p.mode === 'multi' ? ' selected' : '') + '>Choix multiple (volets et lumières)</option></select></div>' +
      '<div class="st-row" id="stPAr"' + (p.mode === 'multi' ? ' hidden' : '') + '><span>Action</span><select id="stPA">' + actions().map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === p.act ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select></div>' +
      '<div id="stPMul"' + (p.mode === 'multi' ? '' : ' hidden') + '>' + multiHtml(p) + '</div>' +
      '<input type="hidden" id="stPI" value="' + i + '">' +
      '<button type="button" class="st-ok" data-psave="1">Enregistrer le programme</button><button type="button" class="st-ok" data-pback="1" style="background:#1d2833;margin-top:8px">Retour aux réglages</button>';
    ouvrirFeuille(h);
  }
  function optsVolet(v, c) {
    var banne = /Awning|Pergola/.test(v.ui || '') || v.k === 'banne', h = '<option value="">—</option><option value="open"' + (c === 'open' ? ' selected' : '') + '>' + (banne ? 'Sortir' : 'Ouvrir') + '</option><option value="close"' + (c === 'close' ? ' selected' : '') + '>' + (banne ? 'Rentrer' : 'Fermer') + '</option>';
    if (v.c && (v.c.setClosure || v.c.setDeployment)) [10, 20, 30, 40, 50, 60, 70, 80, 90].forEach(function (x) { h += '<option value="p:' + x + '"' + (c === 'p:' + x ? ' selected' : '') + '>' + (banne ? 'Sorti à ' : 'Ouvert à ') + x + ' %</option>'; });
    return h;
  }
  function multiHtml(p) {
    var h = '<div style="color:#9fb0bf;margin-top:12px">Volets</div>', vs = devs(), rs = rooms();
    if (!vs.length) h += '<div style="color:#9fb0bf;font-size:15px">Aucun volet lu pour l\'instant.</div>';
    vs.forEach(function (v) { var c = (p.vol || {})[v.u] || ''; h += '<div class="st-row"><span>' + esc(v.n) + '</span><select data-mv="' + esc(v.u) + '">' + optsVolet(v, c) + '</select></div>'; });
    h += '<div style="color:#9fb0bf;margin-top:12px">Lumières</div>';
    if (!rs.length) h += '<div style="color:#9fb0bf;font-size:15px">Aucune pièce lue pour l\'instant.</div>';
    rs.forEach(function (r) { var c = (p.lum || {})[r.name], v = c == null ? '' : String(c); h += '<div class="st-row"><span>' + esc(r.name) + '</span><select data-ml="' + esc(r.name) + '">' + OPTS.replace('value="' + v + '"', 'value="' + v + '" selected') + '</select></div>'; });
    return h;
  }
  function enregProg() {
    var sb = $('stSB'), i = +$('stPI').value, jours = [].filter.call(sb.querySelectorAll('[data-pj]'), function (b) { return b.classList.contains('on'); }).map(function (b) { return +b.dataset.pj; });
    if (!jours.length) return toast('Choisis au moins un jour');
    var sol = $('stPSol').value, hm = ($('stPH').value || '08:00').split(':');
    var p = { id: i >= 0 ? C.progs[i].id : 'p' + Date.now().toString(36), on: i >= 0 ? C.progs[i].on !== false : true, h: +hm[0] || 0, m: +hm[1] || 0, sol: sol, dec: sol ? +$('stPD').value : 0, jours: jours, act: $('stPA').value, cond: $('stPC').value };
    if ($('stPM').value === 'multi') {
      p.mode = 'multi'; p.vol = {}; p.lum = {};
      [].forEach.call(sb.querySelectorAll('[data-mv]'), function (el) { if (el.value) p.vol[el.dataset.mv] = el.value; });
      [].forEach.call(sb.querySelectorAll('[data-ml]'), function (el) { if (el.value !== '') p.lum[el.dataset.ml] = +el.value; });
      if (!Object.keys(p.vol).length && !Object.keys(p.lum).length) return toast('Choisis au moins un volet ou une lumière');
    }
    if (i >= 0) C.progs[i] = p; else C.progs.push(p);
    save(); syncProg(); toast('Programme enregistré'); feuilleReglages();
  }

  /* ---------------- Connexions : pont Philips Hue et boîtier Somfy TaHoma (sans passer par Majordome complet) ----------------
     Pont Hue : recherche sur le Wi-Fi (puis par le service de Philips), jumelage en appuyant sur le bouton du pont.
     TaHoma : recherche du boîtier (adresse et code PIN), jeton du mode développeur créé dans l'appli TaHoma by Somfy.
     Les clés restent dans la partie Android (fichiers privés), jamais dans la page. Réponses par window.majordomeEvent. */
  function info(f) { try { return JSON.parse(B[f]() || '{}') || {}; } catch (e) { return {}; } }
  var CX = { hue: [], somfy: [], hueMsg: '', sfMsg: '', tuMsg: '', tuQr: '' };
  // QR code de connexion Smart Life (qrcode.js), en image PNG ou JPEG
  function qrImage(txt, jpeg) {
    if (!window.qrcode) return '';
    var q = qrcode(0, 'M'); q.addData(txt); q.make();
    var n = q.getModuleCount(), px = 8, m = 4, cv = document.createElement('canvas'); cv.width = cv.height = (n + m * 2) * px;
    var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = '#000';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect((c + m) * px, (r + m) * px, px, px);
    return cv.toDataURL(jpeg ? 'image/jpeg' : 'image/png', 0.95);
  }
  function connexionsHtml() {
    var h = info('hueInfo'), s = info('somfyInfo'), o = '<div id="stCx"><div style="margin-top:4px;font-size:18px;color:#7cc4f5">Connexions</div>';
    o += '<div class="st-row"><span><b>Philips Hue</b><br><small style="color:#9fb0bf">' + (h.paired ? 'Jumelé : ' + esc(h.name || 'pont') + ' (' + esc(h.ip) + ')' : 'Pas encore jumelé') + '</small></span>' +
      '<button type="button" class="st-cxb" data-cx="hue-cherche">' + (h.paired ? 'Rechercher à nouveau' : 'Rechercher le pont') + '</button>' + (h.paired ? '<button type="button" class="st-cxb" data-cx="hue-oubli">Oublier</button>' : '') + '</div>';
    if (CX.hueMsg) o += '<div style="color:#f5b83d;padding:6px 0">' + esc(CX.hueMsg) + '</div>';
    CX.hue.forEach(function (p) { o += '<div class="st-row"><span>Pont ' + esc(p.name || '') + ' · ' + esc(p.ip) + '</span><button type="button" class="st-cxb" data-cx="hue-pair" data-ip="' + esc(p.ip) + '">Jumeler</button></div>'; });
    o += '<div class="st-row"><span><b>Somfy TaHoma</b><br><small style="color:#9fb0bf">' + (s.set ? 'Connecté : ' + esc(s.ip) + ' (PIN ' + esc(s.pin) + ')' : 'Pas encore connecté') + '</small></span>' +
      '<button type="button" class="st-cxb" data-cx="sf-cherche">Rechercher le boîtier</button>' + (s.set ? '<button type="button" class="st-cxb" data-cx="sf-oubli">Oublier</button>' : '') + '</div>';
    if (CX.sfMsg) o += '<div style="color:#f5b83d;padding:6px 0">' + esc(CX.sfMsg) + '</div>';
    var b0 = CX.somfy[0] || (s.set ? { ip: s.ip, port: s.port, pin: s.pin } : null);
    if (b0 || CX.somfy.length) {
      o += '<div style="color:#9fb0bf;font-size:15px;margin:6px 0">Dans l\'appli <b>TaHoma by Somfy</b> : Paramètres de la box, touche 7 fois le code PIN, Mode développeur, Générer un jeton, puis colle-le ici.</div>' +
        '<div class="st-row"><span>Adresse</span><input id="stSfIp" value="' + esc(b0 ? b0.ip : '') + '" style="font:inherit;background:#1d2833;color:#e8eef3;border:0;border-radius:10px;padding:8px;width:11em"></div>' +
        '<div class="st-row"><span>Code PIN</span><input id="stSfPin" value="' + esc(b0 ? b0.pin : '') + '" style="font:inherit;background:#1d2833;color:#e8eef3;border:0;border-radius:10px;padding:8px;width:11em"></div>' +
        '<div class="st-row"><span>Jeton' + (s.set ? ' (vide = garder l\'actuel)' : '') + '</span><input id="stSfTok" type="password" autocomplete="off" style="font:inherit;background:#1d2833;color:#e8eef3;border:0;border-radius:10px;padding:8px;width:11em"></div>' +
        '<input type="hidden" id="stSfPort" value="' + esc(b0 && b0.port ? b0.port : 8443) + '"><button type="button" class="st-ok" data-cx="sf-connecte" style="margin-top:8px">Connecter le boîtier</button>';
    }
    // prises Wi-Fi Smart Life / Tuya (Antela…) : clés lues une fois sur le compte développeur Tuya, puis commande directe sur le Wi-Fi
    if (!B.tuyaInfo) return o + '</div>';   // PC : pas de prises Wi-Fi
    var tu = info('tuyaInfo'), td = tu.devs || [], tc = tu.cloud || {}, inp = 'font:inherit;background:#1d2833;color:#e8eef3;border:0;border-radius:10px;padding:8px;width:11em';
    o += '<div class="st-row" style="margin-top:14px"><span><b>Prises Smart Life (Antela…)</b><br><small style="color:#9fb0bf">' + (td.length ? td.length + ' prise' + (td.length > 1 ? 's' : '') + ' · commandées sur le Wi-Fi de la maison' : 'Pas encore ajoutées') + '</small></span>' +
      (td.length ? '<button type="button" class="st-cxb" data-cx="tu-cherche">Chercher sur le Wi-Fi</button><button type="button" class="st-cxb" data-cx="tu-oubli">Oublier</button>' : '') + '</div>';
    if (CX.tuMsg) o += '<div style="color:#f5b83d;padding:6px 0">' + esc(CX.tuMsg) + '</div>';
    td.forEach(function (p) {
      o += '<div class="st-row"><span>' + esc(p.n) + (p.key ? '' : ' <small style="color:#f5b83d">(clé manquante)</small>') + '<br><small style="color:#9fb0bf">' + (p.ip ? 'adresse ' + esc(p.ip) + (p.v ? ' · protocole ' + esc(p.v) : '') : 'adresse inconnue') + '</small></span>' +
        '<input data-tuip="' + esc(p.id) + '" value="' + esc(p.ip || '') + '" placeholder="192.168.1.x" style="' + inp + ';width:9em"><button type="button" class="st-cxb" data-cx="tu-ip" data-ip="' + esc(p.id) + '">OK</button></div>';
    });
    // méthode simple : l'appli Smart Life, par QR code (une seule fois)
    if (B.tuyaSlStart) {
      o += '<details' + (td.length && !CX.tuQr ? '' : ' open') + ' style="margin-top:6px"><summary style="color:#7cc4f5;padding:6px 0">' + (td.length ? 'Importer à nouveau avec l\'appli Smart Life' : 'Ajouter les prises avec l\'appli Smart Life (une seule fois)') + '</summary>';
      if (CX.tuQr) {
        o += '<div style="text-align:center;margin:8px 0"><img src="' + qrImage(CX.tuQr) + '" alt="QR code de connexion Smart Life" style="width:240px;height:240px;border-radius:10px;image-rendering:pixelated"></div>' +
          '<div style="color:#9fb0bf;font-size:15px;margin:6px 0;line-height:1.45">Dans <b>Smart Life</b> : touche <b>+</b> en haut à droite › <b>Scanner</b>, vise ce QR code, puis confirme la connexion. ' +
          'Sur ce même téléphone : enregistre le QR code dans la galerie, puis dans l\'écran Scanner de Smart Life, choisis l\'image (icône Album). Il reste valable 3 minutes.</div>' +
          '<button type="button" class="st-cxb" data-cx="tu-slsave">Enregistrer dans la galerie</button><button type="button" class="st-cxb" data-cx="tu-slstop">Annuler</button>';
      } else {
        o += '<div style="color:#9fb0bf;font-size:15px;margin:6px 0;line-height:1.45">Dans <b>Smart Life</b> : <b>Moi</b> › roue dentée <b>Paramètres</b> › <b>Compte et sécurité</b> › <b>Code utilisateur</b>. Recopie-le ici : un QR code s\'affiche, à scanner avec Smart Life. ' +
          'Les clés des prises sont lues une fois, puis Majordome se déconnecte : ensuite tout passe par le Wi-Fi, sans Internet.</div>' +
          '<div class="st-row"><span>Code utilisateur</span><input id="stTuUc" autocomplete="off" autocapitalize="off" spellcheck="false" style="' + inp + '"></div>' +
          '<button type="button" class="st-ok" data-cx="tu-sl" style="margin-top:8px">Afficher le QR code</button>';
      }
      o += '</details>';
    }
    o += '<details' + (td.length || B.tuyaSlStart ? '' : ' open') + ' style="margin-top:6px"><summary style="color:#7cc4f5;padding:6px 0">' + (B.tuyaSlStart ? 'Autre méthode : compte développeur Tuya' : td.length ? 'Importer à nouveau depuis le compte Tuya' : 'Ajouter les prises (une seule fois)') + '</summary>' +
      '<div style="color:#9fb0bf;font-size:15px;margin:6px 0;line-height:1.45">Sur <b>platform.tuya.com</b> (compte gratuit) : Cloud › Development › Create Cloud Project, méthode « Smart Home », centre de données « Central Europe ». ' +
      'Dans le projet : Devices › Link App Account › Add App Account, puis scanne le QR code avec l\'appli Smart Life (Moi › icône en haut à droite). ' +
      'Recopie ici l\'Access ID et l\'Access Secret de l\'onglet Overview. Les clés des prises sont lues une fois ; ensuite tout passe par le Wi-Fi, sans Internet.</div>' +
      '<div class="st-row"><span>Access ID</span><input id="stTuId" value="' + esc(tc.id || '') + '" autocomplete="off" style="' + inp + '"></div>' +
      '<div class="st-row"><span>Access Secret' + (tc.id ? ' (vide = garder)' : '') + '</span><input id="stTuSec" type="password" autocomplete="off" style="' + inp + '"></div>' +
      '<div class="st-row"><span>Centre de données</span><select id="stTuReg">' + [['eu', 'Central Europe (France)'], ['weu', 'Western Europe'], ['us', 'Amérique'], ['in', 'Inde'], ['cn', 'Chine']].map(function (r) { return '<option value="' + r[0] + '"' + ((tc.region || 'eu') === r[0] ? ' selected' : '') + '>' + r[1] + '</option>'; }).join('') + '</select></div>' +
      '<button type="button" class="st-ok" data-cx="tu-import" style="margin-top:8px">Importer mes prises</button></details>';
    return o + '</div>';
  }
  function majCx() { var el = $('stCx'); if (el) el.outerHTML = connexionsHtml(); }
  function connexion(k, ip) {
    if (k === 'tu-import') {
      var tid = ($('stTuId').value || '').trim(), tsec = ($('stTuSec').value || '').trim();
      if (!tid) { CX.tuMsg = 'Recopie l\'Access ID du projet Tuya'; return majCx(); }
      if (!tsec && !(info('tuyaInfo').cloud || {}).id) { CX.tuMsg = 'Recopie aussi l\'Access Secret'; return majCx(); }
      CX.tuMsg = 'Lecture des prises sur le compte Tuya, puis recherche sur le Wi-Fi… (environ 15 s)'; majCx();
      try { B.tuyaImport(tid, tsec, $('stTuReg').value); } catch (e) { CX.tuMsg = 'Fonction absente : installe la dernière version de Majordome'; majCx(); }
      return;
    }
    if (k === 'tu-sl') {
      var uc = (($('stTuUc') || {}).value || '').trim();
      if (!/^[A-Za-z0-9]{4,40}$/.test(uc)) { CX.tuMsg = 'Recopie le code utilisateur affiché dans Smart Life'; return majCx(); }
      CX.tuMsg = 'Connexion à Smart Life…'; majCx();
      try { B.tuyaSlStart(uc); } catch (e) { CX.tuMsg = 'Fonction absente : installe la dernière version de Majordome'; majCx(); }
      return;
    }
    if (k === 'tu-slstop') { try { B.tuyaSlStop(); } catch (e) { } CX.tuQr = ''; CX.tuMsg = 'Connexion annulée'; majCx(); return; }
    if (k === 'tu-slsave') {
      var jp = qrImage(CX.tuQr, true);
      if (!jp || !B.oeilSave) { CX.tuMsg = 'Enregistrement impossible sur cet appareil'; return majCx(); }
      try { B.oeilSave('tuyaqr', jp.split(',')[1], 'QR Smart Life.jpg'); CX.tuMsg = 'QR code enregistré dans la galerie (Images › Majordome) : ouvre Smart Life › + › Scanner › Album'; } catch (e) { CX.tuMsg = 'Enregistrement impossible'; }
      majCx(); return;
    }
    if (k === 'tu-cherche') { CX.tuMsg = 'Recherche des prises sur le Wi-Fi…'; majCx(); call('tuya_refresh', 'cherche'); return; }
    if (k === 'tu-oubli') { try { B.tuyaForget(); } catch (e) { } CX.tuMsg = 'Prises oubliées'; majCx(); lire(); dessiner(); return; }
    if (k === 'tu-ip') { var el = $('stSB').querySelector('[data-tuip="' + (window.CSS && CSS.escape ? CSS.escape(ip) : ip) + '"]'); CX.tuMsg = 'Essai de la prise…'; majCx(); try { B.tuyaIp(ip, el ? el.value.trim() : ''); } catch (e) { } return; }
    if (k === 'hue-cherche') { CX.hue = []; CX.hueMsg = 'Recherche du pont sur le Wi-Fi…'; majCx(); try { B.hueDiscover(false); } catch (e) { } return; }
    if (k === 'hue-pair') { CX.hueMsg = 'Appuie sur le gros bouton rond du pont Hue…'; majCx(); try { B.huePair(ip); } catch (e) { } return; }
    if (k === 'hue-oubli') { try { B.hueForget(); } catch (e) { } CX.hueMsg = 'Pont oublié'; majCx(); lire(); dessiner(); return; }
    if (k === 'sf-cherche') { CX.somfy = []; CX.sfMsg = 'Recherche du boîtier sur le Wi-Fi…'; majCx(); try { B.somfyDiscover(); } catch (e) { } return; }
    if (k === 'sf-oubli') { try { B.somfyForget(); } catch (e) { } call('somfy_refresh'); CX.somfy = []; CX.sfMsg = 'Boîtier oublié'; majCx(); relire(1500); return; }
    if (k === 'sf-connecte') {
      var ipv = ($('stSfIp').value || '').trim(), pin = ($('stSfPin').value || '').trim(), tok = ($('stSfTok').value || '').trim(), port = +$('stSfPort').value || 8443;
      if (!ipv || !pin) { CX.sfMsg = 'Adresse et code PIN nécessaires : touche « Rechercher le boîtier »'; return majCx(); }
      if (!tok && !info('somfyInfo').set) { CX.sfMsg = 'Colle le jeton créé dans l\'appli TaHoma by Somfy'; return majCx(); }
      CX.sfMsg = 'Connexion au boîtier…'; majCx();
      try { B.somfySet(ipv, port, pin, tok); } catch (e) { }
    }
  }
  var hueDejaCloud = false;
  window.majordomeEvent = function (type, json) {
    var o = {}; try { o = JSON.parse(json) || {}; } catch (e) { }
    if (type === 'hue') {
      if (o.op === 'discover') {
        (o.list || []).forEach(function (p) { if (p && p.ip && !CX.hue.some(function (x) { return x.ip === p.ip; })) CX.hue.push(p); });
        if (!CX.hue.length && !hueDejaCloud) { hueDejaCloud = true; CX.hueMsg = 'Pas trouvé sur le Wi-Fi, recherche par Philips…'; try { B.hueDiscover(true); } catch (e) { } }
        else CX.hueMsg = CX.hue.length ? 'Pont trouvé : touche « Jumeler »' : 'Aucun pont trouvé' + (o.err ? ' (' + o.err + ')' : '') + '. Vérifie que la tablette est sur le Wi-Fi de la maison.';
        if (CX.hue.length) hueDejaCloud = false;
        majCx();
      } else if (o.op === 'pair') {
        if (o.state === 'wait') CX.hueMsg = 'Appuie sur le gros bouton rond du pont Hue… (' + (o.left || '') + ' s)';
        else if (o.state === 'ok') { CX.hueMsg = 'Pont jumelé'; CX.hue = []; toast('Pont Hue jumelé'); rafraichir(true); }
        else CX.hueMsg = 'Jumelage refusé' + (o.msg ? ' : ' + o.msg : '') + '. Réessaie en appuyant sur le bouton du pont.';
        majCx();
      }
    } else if (type === 'tuya') {
      if (o.op === 'sl') {
        if (o.st === 'qr') { CX.tuQr = o.qr || ''; CX.tuMsg = 'Scanne le QR code avec l\'appli Smart Life'; }
        else if (o.st === 'lecture') { CX.tuQr = ''; CX.tuMsg = 'Connexion acceptée : lecture des prises, puis recherche sur le Wi-Fi… (environ 15 s)'; }
        else if (o.st === 'ok') {
          CX.tuQr = '';
          CX.tuMsg = o.n ? o.n + ' prise' + (o.n > 1 ? 's' : '') + ' ajoutée' + (o.n > 1 ? 's' : '') + ', ' + o.vus + ' qui répond' + (o.vus > 1 ? 'ent' : '') + ' sur le Wi-Fi' + (o.vus < o.n ? ' (pour les autres : vérifie qu\'elles sont branchées, ou tape leur adresse)' : '') : 'Aucune prise trouvée sur ce compte Smart Life';
          if (o.n) toast('Prises ajoutées'); lire(); dessiner();
        } else if (o.st === 'err') {
          CX.tuQr = '';
          CX.tuMsg = o.err === 'code' ? 'Code utilisateur mal recopié' : o.err === 'temps' ? 'Le QR code a expiré : recommence' : 'Smart Life refuse : ' + o.err;
        }
        majCx(); return;
      }
      if (o.op === 'import') {
        CX.tuMsg = o.ok ? (o.n ? o.n + ' prise' + (o.n > 1 ? 's' : '') + ' importée' + (o.n > 1 ? 's' : '') + ', ' + o.vus + ' qui répond' + (o.vus > 1 ? 'ent' : '') + ' sur le Wi-Fi' + (o.vus < o.n ? ' (pour les autres, tape leur adresse, visible dans la box internet)' : '') : 'Aucune prise sur ce compte : as-tu relié l\'appli Smart Life au projet ?')
          : o.err === 'ids' ? 'Access ID ou Access Secret mal recopié' : 'Le compte Tuya refuse : ' + o.err;
        if (o.ok) toast('Prises ajoutées');
        lire(); dessiner(); majCx(); return;
      }
      lire(); dessiner();
      if (CX.tuMsg && /Recherche|Essai/.test(CX.tuMsg)) { var bad = tuyas().filter(function (p) { return p.err; }).length; CX.tuMsg = bad ? bad + ' prise' + (bad > 1 ? 's' : '') + ' sans réponse : vérifie qu\'elle est branchée, ou tape son adresse' : 'Toutes les prises répondent'; majCx(); }
    } else if (type === 'somfy') {
      if (o.op === 'discover') {
        CX.somfy = (o.list || []).filter(function (p) { return p && p.ip; });
        CX.sfMsg = CX.somfy.length ? 'Boîtier trouvé : colle le jeton, puis « Connecter le boîtier »' : 'Aucun boîtier trouvé' + (o.err ? ' (' + o.err + ')' : '') + '. Tu peux taper son adresse et son code PIN.';
        if (!CX.somfy.length) CX.somfy = [{ ip: '', pin: '', port: 8443 }];
        majCx();
      } else if (o.op === 'set') {
        if (o.ok) { CX.sfMsg = 'Boîtier connecté'; CX.somfy = []; toast('TaHoma connecté'); call('somfy_refresh'); relire(3000); }
        else CX.sfMsg = o.err === 'unauthorized' ? 'Le boîtier refuse le jeton : crée-en un nouveau dans l\'appli TaHoma' : o.err === 'pin' ? 'Code PIN incorrect' : 'Connexion impossible (' + (o.err || 'erreur') + ')';
        majCx();
      }
    }
  };

  /* ---------------- clics ---------------- */
  function clic(e) {
    var t;
    if ((t = e.target.closest('[data-lm]'))) { e.stopPropagation(); return feuillePiece(t.dataset.lm); }
    if ((t = e.target.closest('[data-lr]'))) {
      var r = rooms().filter(function (x) { return x.id === t.dataset.lr; })[0];
      if (!call('hue_room', t.dataset.lr)) return toast('Pont Hue indisponible');
      if (r) { r.on = !r.on; dessinerLum(); }
      return relire(2500);
    }
    if ((t = e.target.closest('[data-scn]'))) { var s = C.scenes[+t.dataset.scn]; if (s) { t.classList.add('ok'); setTimeout(function () { t.classList.remove('ok'); }, 900); lancerScene(s); } return; }
    if ((t = e.target.closest('[data-vc]'))) return volets([t.dataset.u], t.dataset.vc);
    if ((t = e.target.closest('[data-vm]'))) return feuilleVolet(t.dataset.vm);
    if ((t = e.target.closest('[data-tp]'))) {
      var pr = tuyas().filter(function (x) { return x.id === t.dataset.tp; })[0], on = !(pr && pr.on && !pr.err);
      call('tuya_set', t.dataset.tp + ':' + (on ? 'on' : 'off')); if (pr) { pr.on = on; delete pr.err; dessinerPrises(); }
      return relire(6000);
    }
    if ((t = e.target.closest('[data-st="tpref"]'))) { call('tuya_refresh'); toast('Lecture des prises…'); return relire(6000); }
    if ((t = e.target.closest('[data-st="alloff"]'))) { if (call('hue_all_off')) { toast('Tout s\'éteint'); rooms().forEach(function (x) { x.on = false; }); dessinerLum(); relire(2500); } else toast('Pont Hue indisponible'); return; }
    if ((t = e.target.closest('[data-st="vall"]'))) return volets('all', t.dataset.a);
    if ((t = e.target.closest('[data-pb]'))) { call('hue_bri', t.dataset.pb + ':' + t.dataset.v); toast('Luminosité ' + t.dataset.v + ' %'); relire(2500); return; }
    if ((t = e.target.closest('[data-poff]'))) { call('hue_off', t.dataset.poff); toast('Éteinte'); fermerFeuille(); relire(2500); return; }
    if ((t = e.target.closest('[data-app]'))) { var r0 = ''; try { r0 = B.appLaunch(t.dataset.app, t.dataset.cls || '', t.textContent); } catch (x) { r0 = 'err'; } if (r0 !== 'ok' && r0 !== 'notif') toast('Ouverture impossible'); else fermerFeuille(); return; }
    if (clicPlus(e)) return;
    if ((t = e.target.closest('[data-mgo]'))) return lancerMinuteur(+t.dataset.mgo, t.dataset.mnom || '');
    if ((t = e.target.closest('[data-mlib]'))) { var mv = Math.max(1, Math.min(600, +$('stMLib').value || 0)); return lancerMinuteur(mv, ''); }
    if ((t = e.target.closest('[data-mplus]'))) { if (MT) { MT.fin += +t.dataset.mplus * 60000; lsSet(KEY + '-minuteur', MT); minuteurTick(); feuilleMinuteur(); } return; }
    if ((t = e.target.closest('[data-mstop]'))) { MT = null; lsSet(KEY + '-minuteur', null); minuteurTick(); fermerFeuille(); toast('Minuteur annulé'); return; }
    if ((t = e.target.closest('[data-ct]'))) { call('hue_ct', t.dataset.ct + ':' + t.dataset.v); toast('Blanc ' + t.textContent.toLowerCase()); relire(2500); return; }
    if ((t = e.target.closest('[data-xy]'))) { call('hue_xy', t.dataset.xy + ':' + t.dataset.v); toast(t.textContent); relire(2500); return; }
    if ((t = e.target.closest('[data-sadd]'))) { collecter(); C.scenes.push({ id: 's' + Date.now().toString(36), nom: 'Nouvelle scène', ico: 'maison', volets: '', off: false, pieces: {} }); save(); dessinerScenes(); feuilleReglages(); setTimeout(function () { var x = $('stSB').querySelector('[data-snom="' + (C.scenes.length - 1) + '"]'); if (x) { x.scrollIntoView({ block: 'center' }); x.select(); } }, 50); return; }
    if ((t = e.target.closest('[data-sdel]'))) { collecter(); var sx = C.scenes[+t.dataset.sdel]; if (sx && confirmeSuppr(sx)) { C.scenes.splice(+t.dataset.sdel, 1); save(); syncProg(); dessinerScenes(); feuilleReglages(); } return; }
    if ((t = e.target.closest('[data-hs]'))) { call('hue_scene', t.dataset.hs + ':' + t.dataset.room); toast('Scène « ' + t.textContent + ' »'); relire(2500); return; }
    if (e.target.closest('[data-photo]')) { $('stPhoto').click(); return; }
    if ((t = e.target.closest('[data-padd]'))) return feuilleProg(-1);
    if ((t = e.target.closest('[data-pedit]'))) return feuilleProg(+t.dataset.pedit);
    if ((t = e.target.closest('[data-pdel]'))) { C.progs.splice(+t.dataset.pdel, 1); save(); syncProg(); majProgs(); return; }
    if ((t = e.target.closest('[data-ptest]'))) { var pp = C.progs[+t.dataset.ptest]; if (pp) { syncProg(); try { B.stationProgTest(pp.id); } catch (x) { } toast('Programme lancé'); relire(4000); } return; }
    if ((t = e.target.closest('[data-pj]'))) { t.classList.toggle('on'); return; }
    if ((t = e.target.closest('[data-pjp]'))) { var v = t.dataset.pjp.split(','); [].forEach.call($('stSB').querySelectorAll('[data-pj]'), function (b) { b.classList.toggle('on', v.indexOf(b.dataset.pj) >= 0); }); return; }
    if (e.target.closest('[data-psave]')) return enregProg();
    if (e.target.closest('[data-pback]')) return feuilleReglages();
    if ((t = e.target.closest('[data-agp]'))) { var AG = window.MAGAgenda; if (AG && AG.blocked && AG.blocked()) { toast('Autorise « Agenda » dans les autorisations de Majordome'); try { B.appInfo(); } catch (x) { } } else if (AG && AG.ask) AG.ask(); return; }
    if ((t = e.target.closest('[data-news]'))) { try { window.MAGActualites.openUrl(t.dataset.news); } catch (x) { } return; }
    if ((t = e.target.closest('[data-cx]'))) return connexion(t.dataset.cx, t.dataset.ip, t.dataset.port, t.dataset.pin);
    if (e.target.closest('[data-fermer]')) return fermerFeuille();
    if (e.target.closest('[data-enreg]')) return enregistrer();
  }
  root.addEventListener('click', clic); sheet.addEventListener('click', clic);
  sheet.addEventListener('input', function (e) {
    if (e.target.id === 'stBri') $('stBv').textContent = e.target.value + ' %';
    if (e.target.id === 'stPos') $('stPv').textContent = e.target.value + ' %';
  });
  sheet.addEventListener('change', function (e) {
    if (e.target.id === 'stPhs' && e.target.files && e.target.files.length) return ajouterPhotos(e.target.files);
    if (e.target.dataset && e.target.dataset.pon != null) { var p0 = C.progs[+e.target.dataset.pon]; if (p0) { p0.on = e.target.checked; save(); syncProg(); majProgs(); } return; }
    if (e.target.id === 'stPM') { $('stPAr').hidden = e.target.value === 'multi'; $('stPMul').hidden = e.target.value !== 'multi'; return; }
    if (e.target.id === 'stPSol') { $('stPHeure').hidden = e.target.value !== ''; $('stPDec').hidden = e.target.value === ''; return; }
    if (e.target.id === 'stPhoto' && e.target.files && e.target.files[0]) return chargerPhoto(e.target.files[0]);
    if (e.target.dataset && e.target.dataset.lb != null) { call('hue_lbri', e.target.dataset.lb + ':' + e.target.value); relire(2500); return; }
    if (e.target.dataset && e.target.dataset.lo != null) { call('hue_lamp', e.target.dataset.lo + ':' + (e.target.checked ? 'on' : 'off')); relire(2500); return; }
    if (e.target.id === 'stBri') { call('hue_bri', e.target.dataset.id + ':' + e.target.value); relire(2500); }
    if (e.target.id === 'stPos') volets([e.target.dataset.u], 'pos', +e.target.value);
  });
  // quitter : retour à Majordome complet (la page est rechargée sans la redirection vers la Station)
  $('stClose').onclick = function () { fermer(); location.replace('index.html?complet=1'); };
  $('stSet').onclick = feuilleReglages;
  // Applis : toutes les applis de la tablette, celles de la suite MAG (Carnet, Budget, Agenda…) en premier
  $('stApps').onclick = function () {
    var l = []; try { l = JSON.parse(B.appList ? B.appList() : '[]') || []; } catch (e) { }
    var mag = l.filter(function (a) { return /^fr\.magformation13\./.test(a.pkg); }), autres = l.filter(function (a) { return !/^fr\.magformation13\./.test(a.pkg); });
    var b = function (a, c) { return '<button type="button" class="' + c + '" data-app="' + esc(a.pkg) + '" data-cls="' + esc(a.cls || '') + '">' + esc(a.label) + '</button>'; };
    ouvrirFeuille('<h2>Applis</h2>' + (mag.length ? '<div style="color:#9fb0bf;margin:4px 0 8px">Ma suite</div><div class="st-apps">' + mag.map(function (a) { return b(a, 'mag'); }).join('') + '</div>' : '') +
      (autres.length ? '<div style="color:#9fb0bf;margin:14px 0 8px">Autres applis</div><div class="st-apps">' + autres.map(function (a) { return b(a, ''); }).join('') + '</div>' : '') +
      (l.length ? '' : '<div class="st-vide">Liste des applis indisponible.</div>') + '<button type="button" class="st-ok" data-fermer="1">Fermer</button>');
  };

  /* ---------------- Minuteur (œufs et autres) : fin gardée sur la tablette, sonnerie et écran clignotant ---------------- */
  var OEUFS = [['Œuf à la coque', 3], ['Œuf mollet', 6], ['Œuf dur', 9], ['Œuf poché', 3.5]];
  var MT = lsGet(KEY + '-minuteur', null), mtT = 0, sonT = 0, actx = null;
  var sonne = document.createElement('div'); sonne.id = 'stSonne'; sonne.hidden = true; sonne.innerHTML = '<div id="stSonT">C\'est prêt !</div><button type="button" id="stSonOk">Arrêter</button>'; document.body.appendChild(sonne);
  function mmss(ms) { var s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + pad(s % 60); }
  function bip() {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.25, 0.5].forEach(function (d) { var o = actx.createOscillator(), g = actx.createGain(); o.type = 'square'; o.frequency.value = 880; g.gain.value = 0.25; o.connect(g); g.connect(actx.destination); o.start(actx.currentTime + d); o.stop(actx.currentTime + d + 0.15); });
    } catch (e) { }
    try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) { }
  }
  function minuteurTick() {
    var p = $('stTimP');
    if (!MT) { p.hidden = true; clearInterval(mtT); mtT = 0; return; }
    var reste = MT.fin - Date.now();
    p.hidden = false; p.textContent = '⏱ ' + mmss(reste); var mr = $('stMReste'); if (mr) mr.textContent = mmss(reste);
    if (reste <= 0) {
      var nom = MT.nom; MT = null; lsSet(KEY + '-minuteur', null); p.hidden = true; clearInterval(mtT); mtT = 0;
      if (enNuit) nuitOn(false);
      $('stSonT').textContent = (nom ? nom + ' : ' : '') + 'c\'est prêt !'; sonne.hidden = false;
      bip(); clearInterval(sonT); var n = 0; sonT = setInterval(function () { bip(); if (++n > 80) arreterSonnerie(); }, 1500);
    }
  }
  function arreterSonnerie() { clearInterval(sonT); sonT = 0; sonne.hidden = true; }
  $('stSonOk').onclick = arreterSonnerie;
  function lancerMinuteur(min, nom) {
    MT = { fin: Date.now() + Math.round(min * 60000), nom: nom || '' }; lsSet(KEY + '-minuteur', MT);
    try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch (e) { }   // son autorisé dès le toucher
    clearInterval(mtT); mtT = setInterval(minuteurTick, 500); minuteurTick(); fermerFeuille();
    toast((nom ? nom + ' : ' : 'Minuteur ') + (min % 1 ? Math.floor(min) + ' min 30' : min + ' min'));
  }
  function feuilleMinuteur() {
    var h = '<h2>Minuteur</h2>';
    if (MT) h += '<div style="font-size:44px;font-weight:300;text-align:center;margin:6px 0" id="stMReste">' + mmss(MT.fin - Date.now()) + '</div><div style="text-align:center;color:#9fb0bf">' + esc(MT.nom || 'En cours') + '</div>' +
      '<div class="st-chips" style="justify-content:center"><button type="button" data-mplus="1">+ 1 min</button><button type="button" data-mplus="5">+ 5 min</button><button type="button" data-mstop="1">Annuler</button></div>';
    h += '<div style="color:#9fb0bf;margin-top:10px">Œufs (dans l\'eau bouillante)</div><div class="st-chips">' + OEUFS.map(function (o) { return '<button type="button" data-mgo="' + o[1] + '" data-mnom="' + esc(o[0]) + '">' + esc(o[0]) + ' · ' + (o[1] % 1 ? Math.floor(o[1]) + ' min 30' : o[1] + ' min') + '</button>'; }).join('') + '</div>' +
      '<div style="color:#9fb0bf;margin-top:10px">Autres durées</div><div class="st-chips">' + [1, 2, 5, 10, 15, 20, 30, 45, 60].map(function (m) { return '<button type="button" data-mgo="' + m + '">' + (m < 60 ? m + ' min' : '1 h') + '</button>'; }).join('') + '</div>' +
      '<div class="st-row"><span>Durée au choix (minutes)</span><input type="number" id="stMLib" min="1" max="600" value="12" style="width:6em;font:inherit;font-size:20px;background:#1d2833;color:#e8eef3;border:0;border-radius:10px;padding:8px"><button type="button" class="st-cxb" data-mlib="1">Lancer</button></div>' +
      '<button type="button" class="st-ok" data-fermer="1">Fermer</button>';
    ouvrirFeuille(h);
  }
  $('stMin').onclick = feuilleMinuteur; $('stTimP').onclick = feuilleMinuteur;
  if (MT) { if (MT.fin > Date.now() - 60000) { mtT = setInterval(minuteurTick, 500); } else { MT = null; lsSet(KEY + '-minuteur', null); } }
  // ↻ : tout relire maintenant (lumières, volets, météo, air, vigilance, agenda)
  $('stRef').onclick = function () {
    var b = $('stRef'); b.classList.add('tourne'); setTimeout(function () { b.classList.remove('tourne'); }, 1200);
    lastRefresh = 0; rafraichir(true);
    var m = lsGet(KEY + '-meteo', null); if (m) { m.at = 0; lsSet(KEY + '-meteo', m); } meteo();
    AIR = null; infos(); vigilance(true); dessinerAgenda(); toast('Actualisation…');
    try { if (window.MAGSync && MAGSync.actif()) MAGSync.synchroniser().then(function () { dessinerCourses(); }); } catch (e) { }
  };
  function lance(pkg, nom) { var r = ''; try { r = B.appLaunch(pkg, '', nom); } catch (e) { r = 'err'; } if (r === 'absent') toast('Installe l\'appli ' + nom + ' sur la tablette'); else if (r === 'err') toast(nom + ' indisponible'); }
  $('stClim').onclick = function () { lance('com.panasonic.ACCsmart', 'Panasonic Comfort Cloud'); };
  $('stRadio').onclick = function () { lance('fr.magformation13.radio', 'Radio'); };
  $('stActu').onclick = function () { var r = ''; try { r = B.appLaunch('fr.magformation13.actualites', '', 'Actualités'); } catch (e) { r = 'err'; } if (r === 'absent') toast('Installe l\'appli Actualités sur la tablette'); else if (r === 'err') toast('Actualités indisponibles'); };
  $('stCam').onclick = function () { var r = ''; try { r = B.camerasShow(''); } catch (e) { r = 'err'; } if (r === 'absent') toast('Installe l\'appli Caméras'); else if (r && r !== 'ok') toast('Caméras indisponibles'); };

  /* ---------------- image de fond : dégradés intégrés ou photo de la tablette (réduite, gardée sur la tablette) ---------------- */
  var FONDS = {
    aube: 'radial-gradient(ellipse at 20% 0%,#2a5a86 0%,transparent 55%),radial-gradient(ellipse at 90% 100%,#5a3a6e 0%,transparent 50%),linear-gradient(160deg,#0d2438,#081018 70%)',
    nuit: 'radial-gradient(1px 1px at 12% 18%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 33% 72%,#cfe 50%,transparent 51%),radial-gradient(1.5px 1.5px at 58% 30%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 77% 64%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 88% 12%,#dde 50%,transparent 51%),radial-gradient(1.5px 1.5px at 45% 88%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 6% 52%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 68% 8%,#fff 50%,transparent 51%),radial-gradient(ellipse at 50% 120%,#1b3a5c 0%,transparent 60%),linear-gradient(#03060c,#0a1422)'
  };
  function appliquerFond() {
    var p = C.fond === 'photo' ? lsGet(KEY + '-photo', null) : null;
    var img = p ? 'linear-gradient(rgba(5,9,14,.45),rgba(5,9,14,.72)),url(' + p + ')' : FONDS[C.fond] || '';
    root.style.backgroundImage = img;
    root.classList.toggle('fond', !!img);
  }
  function chargerPhoto(f) {
    var r = new FileReader();
    r.onload = function () {
      var im = new Image();
      im.onload = function () {
        var k = Math.min(1, 1600 / Math.max(im.width, im.height)), cv = document.createElement('canvas');
        cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
        cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
        var q = 0.8, url = cv.toDataURL('image/jpeg', q);
        while (url.length > 1500000 && q > 0.4) { q -= 0.1; url = cv.toDataURL('image/jpeg', q); }
        try { localStorage.setItem(KEY + '-photo', JSON.stringify(url)); } catch (e) { return toast('Photo trop lourde'); }
        C.fond = 'photo'; save(); appliquerFond(); var sel = $('stFond'); if (sel) sel.value = 'photo';
        toast('Photo de fond enregistrée');
      };
      im.onerror = function () { toast('Image illisible'); };
      im.src = r.result;
    };
    r.readAsDataURL(f);
  }

  /* =============== Protection du store contre le vent ===============
     Toutes les 10 minutes (et à l'ouverture) : rafales du moment (Open-Meteo). Au-dessus du seuil, tout store sorti rentre. */
  var VENT = { at: 0 };
  function ventCheck(force) {
    if (!C.vent.on) { $('stVent').hidden = true; return; }
    var m = lsGet(KEY + '-meteo', null), k = C.lieu ? C.lieu.lat + ',' + C.lieu.lon : m && m.k; if (!k || !navigator.onLine) return;
    if (!force && Date.now() - VENT.at < 10 * 60000) return; VENT.at = Date.now();
    var ll = k.split(',');
    fetch('https://api.open-meteo.com/v1/forecast?latitude=' + encodeURIComponent(ll[0]) + '&longitude=' + encodeURIComponent(ll[1]) + '&current=wind_gusts_10m,wind_speed_10m&wind_speed_unit=kmh&timezone=auto')
      .then(function (r) { return r.json(); }).then(function (d) {
        var g = d && d.current ? Math.round(d.current.wind_gusts_10m) : null; if (g == null) return;
        VENT.g = g; var el = $('stVent');
        var sortis = devs().filter(function (v) { return (v.k === 'banne' || /Awning|Pergola/.test(v.ui || '')) && (v.pos == null ? v.oc !== 'closed' : v.pos > 2); });
        if (g >= C.vent.seuil && sortis.length && !(VENT.rentre && Date.now() - VENT.rentre < 5 * 60000)) {
          call('somfy_cmd', JSON.stringify({ u: sortis.map(function (v) { return v.u; }), a: 'close' }));
          VENT.rentre = Date.now(); relire(5000);
        }
        if (g >= C.vent.seuil) { el.hidden = false; el.className = 'st-ban vent'; el.textContent = '🌬 Rafales à ' + g + ' km/h' + (VENT.rentre && Date.now() - VENT.rentre < 3 * 3600000 ? ' · store de terrasse rentré par sécurité' : ' · store protégé'); }
        else el.hidden = true;
      }).catch(function () { });
  }

  /* =============== Simulation de présence (Absence) ===============
     Du coucher du soleil à l'heure de fin (± 20 min) : une ou deux des pièces choisies allumées à la fois, changement toutes
     les 20 à 45 min ; volets fermés au coucher du soleil ; tout éteint à la fin. La Station doit rester ouverte. */
  var ABS = lsGet(KEY + '-absence', null) || {};
  function majAbs() { var b = $('stAbs'); b.textContent = 'Absence : ' + (C.abs.on ? 'oui' : 'non'); b.classList.toggle('on', !!C.abs.on); }
  function coucherAuj() { var m = lsGet(KEY + '-meteo', null), dl = m && m.d && m.d.daily; if (dl && dl.sunset) return Date.parse(dl.sunset[0]); var x = new Date(); x.setHours(17, 30, 0, 0); return x.getTime(); }
  function absenceTick() {
    if (!C.abs.on) return;
    var now = Date.now(), jour = new Date().toDateString();
    if (ABS.jour !== jour) { ABS = { jour: jour, fin: (function () { var x = new Date(); x.setHours(C.abs.fin, 0, 0, 0); return x.getTime() + Math.round((Math.random() - 0.5) * 40) * 60000; })(), prochain: 0, volets: false, fini: false, allumees: [] }; }
    var debut = coucherAuj() - 15 * 60000;
    if (now < debut || ABS.fini) return lsSet(KEY + '-absence', ABS);
    if (!ABS.volets) { ABS.volets = true; call('somfy_cmd', JSON.stringify({ u: 'all', a: 'close' })); }
    var noms = C.abs.pieces.length ? C.abs.pieces : rooms().slice(0, 3).map(function (r) { return r.name; });
    if (now >= ABS.fin) { ABS.fini = true; ABS.allumees.forEach(function (n) { var r = trouverPiece(n); if (r) call('hue_off', r.id); }); ABS.allumees = []; relire(2500); return lsSet(KEY + '-absence', ABS); }
    if (now >= ABS.prochain && noms.length) {
      ABS.allumees.forEach(function (n) { var r = trouverPiece(n); if (r) call('hue_off', r.id); });
      var m2 = noms.slice().sort(function () { return Math.random() - 0.5; }).slice(0, Math.random() < 0.4 && noms.length > 1 ? 2 : 1);
      m2.forEach(function (n) { var r = trouverPiece(n); if (r) call('hue_bri', r.id + ':' + (50 + Math.round(Math.random() * 40))); });
      ABS.allumees = m2; ABS.prochain = now + (20 + Math.round(Math.random() * 25)) * 60000; relire(2500);
    }
    lsSet(KEY + '-absence', ABS);
  }

  /* =============== Courses : une note-liste de l'appli Carnet (synchronisée avec Carnet du téléphone et du PC par mag-sync) ===============
     Les notes de Carnet arrivent ici par la synchronisation chiffrée (même clé et même phrase secrète) et sont gardées dans
     « carnet.notes.v1 », au même format que Carnet : {id, type:'list', title, items:[{id, t, c}], updated…}. */
  var CK = 'carnet.notes.v1';
  function cuid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function notes() { var l = lsGet(CK, []); return Array.isArray(l) ? l : []; }
  function listesCarnet() { return notes().filter(function (n) { return n && n.type === 'list' && !n.trashed && !n.archived; }); }
  function noteCourses(creer) {
    var l = notes(), n = l.filter(function (x) { return x && x.id === C.coNote && !x.trashed; })[0] || l.filter(function (x) { return x && x.type === 'list' && !x.trashed && !x.archived && /^courses?$/.test(norm(x.title)); })[0];
    if (!n && creer) { var t = Date.now(); n = { id: cuid(), type: 'list', title: 'Courses', text: '', items: [], color: '', pinned: true, archived: false, trashed: 0, labels: [], images: [], reminder: null, created: t, updated: t }; l.unshift(n); lsSet(CK, l); }
    return n ? { l: l, n: n } : null;
  }
  function majNote(fn) { var x = noteCourses(true); fn(x.n); x.n.items = (x.n.items || []).filter(function (i) { return i && (i.t || '').trim(); }); x.n.updated = Date.now(); lsSet(CK, x.l); dessinerCourses(); synchro(); }
  var syncT = 0;
  function synchro() { clearTimeout(syncT); syncT = setTimeout(function () { try { if (window.MAGSync && MAGSync.actif()) MAGSync.synchroniser(); } catch (e) { } }, 1500); }
  // état de la synchronisation de la liste avec le téléphone (mag-sync : clé GitHub + phrase secrète communes)
  function etatSync() {
    var b = $('stCoSy'); if (!b) return;
    var M = window.MAGSync;
    if (!M || !M.actif()) { b.textContent = '⚠ Pas synchronisée · Régler'; b.className = 'sy-non'; return; }
    var e = M.etat();
    if (e.enCours) { b.textContent = '⟳ Synchronisation…'; b.className = ''; return; }
    if (e.err) { b.textContent = '⚠ ' + e.err; b.className = 'sy-non'; return; }
    if (!e.pret) { b.textContent = '⚠ Synchro incomplète · Régler'; b.className = 'sy-non'; return; }
    var d = e.at ? new Date(e.at) : null; b.textContent = '✓ Synchronisée' + (d ? ' à ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) : ''); b.className = 'sy-ok';
  }
  function dessinerCourses() {
    var sec = $('stCoS'); if (!C.infos.courses) { sec.hidden = true; return; } sec.hidden = false; etatSync();
    var x0 = noteCourses(false), l = x0 ? (x0.n.items || []).filter(function (i) { return i && (i.t || '').trim(); }).map(function (i) { return { id: i.id, t: i.t, done: !!i.c }; }) : [], a = l.filter(function (x) { return !x.done; }), f = l.filter(function (x) { return x.done; });
    var tt = $('stCoS').querySelector('h3 span'); if (tt) tt.textContent = x0 ? x0.n.title || 'Courses' : 'Courses';
    $('stCo').innerHTML = '<div class="st-coadd"><input id="stCoIn" placeholder="Ajouter (pain, lait…)" maxlength="60"><button type="button" data-st="coadd">＋</button></div>' +
      (a.length || f.length ? '<div class="st-col">' + a.concat(f.slice(0, 6)).map(function (x) { return '<button type="button" class="st-coi' + (x.done ? ' fait' : '') + '" data-coi="' + esc(x.id) + '"><i>' + (x.done ? '✓' : '') + '</i>' + esc(x.t) + '</button>'; }).join('') + '</div>' +
        (f.length ? '<button type="button" class="st-coclr" data-st="coclr">Retirer les ' + f.length + ' achat' + (f.length > 1 ? 's' : '') + ' coché' + (f.length > 1 ? 's' : '') + '</button>' : '') : '<div class="st-vide">La liste est vide.</div>');
  }
  function coAjouter() {
    var v = ($('stCoIn').value || '').trim(); if (!v) return;
    majNote(function (n) { n.items = n.items || []; v.split(/\s*,\s*/).forEach(function (t) { if (t && !n.items.some(function (x) { return !x.c && norm(x.t) === norm(t); })) { var k = -1; n.items.forEach(function (x, j) { if (!x.c) k = j; }); n.items.splice(k + 1, 0, { id: cuid(), t: t, c: false }); } }); });
    setTimeout(function () { var i = $('stCoIn'); if (i) i.focus(); }, 50);
  }
  window.addEventListener('storage', function (e) { if (e.key === CK) dessinerCourses(); });

  /* =============== Mini-radio (lecture dans la Station) =============== */
  var RA = [['France Inter', 'https://icecast.radiofrance.fr/franceinter-midfi.mp3'], ['franceinfo', 'https://icecast.radiofrance.fr/franceinfo-midfi.mp3'], ['FIP', 'https://icecast.radiofrance.fr/fip-midfi.mp3'],
    ['France Musique', 'https://icecast.radiofrance.fr/francemusique-midfi.mp3'], ['ici Provence', 'https://icecast.radiofrance.fr/fbprovence-midfi.mp3'], ['Nostalgie', ''], ['RTL', ''], ['Chérie FM', ''], ['TSF Jazz', '']];
  var au = new Audio(), raCur = '', raEtat = '';
  au.addEventListener('playing', function () { raEtat = 'on'; dessinerRadio(); });
  au.addEventListener('waiting', function () { raEtat = 'att'; dessinerRadio(); });
  au.addEventListener('error', function () { if (au.getAttribute('src')) { raEtat = 'err'; dessinerRadio(); toast('« ' + raCur + ' » ne répond pas'); } });
  function dessinerRadio() {
    var sec = $('stRaS'); if (!C.infos.miniradio) { sec.hidden = true; return; } sec.hidden = false;
    $('stRa').innerHTML = '<div class="st-ra">' + RA.map(function (r) { var on = r[0] === raCur && raEtat && raEtat !== 'err'; return '<button type="button" data-ra="' + esc(r[0]) + '"' + (on ? ' class="on"' : '') + '>' + (on ? (raEtat === 'att' ? '… ' : '♪ ') : '') + esc(r[0]) + '</button>'; }).join('') + '</div>' +
      '<div class="st-row" style="border:0"><span style="color:#9fb0bf">Volume</span><input type="range" id="stRaV" min="0" max="100" value="' + Math.round(au.volume * 100) + '" style="width:60%"></div>';
  }
  function raFlux(nom) {
    var r = RA.filter(function (x) { return x[0] === nom; })[0], c = lsGet(KEY + '-radio', {}) || {};
    if (r && r[1]) return Promise.resolve(r[1]); if (c[nom]) return Promise.resolve(c[nom]);
    return fetch('https://de1.api.radio-browser.info/json/stations/search?name=' + encodeURIComponent(nom) + '&countrycode=FR&hidebroken=true&order=votes&reverse=true&limit=5').then(function (x) { return x.json(); }).then(function (l) {
      var b = (l || []).filter(function (x) { return norm(x.name) === norm(nom); })[0] || (l || [])[0]; if (!b || !b.url_resolved) throw 0; c[nom] = b.url_resolved; lsSet(KEY + '-radio', c); return b.url_resolved;
    });
  }
  function raJouer(nom) {
    if (raCur === nom && raEtat === 'on') return raStop();
    raCur = nom; raEtat = 'att'; dessinerRadio();
    raFlux(nom).then(function (u) { au.src = u; return au.play(); }).catch(function () { raEtat = 'err'; dessinerRadio(); toast('« ' + nom + ' » indisponible'); });
  }
  function raStop() { au.pause(); au.removeAttribute('src'); au.load(); raCur = ''; raEtat = ''; dessinerRadio(); }

  /* =============== Poubelles : rappel la veille au soir et le matin du ramassage =============== */
  var POUB_COUL = { jaune: '#ffd60a', verte: '#34c759', grise: '#9aa5b1', marron: '#a0703c', bleue: '#2f6bff', noire: '#444', verre: '#30d5c8' };
  function ramasse(p, d) {
    var dow = ((d.getDay() + 6) % 7) + 1; if (dow !== +p.jour) return false;
    if (p.freq === '2') { var sem = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000 + 3) / 7); return sem % 2 === (+p.par || 0); }
    return true;
  }
  function dessinerPoub() {
    var el = $('stPoub'), now = new Date(), dem = new Date(now.getTime() + 86400000), h = now.getHours(), txt = [];
    C.poub.forEach(function (p) {
      if (h >= 16 && ramasse(p, dem)) txt.push('Ce soir : sortir la poubelle <b style="color:' + (POUB_COUL[p.coul] || '#fff') + '">' + esc(p.nom) + '</b>');
      else if (h < 12 && ramasse(p, now)) txt.push('Ce matin : ramassage de la poubelle <b style="color:' + (POUB_COUL[p.coul] || '#fff') + '">' + esc(p.nom) + '</b>');
    });
    el.hidden = !txt.length; el.className = 'st-ban poub'; el.innerHTML = '🗑 ' + txt.join(' · ');
  }

  /* =============== Cadre photo (écran de veille) : photos réduites, gardées sur la tablette (IndexedDB) =============== */
  var PH = { db: null, list: [], i: 0, t: 0 };
  function phDb() {
    return new Promise(function (ok, ko) {
      if (PH.db) return ok(PH.db);
      try { var r = indexedDB.open('station-photos', 1); r.onupgradeneeded = function () { r.result.createObjectStore('p', { keyPath: 'id' }); }; r.onsuccess = function () { PH.db = r.result; ok(PH.db); }; r.onerror = function () { ko(r.error); }; } catch (e) { ko(e); }
    });
  }
  function phTous() { return phDb().then(function (db) { return new Promise(function (ok) { var out = [], q = db.transaction('p').objectStore('p').openCursor(); q.onsuccess = function () { var c = q.result; if (c) { out.push(c.value); c.continue(); } else ok(out); }; q.onerror = function () { ok(out); }; }); }).catch(function () { return []; }); }
  function phNombre() { phTous().then(function (l) { PH.list = l; var n = $('stPhN'); if (n) n.textContent = l.length ? '(' + l.length + ')' : '(aucune)'; }); }
  function reduire(f) {
    return new Promise(function (ok) {
      var r = new FileReader(); r.onload = function () { var im = new Image(); im.onload = function () { var k = Math.min(1, 1600 / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); ok(cv.toDataURL('image/jpeg', 0.82)); }; im.onerror = function () { ok(null); }; im.src = r.result; }; r.readAsDataURL(f);
    });
  }
  function ajouterPhotos(files) {
    var l = [].slice.call(files, 0, 40); toast('Préparation de ' + l.length + ' photo' + (l.length > 1 ? 's' : '') + '…');
    l.reduce(function (p, f) { return p.then(function () { return reduire(f).then(function (u) { if (!u) return; return phDb().then(function (db) { return new Promise(function (ok) { var t = db.transaction('p', 'readwrite'); t.objectStore('p').put({ id: 'ph' + Date.now() + Math.random().toString(36).slice(2, 6), u: u }); t.oncomplete = ok; t.onerror = ok; }); }); }); }); }, Promise.resolve())
      .then(function () { phNombre(); toast('Photos ajoutées'); var s = $('stVA'); if (s) s.value = 'photos'; });
  }
  function effacerPhotos() { phDb().then(function (db) { var t = db.transaction('p', 'readwrite'); t.objectStore('p').clear(); t.oncomplete = function () { PH.list = []; phNombre(); toast('Photos effacées'); }; }); }
  function cadre(on) {
    clearInterval(PH.t); var bg = $('stNPh');
    if (!on) { if (bg) bg.style.backgroundImage = ''; return; }
    phTous().then(function (l) {
      PH.list = l; if (!l.length) { nuit.className = 'v-heure'; return; }
      var montre = function () { var p = PH.list[PH.i++ % PH.list.length]; $('stNPh').style.backgroundImage = 'url(' + p.u + ')'; };
      montre(); PH.t = setInterval(montre, 20000);
    });
  }

  /* =============== réglages et clics de ces fonctions =============== */
  function reglagesPlusHtml() {
    setTimeout(phNombre, 0);
    var jours = ['', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'], h = '';
    h += '<div style="margin-top:18px;font-size:18px;color:#7cc4f5">Store et vent</div>' +
      '<div class="st-row"><span>Rentrer le store si les rafales dépassent</span><select id="stVS">' + [0, 30, 35, 40, 45, 50, 60].map(function (v) { return '<option value="' + v + '"' + ((C.vent.on ? C.vent.seuil : 0) === v ? ' selected' : '') + '>' + (v ? v + ' km/h' : 'jamais') + '</option>'; }).join('') + '</select></div>';
    var pd = prisesDispo();
    if (!window.MAGStationPC) h += '<div style="margin-top:18px;font-size:18px;color:#7cc4f5">Charge de la tablette (protège la batterie)</div>' +
      '<div class="st-row"><span>Prise connectée du chargeur</span><select id="stChP"><option value="">aucune (toujours branchée)</option>' + pd.map(function (x) { return '<option value="' + esc(x.v) + '"' + (C.charge.prise === x.v ? ' selected' : '') + '>' + esc(x.n) + '</option>'; }).join('') +
      (C.charge.prise && !pd.some(function (x) { return x.v === C.charge.prise; }) ? '<option value="' + esc(C.charge.prise) + '" selected>prise choisie (introuvable pour le moment)</option>' : '') + '</select></div>' +
      '<div class="st-row"><span>Allumer le chargeur sous</span><select id="stChMin">' + [20, 25, 30, 35, 40, 50].map(function (v) { return '<option value="' + v + '"' + (C.charge.min === v ? ' selected' : '') + '>' + v + ' %</option>'; }).join('') + '</select></div>' +
      '<div class="st-row"><span>Couper le chargeur à</span><select id="stChMax">' + [60, 70, 75, 80, 85, 90].map(function (v) { return '<option value="' + v + '"' + (C.charge.max === v ? ' selected' : '') + '>' + v + ' %</option>'; }).join('') + '</select></div>' +
      '<div class="st-row"><span style="opacity:.75">' + (BAT ? 'Batterie ' + Math.round(BAT.level * 100) + ' %' + (BAT.charging ? ', en charge' : ', sur batterie') : 'Niveau de batterie illisible') + (CH.msg ? ' · ' + esc(CH.msg) : '') + '</span>' + (C.charge.prise ? '<span><button type="button" class="st-cxb" data-chp="1">Allumer</button> <button type="button" class="st-cxb" data-chp="0">Couper</button></span>' : '') + '</div>' +
      (pd.length ? '' : '<div class="st-row"><span style="opacity:.75">Aucune prise trouvée : ajoute tes prises Smart Life, Hue ou TaHoma dans ⚙ › Connexions.</span></div>');
    h += '<div style="margin-top:18px;font-size:18px;color:#7cc4f5">Absence (simulation de présence)</div>' +
      '<div class="st-row"><span>Pièces à allumer à tour de rôle</span></div><div class="st-chips">' + rooms().map(function (r) { return '<button type="button" class="st-pj' + (C.abs.pieces.indexOf(r.name) >= 0 ? ' on' : '') + '" data-abp="' + esc(r.name) + '">' + esc(r.name) + '</button>'; }).join('') + '</div>' +
      '<div class="st-row"><span>Tout éteindre vers</span><select id="stAbF">' + [21, 22, 23, 0, 1].map(function (v) { return '<option value="' + v + '"' + (C.abs.fin === v ? ' selected' : '') + '>' + v + ' h</option>'; }).join('') + '</select></div>';
    h += '<div style="margin-top:18px;font-size:18px;color:#7cc4f5">Poubelles</div>';
    C.poub.forEach(function (p, i) { h += '<div class="st-row"><span><b style="color:' + (POUB_COUL[p.coul] || '#fff') + '">' + esc(p.nom) + '</b> · le ' + jours[p.jour] + (p.freq === '2' ? ' (une semaine sur deux)' : '') + '</span><button type="button" class="st-cxb" data-pbdel="' + i + '">✕</button></div>'; });
    h += '<div class="st-row"><span>Ajouter</span><input id="stPbN" placeholder="jaune" maxlength="20" style="width:7em;font:inherit;background:#1d2833;color:#e8eef3;border:0;border-radius:10px;padding:8px">' +
      '<select id="stPbC">' + Object.keys(POUB_COUL).map(function (c) { return '<option value="' + c + '">' + c + '</option>'; }).join('') + '</select>' +
      '<select id="stPbJ">' + [1, 2, 3, 4, 5, 6, 7].map(function (d) { return '<option value="' + d + '">' + jours[d] + '</option>'; }).join('') + '</select>' +
      '<select id="stPbF"><option value="1">chaque semaine</option><option value="2">semaines paires</option><option value="3">semaines impaires</option></select><button type="button" class="st-cxb" data-pbadd="1">＋</button></div>';
    h += '<div style="margin-top:18px;font-size:18px;color:#7cc4f5">Courses, radio, températures</div>' +
      '<div class="st-row"><span>Liste de courses</span><input type="checkbox" data-inf="courses"' + (C.infos.courses ? ' checked' : '') + ' style="width:26px;height:26px"></div>' +
      '<div class="st-row"><span>Liste de Carnet affichée</span><select id="stCoN"><option value="">« Courses » (créée si besoin)</option>' + listesCarnet().map(function (n) { return '<option value="' + esc(n.id) + '"' + (C.coNote === n.id ? ' selected' : '') + '>' + esc(n.title || 'Liste sans titre') + '</option>'; }).join('') + '</select></div>' +
      '<div class="st-row"><span>Synchroniser avec Carnet (téléphone, PC)' + (window.MAGSync && MAGSync.actif() ? ' (activée)' : '') + '</span><button type="button" class="st-cxb" data-msync="1">Réglages de synchronisation</button></div>' +
      '<div class="st-row"><span>Mini-radio</span><input type="checkbox" data-inf="miniradio"' + (C.infos.miniradio ? ' checked' : '') + ' style="width:26px;height:26px"></div>' +
      '<div class="st-row"><span>Températures des capteurs Hue</span><input type="checkbox" data-inf="temps"' + (C.infos.temps ? ' checked' : '') + ' style="width:26px;height:26px"></div>';
    return h;
  }
  function enregPlus() {
    var vs = +$('stVS').value; C.vent = { on: vs > 0, seuil: vs || C.vent.seuil };
    C.abs.fin = +$('stAbF').value;
    C.coNote = $('stCoN').value || '';
    if ($('stChMin')) { var mn = +$('stChMin').value, mx = +$('stChMax').value; if (mx - mn < 20) mn = Math.max(20, mx - 20);
    C.charge = { prise: $('stChP').value || '', min: mn, max: mx }; CH.w = null; setTimeout(chargeCheck, 500); }
    C.abs.pieces = [].filter.call($('stSB').querySelectorAll('[data-abp]'), function (b) { return b.classList.contains('on'); }).map(function (b) { return b.dataset.abp; });
    setTimeout(function () { dessinerCourses(); dessinerRadio(); dessinerPoub(); ventCheck(true); }, 0);
  }
  function clicPlus(e) {
    var t;
    if ((t = e.target.closest('[data-abp]'))) { t.classList.toggle('on'); return true; }
    if ((t = e.target.closest('[data-chp]'))) { var on = t.dataset.chp === '1'; toast(prise(on) ? (on ? 'Chargeur allumé' : 'Chargeur coupé') : 'La prise ne répond pas'); return true; }
    if ((t = e.target.closest('#stAbs'))) { C.abs.on = !C.abs.on; save(); majAbs(); ABS = {}; lsSet(KEY + '-absence', ABS); toast(C.abs.on ? 'Absence : la maison aura l\'air habitée ce soir' : 'Absence arrêtée'); if (C.abs.on) absenceTick(); return true; }
    if ((t = e.target.closest('[data-st="coadd"]'))) { coAjouter(); return true; }
    if ((t = e.target.closest('[data-coi]'))) { var id = t.dataset.coi; majNote(function (n) { (n.items || []).forEach(function (x) { if (x.id === id) x.c = !x.c; }); }); return true; }
    if ((t = e.target.closest('[data-st="coclr"]'))) { majNote(function (n) { n.items = (n.items || []).filter(function (x) { return !x.c; }); }); return true; }
    if ((t = e.target.closest('[data-ra]'))) { raJouer(t.dataset.ra); return true; }
    if ((t = e.target.closest('[data-st="rstop"]'))) { raStop(); return true; }
    if ((t = e.target.closest('[data-pbadd]'))) { var n = ($('stPbN').value || '').trim(); if (!n) { toast('Donne un nom (jaune, verre…)'); return true; } var fq = $('stPbF').value; collecter(); C.poub.push({ nom: n, coul: $('stPbC').value, jour: +$('stPbJ').value, freq: fq === '1' ? '1' : '2', par: fq === '3' ? 1 : 0 }); save(); dessinerPoub(); feuilleReglages(); return true; }
    if ((t = e.target.closest('[data-pbdel]'))) { collecter(); C.poub.splice(+t.dataset.pbdel, 1); save(); dessinerPoub(); feuilleReglages(); return true; }
    if ((t = e.target.closest('[data-phadd]'))) { $('stPhs').click(); return true; }
    if ((t = e.target.closest('[data-phclr]'))) { effacerPhotos(); return true; }
    if ((t = e.target.closest('[data-cosync]'))) { var M = window.MAGSync; if (!M || !M.actif() || !M.etat().pret || M.etat().err) { if (M) M.ouvrir(); else toast('Synchronisation indisponible'); } else { M.synchroniser().then(function () { dessinerCourses(); }); etatSync(); } return true; }
    if ((t = e.target.closest('[data-msync]'))) { if (window.MAGSync) MAGSync.ouvrir(); else toast('Synchronisation indisponible'); return true; }
    return false;
  }
  root.addEventListener('keydown', function (e) { if (e.target.id === 'stCoIn' && e.key === 'Enter') coAjouter(); });
  root.addEventListener('input', function (e) { if (e.target.id === 'stRaV') au.volume = +e.target.value / 100; });

  /* ---------------- veille de nuit ---------------- */
  var dernierToucher = Date.now(), enNuit = false;
  function heureDeNuit() {
    if (C.veille.quand === 'jamais') return false;
    if (C.veille.quand === 'toujours') return true;
    if (C.nuitDe < 0) return false;
    var h = new Date().getHours(); return C.nuitDe > C.nuitA ? (h >= C.nuitDe || h < C.nuitA) : (h >= C.nuitDe && h < C.nuitA);
  }
  function nuitOn(on) {
    if (on === enNuit) return; enNuit = on; nuit.hidden = !on;
    nuit.className = 'v-' + C.veille.aff; dessinerHeure(); cadre(on && C.veille.aff === 'photos');
    try { B.stationEcran(true, on ? C.veille.lum : -1); } catch (e) { }
  }
  function toucher() { dernierToucher = Date.now(); if (enNuit) { nuitOn(false); rafraichir(true); } }
  ['pointerdown', 'keydown'].forEach(function (ev) { document.addEventListener(ev, function () { if (!root.hidden) toucher(); }, true); });
  nuit.addEventListener('click', function (e) { e.stopPropagation(); });

  /* ---------------- ouvrir / fermer ---------------- */
  var tick = 0;
  function ouvrir() {
    root.hidden = false; dernierToucher = Date.now();
    try { B.stationEcran(true, -1); } catch (e) { }
    appliquerFond(); lire(); dessinerScenes(); dessiner(); meteo(); infos(); dessinerAgenda(); vigilance(false); actus(false); rafraichir(true);
    dessinerCourses(); dessinerRadio(); dessinerPoub(); majAbs(); setTimeout(function () { ventCheck(true); }, 6000);
    if (C.progs.length) setTimeout(function () { if (rooms().length || devs().length) syncProg(); }, 8000);   // scènes traduites avec les pièces à jour
    clearInterval(tick);
    tick = setInterval(function () {
      if (root.hidden) return;
      dessinerHeure();
      if (!enNuit && heureDeNuit() && Date.now() - dernierToucher > C.veille.delai * 1000 && sheet.hidden) nuitOn(true);
      if (enNuit && !heureDeNuit()) nuitOn(false);
      var s = new Date().getSeconds();
      if (!enNuit) { rafraichir(false); if (s < 5) { meteo(); infos(); dessinerAgenda(); vigilance(false); actus(false); } }
      if (s < 5) { ventCheck(false); absenceTick(); dessinerPoub(); }
      etatSync();
    }, 5000);
  }
  function fermer() {
    root.hidden = true; nuitOn(false); fermerFeuille(); clearInterval(tick);
    try { B.stationEcran(false, -1); } catch (e) { }
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && !root.hidden) { lire(); dessiner(); dessinerAgenda(); rafraichir(true); } });
  window.agendaEvent = function () { setTimeout(dessinerAgenda, 300); };
  window.Station = { open: ouvrir, close: fermer };
  ouvrir();
})();
