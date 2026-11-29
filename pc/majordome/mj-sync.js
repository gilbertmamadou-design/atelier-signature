/* COPIE GÉNÉRÉE par pc/build-pc.py depuis applis/www-majordome/mj-sync.js : ne pas modifier ici. */
/* Majordome : synchronisation entre appareils (mag-sync.js).
   Synchronisés : mémoire personnelle, carnet, habitudes repérées, notes et listes.
   Restent propres à chaque appareil : réglages (voix, micro, écran…), alarmes et minuteurs, maison (Hue, TaHoma), historique.
   Réglages › Synchronisation ouvre la fenêtre commune (clé GitHub + phrase secrète). */
(function () {
  'use strict';
  var MJ = window.Majordome; if (!MJ || !MJ._ || !window.MAGSync) return;
  if (/[?&]cerveau=1/.test(location.search)) return;   // fenêtre cachée de Suite MAG.exe : la fenêtre visible s'en charge
  var X = MJ._;
  MAGSync.app({
    id: 'majordome', nom: 'Majordome (mémoire, carnet, notes et listes, habitudes)',
    cles: [{ k: 'majordome:memoire', t: 'list' }, { k: 'majordome:carnet', t: 'list' }, { k: 'majordome:habitudes', t: 'list' }, { k: 'majordome:listes', t: 'doc' }],
    appliquer: function (keys) { if (keys.indexOf('majordome:listes') >= 0 && MJ.reloadLists) MJ.reloadLists(); }
  });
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
