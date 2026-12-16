/* COPIE GÉNÉRÉE par pc/build-pc.py depuis applis/www-majordome/mj-telecommande.js : ne pas modifier ici. */
/* =====================================================================
   Majordome › Télécommande du PC depuis le téléphone (synchronisation chiffrée, mag-sync.js).
   Téléphone : « lance la formation F3 sur le PC », « sur l'ordinateur, ouvre Chrome », « lance un quiz sur le harnais sur le PC ».
     L'ordre part chiffré dans le gist de synchronisation (canal « pc ») ; le PC répond (canal « pc-rep ») et le téléphone
     dit la réponse (« Le PC répond : j'ouvre Chrome »).
   PC (programme Suite MAG) : Majordome regarde les ordres toutes les 10 secondes (requête conditionnelle : presque rien
     ne transite tant qu'il n'y a pas d'ordre), exécute chaque ordre récent une seule fois, comme si on le lui disait.
     Le programme garde Majordome en marche (caché) pour écouter, tant qu'il est ouvert (pc-exe/main.js, « telecommande »).
   Seuls les appareils qui ont la phrase secrète de la synchro peuvent écrire un ordre (chiffrement AES-GCM).
   ===================================================================== */
(function () {
  'use strict';
  var MJ = window.Majordome; if (!MJ || !MJ._ || !window.MAGSync || !MAGSync.canalLire) return;
  var X = MJ._, S = X.S, esc = X.esc, PCEXE = !!window.MAGEXE;
  var CERVEAU = /[?&]cerveau=1/.test(location.search);
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  var VIE = 3 * 60000;   // un ordre plus vieux que 3 minutes n'est plus exécuté

  /* =========================== Téléphone (ou autre appareil) : envoyer =========================== */
  var PC_MOTS = '(?:le |l |mon )?(?:pc|p c|ordinateur|ordi|bureau|poste)';
  var reFin = new RegExp('^(.+?)\\s+(?:sur|a|au|dans|depuis|via) ' + PC_MOTS + '$'), reDebut = new RegExp('^(?:sur|au|dans) ' + PC_MOTS + '\\s+(?:,\\s*)?(.+)$');
  function ordreDit(t) {
    var m = reFin.exec(t) || reDebut.exec(t); if (!m) return null;
    var c = m[1].trim().replace(/^(?:dis au pc de |demande au pc de |dis a l ordinateur de )/, '');
    return c.split(' ').length >= 1 && !/^(?:qu est ce qu il y a|combien|est ce qu il y a|il y a)\b/.test(c) ? c : null;
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function envoyer(cmd, brut) {
    if (!MAGSync.pret()) return X.answer('Pour piloter le PC depuis ici, réglez d\'abord la synchronisation sur les deux appareils : Réglages, Synchronisation.').done;
    var id = uid();
    X.toast('J\'envoie au PC…');
    return MAGSync.canalLire('pc').catch(function () { return null; }).then(function (o) {
      var l = ((o && o.l) || []).filter(function (x) { return x && x.at > Date.now() - 3600000; }).slice(-9);
      l.push({ id: id, at: Date.now(), text: brut || cmd, de: X.ANDROID ? 'téléphone' : 'appareil' });
      return MAGSync.canalEcrire('pc', { l: l });
    }).then(function () {
      var c = X.answer({ say: 'C\'est envoyé au PC.', html: '<p>Envoyé au PC : « ' + esc(brut || cmd) + ' »</p><p class="note">J\'attends sa réponse…</p>', k: 'PC' });
      attendre(id, c);
      return c.done;
    }, function (e) { return X.answer('Je n\'ai pas pu joindre le PC : ' + (e && e.message || e) + '.').done; });
  }
  // réponse du PC : on regarde quelques fois pendant 50 secondes
  function attendre(id, carte) {
    var n = 0;
    (function encore() {
      setTimeout(function () {
        MAGSync.canalLire('pc-rep').then(function (o) {
          var r = ((o && o.l) || []).filter(function (x) { return x && x.id === id; })[0];
          if (r) {
            var t = String(r.rep || '').trim();
            X.answer({ say: t ? 'Le PC répond : ' + t : 'Le PC a reçu l\'ordre.', k: 'PC' });
            var nt = carte && carte.querySelector && carte.querySelector('.note'); if (nt) nt.textContent = t ? 'Le PC répond : ' + t : 'Reçu par le PC.';
            return;
          }
          if (++n < 8) encore();
          else { var nt2 = carte && carte.querySelector && carte.querySelector('.note'); if (nt2) nt2.textContent = 'Pas de réponse du PC : Suite MAG est-il ouvert, avec la synchronisation réglée ?'; }
        }, function () { if (++n < 8) encore(); });
      }, n === 0 ? 9000 : 6000);
    })();
  }
  if (!PCEXE) {
    var prevPre = MJ.preHandle;
    MJ.preHandle = function (text, via) {
      var t = norm(text).replace(/^(?:ok |dis |hey |alors |euh )*/, '');
      var nom = norm(S.name || 'majordome'); if (nom) t = t.replace(new RegExp('^(?:' + nom + '|majordome|jarvis)\\s+'), '');
      var c = ordreDit(t);
      if (c) {
        // l'ordre est envoyé tel qu'il a été dit, sans « sur le PC » (le PC l'exécute comme si on le lui disait)
        var brut = String(text).replace(/[\s,]*(?:sur|à|a|au|dans|depuis|via)\s+(?:le |l'|l’|mon )?(?:pc|p\.?c\.?|ordinateur|ordi|bureau|poste)\s*[.!?]*\s*$/i, '').replace(/^\s*(?:sur|au|dans)\s+(?:le |l'|l’|mon )?(?:pc|ordinateur|ordi|bureau|poste)\s*,?\s*/i, '').trim();
        envoyer(c, brut || c); return true;
      }
      return prevPre ? prevPre(text, via) : false;
    };
    MJ.ordreDit = ordreDit;
    if (Array.isArray(X.HELP)) X.HELP.push(['Piloter le PC', ['lance la musique sur le PC', 'lance la formation F3 sur le PC', 'ouvre Chrome sur le PC', 'lance un quiz sur le harnais sur le PC']]);
    return;
  }

  /* =========================== PC : recevoir et exécuter =========================== */
  function actif() { return S.telecommande !== false && MAGSync.pret(); }
  try { if (window.MAGEXE.telecommande) window.MAGEXE.telecommande(S.telecommande !== false && MAGSync.actif()); } catch (e) { }
  var occupe = false;
  function regarder() {
    if (occupe || !actif()) return;
    occupe = true;
    MAGSync.canalLire('pc').then(function (o) {
      var faits = lsGet('mj:ordres-faits', []), now = Date.now();
      var l = ((o && o.l) || []).filter(function (x) { return x && x.id && faits.indexOf(x.id) < 0 && x.at > now - VIE && x.at < now + 120000; });
      // ordres trop vieux : notés comme vus, jamais exécutés
      ((o && o.l) || []).forEach(function (x) { if (x && x.id && faits.indexOf(x.id) < 0 && !(x.at > now - VIE)) faits.push(x.id); });
      l.forEach(function (x) { faits.push(x.id); });
      lsSet('mj:ordres-faits', faits.slice(-60));
      return l.reduce(function (p, x) { return p.then(function () { return executer(x); }); }, Promise.resolve());
    }).catch(function () { }).then(function () { occupe = false; });
  }
  function executer(x) {
    var avant = MJ.last;
    X.card('<p class="note">Demande du ' + esc(x.de || 'téléphone') + ' : « ' + esc(x.text) + ' »</p>');
    return Promise.resolve(MJ.handle(String(x.text || ''), 'text')).catch(function () { }).then(function () {
      var rep = MJ.last && MJ.last !== avant ? String(MJ.last.a || '') : '';
      return MAGSync.canalLire('pc-rep').catch(function () { return null; }).then(function (o) {
        var l = ((o && o.l) || []).filter(function (y) { return y && y.at > Date.now() - 3600000; }).slice(-9);
        l.push({ id: x.id, at: Date.now(), rep: rep.slice(0, 300) });
        return MAGSync.canalEcrire('pc-rep', { l: l });
      }).catch(function () { });
    });
  }
  setInterval(regarder, 10000); setTimeout(regarder, 4000);
  // réglage
  var prevExtra = MJ.settingsExtra, prevBind = MJ.settingsBind;
  MJ.settingsExtra = function () {
    return (prevExtra ? prevExtra() : '') + '<div class="sect" id="f-tele">Télécommande depuis le téléphone</div>' +
      '<div class="set"><div class="t">Recevoir les ordres du téléphone<small>' + (MAGSync.actif() ? 'Dites au téléphone « lance la musique sur le PC » : j\'exécute ici, tant que Suite MAG est ouvert' : 'Réglez d\'abord la synchronisation (même clé GitHub et même phrase secrète sur les deux appareils)') + '</small></div><label class="sw"><input type="checkbox" id="teleOn"' + (S.telecommande !== false ? ' checked' : '') + '><span></span></label></div>';
  };
  MJ.settingsBind = function (b) {
    if (prevBind) prevBind(b);
    var c = document.getElementById('teleOn');
    if (c) c.onchange = function () { S.telecommande = this.checked; X.saveS(); try { window.MAGEXE.telecommande(this.checked && MAGSync.actif()); } catch (e) { } };
  };
  MJ.telecommande = { regarder: regarder };
  void CERVEAU;
})();
