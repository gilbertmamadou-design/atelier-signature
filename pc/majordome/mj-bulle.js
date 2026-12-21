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
  var NCOUL = ['#ffb84d', '#8fd3ff', '#ff7aa8', '#9dff9d', '#c3a6ff', '#ffe066', '#ff6b4a', '#e8eef7'];
  function nova(on) { B.bulle('look:' + (on ? 'nova' : 'sphere')); }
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
    // « affiche Nova partout », « mets Nova en bulle », « cache Nova »
    if (/\bnova\b/.test(t) && /\b(bulle|partout|par dessus|ecran|ecrans|affiche|montre|mets|cache|enleve|retire)\b/.test(t)) {
      if (/\b(cache|enleve|retire|masque|ferme|arrete|desactive|plus de)\b/.test(t)) { afficher(false, false); X.answer('Nova se repose. Dites « affiche Nova partout » pour la faire revenir.'); return true; }
      nova(true); if (afficher(true, false)) X.answer('Voici Nova ! Elle flotte par-dessus vos applis : touchez-la pour me parler, glissez-la sur la croix pour la fermer.');
      else X.answer('Pour afficher Nova par-dessus vos applis, autorisez Majordome à s\'afficher par-dessus les autres applis, puis redemandez.');
      return true;
    }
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
      '<div class="set"><div class="t">Bulle par-dessus les autres applis<small>' + (e.autorise === false ? 'Il faut d\'abord autoriser l\'affichage par-dessus les autres applis' : 'Touchez-la pour me parler de n\'importe où ; glissez-la sur la croix pour la fermer') + '</small></div><label class="sw"><input type="checkbox" id="bulleOn"' + (e.on ? ' checked' : '') + '><span></span></label></div>' +
      '<div class="set"><div class="t">Apparence de la bulle<small>Nova, la mascotte de Socle, flotte, cligne des yeux et vous fait coucou</small></div><select class="in" id="bulleLook"><option value="sphere"' + (e.look !== 'nova' ? ' selected' : '') + '>Sphère</option><option value="nova"' + (e.look === 'nova' ? ' selected' : '') + '>Nova</option></select></div>' +
      '<div class="set" id="bulleCols"' + (e.look === 'nova' ? '' : ' style="display:none"') + '><div class="t">Couleur de Nova</div><div style="display:flex;flex-wrap:wrap;gap:8px">' + NCOUL.map(function (c) { return '<button class="ncol" data-col="' + c + '" aria-label="Couleur ' + c + '" style="width:30px;height:30px;border-radius:50%;background:' + c + ';border:3px solid ' + (String(e.col).toLowerCase() === c ? '#fff' : 'transparent') + '"></button>'; }).join('') + '</div></div>';
  };
  MJ.settingsBind = function (b) {
    if (prevBind) prevBind(b);
    var c = document.getElementById('bulleOn');
    if (c) c.onchange = function () { if (!afficher(this.checked, false) && this.checked) { this.checked = false; X.toast('Autorisez l\'affichage par-dessus les autres applis, puis réactivez la bulle.'); } };
    var lk = document.getElementById('bulleLook'), cols = document.getElementById('bulleCols');
    if (lk) lk.onchange = function () { nova(this.value === 'nova'); if (cols) cols.style.display = this.value === 'nova' ? '' : 'none'; X.toast(this.value === 'nova' ? 'Nova flottera par-dessus vos applis' : 'Bulle en sphère'); };
    if (cols) cols.onclick = function (ev) { var b = ev.target.closest('[data-col]'); if (!b) return; B.bulle('col:' + b.dataset.col); [].forEach.call(cols.querySelectorAll('[data-col]'), function (x) { x.style.borderColor = x === b ? '#fff' : 'transparent'; }); };
  };
  if (Array.isArray(X.HELP)) X.HELP.push(['Bulle flottante', ['affiche la bulle', 'cache la bulle', 'affiche Nova partout', 'cache Nova']]);
  MJ.bulle = { afficher: afficher, nova: nova };
})();
