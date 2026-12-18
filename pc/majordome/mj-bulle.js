/* COPIE GÉNÉRÉE par pc/build-pc.py depuis applis/www-majordome/mj-bulle.js : ne pas modifier ici. */
/* =====================================================================
   Majordome › Bulle flottante (téléphone Android : MajordomeBulle.java).
   Une petite sphère animée reste par-dessus les autres applis. Un appui : Majordome s'ouvre et écoute, répond,
   puis rend la main à l'appli d'avant. On la déplace du doigt ; on la ferme en la glissant sur la croix en bas.
   « Affiche la bulle », « cache la bulle », ou Réglages › Bulle flottante. Il faut l'autorisation
   « Affichage par-dessus les autres applis » (Android la demande une fois).
   ===================================================================== */
(function () {
  'use strict';
  var MJ = window.Majordome; if (!MJ || !MJ._) return;
  var X = MJ._, S = X.S, B = X.B;
  if (!X.ANDROID || !B || !B.bulle) return;
  function J(s) { try { return JSON.parse(s) || {}; } catch (e) { return {}; } }
  function etat() { return J(B.bulle('etat')); }
  function afficher(on, dire) {
    var r = J(B.bulle(on ? 'on' : 'off'));
    S.bulle = on; X.saveS();
    if (on && r.autorise === false) {
      if (dire !== false) X.answer('Pour afficher la bulle, autorisez Majordome à s\'afficher par-dessus les autres applis, puis redemandez.');
      try { B.fix('overlay'); } catch (e) { }
      return false;
    }
    if (dire !== false) X.answer(on ? 'Voici ma bulle : touchez-la pour me parler, depuis n\'importe quelle appli.' : 'Bulle masquée.');
    return true;
  }
  // au démarrage : la bulle revient si elle était affichée
  if (S.bulle) setTimeout(function () { var e = etat(); if (e.autorise) B.bulle('on'); }, 1500);
  // demande venue de la bulle : après la réponse, retour à l'appli d'avant
  var prevAssist = MJ.onAssist;
  MJ.onAssist = function () { if (prevAssist) try { prevAssist(); } catch (e) { } try { if (B.bulleVient && B.bulleVient()) MJ.backAfter = true; } catch (e) { } };
  // couleur de la sphère selon l'état (écoute, réflexion, réponse)
  var o = MJ.orb;
  if (o && o.state && !o.__bulle) {
    var st0 = o.state; o.state = function (s) { try { if (s === 'listen' || s === 'think' || s === 'speak' || s === 'idle') B.bulle(s); } catch (e) { } return st0.apply(o, arguments); };
    o.__bulle = true;
  }
  // à la voix
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  var prevPre = MJ.preHandle;
  MJ.preHandle = function (text, via) {
    var t = norm(text);
    if (/\b(bulle|bulle flottante)\b/.test(t) && !/\b(pc|ordinateur)\b/.test(t)) {
      if (/\b(cache|caches|enleve|retire|masque|ferme|supprime|arrete|desactive|plus de)\b/.test(t)) { afficher(false); return true; }
      if (/\b(affiche|montre|mets|active|ouvre|remets|lance|veux)\b/.test(t)) { afficher(true); return true; }
    }
    return prevPre ? prevPre(text, via) : false;
  };
  // réglages
  var prevExtra = MJ.settingsExtra, prevBind = MJ.settingsBind;
  MJ.settingsExtra = function () {
    var e = etat();
    return (prevExtra ? prevExtra() : '') + '<div class="sect" id="f-bulle">Bulle flottante</div>' +
      '<div class="set"><div class="t">Bulle par-dessus les autres applis<small>' + (e.autorise === false ? 'Il faut d\'abord autoriser l\'affichage par-dessus les autres applis' : 'Touchez-la pour me parler de n\'importe où ; glissez-la sur la croix pour la fermer') + '</small></div><label class="sw"><input type="checkbox" id="bulleOn"' + (e.on ? ' checked' : '') + '><span></span></label></div>';
  };
  MJ.settingsBind = function (b) {
    if (prevBind) prevBind(b);
    var c = document.getElementById('bulleOn');
    if (c) c.onchange = function () { if (!afficher(this.checked, false) && this.checked) { this.checked = false; X.toast('Autorisez l\'affichage par-dessus les autres applis, puis réactivez la bulle.'); } };
  };
  if (Array.isArray(X.HELP)) X.HELP.push(['Bulle flottante', ['affiche la bulle', 'cache la bulle']]);
  MJ.bulle = { afficher: afficher };
})();
