/* COPIE GÉNÉRÉE par pc/build-pc.py depuis applis/www-majordome/mj-sync.js : ne pas modifier ici. */
/* Majordome : synchronisation entre appareils (mag-sync.js).
   Synchronisés : mémoire personnelle, carnet, habitudes repérées, notes et listes, réglages communs (nom, lieu, clé API, voix).
   Restent propres à chaque appareil : réglages (voix, micro, écran…), alarmes et minuteurs, maison (Hue, TaHoma), historique.
   Réglages › Synchronisation ouvre la fenêtre commune (clé GitHub + phrase secrète). */
(function () {
  'use strict';
  var MJ = window.Majordome; if (!MJ || !MJ._ || !window.MAGSync) return;
  if (/[?&]cerveau=1/.test(location.search)) return;   // fenêtre cachée de Suite MAG.exe : la fenêtre visible s'en charge
  var X = MJ._, CK = 'majordome:communs';
  MAGSync.app({
    id: 'majordome', nom: 'Majordome (mémoire, carnet, notes et listes, habitudes)',
    cles: [{ k: 'majordome:memoire', t: 'list' }, { k: 'majordome:carnet', t: 'list' }, { k: 'majordome:habitudes', t: 'list' }, { k: 'majordome:listes', t: 'doc' }, { k: CK, t: 'doc' }],
    appliquer: function (keys) { if (keys.indexOf('majordome:listes') >= 0 && MJ.reloadLists) MJ.reloadLists(); if (keys.indexOf(CK) >= 0) recevoir(); }
  });
  /* Réglages communs au PC et au téléphone : nom de l'assistant, lieu, clé API et options de compréhension, voix choisie,
     carburant habituel. Réglés sur un appareil, repris sur l'autre (chiffrés comme le reste). Un champ vide n'est pas
     envoyé : l'appareil qui a la valeur la donne à celui qui ne l'a pas. */
  function communs() {
    var S = X.S, o = {};
    if (S.name && S.name !== 'Majordome') o.name = S.name;
    if (S.place && S.place.lat != null) o.place = { lat: +S.place.lat, lon: +S.place.lon, name: String(S.place.name || '') };
    if (S.iaKey) { o.iaKey = S.iaKey; o.iaOn = !!S.iaOn; o.iaChat = S.iaChat !== false; o.iaWeb = S.iaWeb !== false; if (S.iaModel) o.iaModel = S.iaModel; }
    if (S.tts === 'piper' && S.piperVoice) { o.tts = 'piper'; o.piperVoice = S.piperVoice; }
    if (S.carburant) o.carburant = S.carburant;
    return o;
  }
  function stocke() { try { return JSON.parse(localStorage.getItem(CK) || 'null'); } catch (e) { return null; } }
  function envoyer() {
    var o = communs(), c = stocke() || {}, n = Object.assign({}, c, o);
    if (JSON.stringify(n) !== JSON.stringify(c)) try { localStorage.setItem(CK, JSON.stringify(n)); } catch (e) { }
  }
  function recevoir() {
    var c = stocke(); if (!c) return;
    var S = X.S, chg = false, nom = false, voix = false;
    Object.keys(c).forEach(function (f) {
      var v = c[f]; if (v == null || v === '') return;
      if (JSON.stringify(S[f]) === JSON.stringify(v)) return;
      S[f] = v; chg = true; if (f === 'name') nom = true; if (f === 'piperVoice' || f === 'tts') voix = true;
    });
    if (!chg) return;
    X.saveS(); if (nom && X.applyName) try { X.applyName(); } catch (e) { }
    if (voix && S.tts === 'piper' && MJ.VX && !MJ.VX.hasVoice(S.piperVoice)) X.toast('Voix ' + S.piperVoice + ' choisie sur l\'autre appareil : dites « prends la voix ' + S.piperVoice + ' » pour la télécharger ici.');
    else X.toast('Réglages repris de l\'autre appareil');
  }
  setInterval(envoyer, 3000); setTimeout(envoyer, 1500);
  var prevExtra = MJ.settingsExtra, prevBind = MJ.settingsBind;
  MJ.settingsExtra = function () {
    var e = MAGSync.etat();
    return (prevExtra ? prevExtra() : '') + '<div class="sect" id="f-sync">Synchronisation</div>' +
      '<div class="set"><div class="t">Entre mes appareils<small>' + (MAGSync.actif() ? (e.err ? 'Échec : ' + X.esc(e.err) : e.at ? 'Synchronisé le ' + new Date(e.at).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Activée') : 'Mémoire, carnet, notes et listes identiques sur le téléphone, la tablette et le PC (chiffrés)') + '</small></div><button class="btn sm" id="sSync">' + (MAGSync.actif() ? 'Gérer' : 'Activer') + '</button></div>';
  };
  MJ.settingsBind = function (b) {
    if (prevBind) prevBind(b);
    var x = document.getElementById('sSync'); if (x) x.onclick = function () { var c = document.getElementById('shX'); if (c) c.click(); MAGSync.ouvrir(); };
  };
})();
