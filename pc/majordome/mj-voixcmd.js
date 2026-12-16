/* COPIE GÉNÉRÉE par pc/build-pc.py depuis applis/www-majordome/mj-voixcmd.js : ne pas modifier ici. */
/* =====================================================================
   Majordome › Choix de la voix à la parole (PC et téléphone).
   « fais-moi écouter les voix d'homme » (Pierre et Gilles, téléchargées au besoin puis essayées, puis on choisit),
   « prends la voix Pierre », « voix de femme », « reprends la voix de Windows / du téléphone ».
   Voix Piper hors ligne (mj-voix.js) : téléchargées une fois (environ 60 à 80 Mo chacune).
   ===================================================================== */
(function () {
  'use strict';
  var MJ = window.Majordome; if (!MJ || !MJ._) return;
  if (/[?&]cerveau=1/.test(location.search)) return;
  var X = MJ._, S = X.S;
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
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
    if (/\b(windows|systeme|du telephone|android|google|d origine|de base|par defaut)\b/.test(t) && /\b(reprends|remets|prends|mets|utilise|passe|retour)\b/.test(t)) return function () { S.tts = 'system'; X.saveS(); return X.answer('Je reprends la voix ' + (window.MAGEXE ? 'de Windows' : 'du téléphone') + '.').done; };
    var m = /\b(pierre|gilles|siwis|jessica)\b/.exec(t);
    if (m && /\b(prends|mets|utilise|passe|choisis|garde|parle avec|adopte|essaie|ecoute|change)\b/.test(t)) return /\b(essaie|ecoute|fais moi ecouter)\b/.test(t) ? function () { return essai([m[1]]); } : function () { return choisirVoix(m[1]); };
    if (/\b(homme|masculine?|d un homme)\b/.test(t)) return function () { return essai(['pierre', 'gilles']); };
    if (/\b(femme|feminine|d une femme)\b/.test(t)) return function () { return essai(['siwis', 'jessica']); };
    if (/\b(ecouter|essayer|entendre) (?:les|des|tes|vos) (?:autres )?voix\b/.test(t)) return function () { return essai(['pierre', 'gilles', 'siwis', 'jessica']); };
    return null;
  }

  var prevPre = MJ.preHandle;
  MJ.preHandle = function (text, via) {
    var t = norm(text).replace(/^(?:ok |dis |hey |alors |euh )*/, '');
    var nom = norm(S.name || 'majordome'); if (nom) t = t.replace(new RegExp('^(?:' + nom + '|majordome|jarvis)\\s+'), '');
    var v = voixDemande(t);
    if (v) { v(); return true; }
    return prevPre ? prevPre(text, via) : false;
  };
  MJ.voixDemande = voixDemande;
  if (Array.isArray(X.HELP)) X.HELP.push(['Voix', ['fais-moi écouter les voix d\'homme', 'prends la voix Pierre', 'prends la voix Gilles', 'reprends la voix du système']]);
})();
