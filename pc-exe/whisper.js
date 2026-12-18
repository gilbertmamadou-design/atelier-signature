/* Suite MAG.exe : reconnaissance vocale Whisper, hors ligne, sur le PC.
   - Moteur : whisper.cpp (whisper-server.exe, fabriqué par la GitHub Action « suite-exe », dossier resources/whisper).
   - Modèle : téléchargé une fois depuis Hugging Face (ggerganov/whisper.cpp) dans %APPDATA%\Suite MAG\whisper\,
     puis tout se fait sur l'ordinateur : l'audio ne quitte jamais le PC.
       rapide  : ggml-base-q5_1.bin   (≈ 60 Mo, réponse quasi immédiate, moins précis)
       precis  : ggml-small-q5_1.bin  (≈ 190 Mo, conseillé : bon français, 1 à 2 s)
       max     : ggml-medium-q5_0.bin (≈ 540 Mo, le plus juste, plus lent)
   - Le serveur whisper.cpp est lancé à la première écoute (127.0.0.1, port libre), garde le modèle en mémoire,
     et s'arrête après 15 minutes sans demande (la mémoire est rendue) ; il redémarre tout seul à la demande suivante.
   - La page envoie l'audio de la commande (PCM 16 bits, 16 kHz, mono) ; le texte revient en quelques secondes.
   Événements vers les pages : « whisper-ev » (état, progression du téléchargement). */
'use strict';
const { net, BrowserWindow } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const HF = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/';
const MODELES = {
  rapide: { fichier: 'ggml-base-q5_1.bin', taille: 59707625, nom: 'Rapide (base)' },
  precis: { fichier: 'ggml-small-q5_1.bin', taille: 190085487, nom: 'Précis (small)' },
  max: { fichier: 'ggml-medium-q5_0.bin', taille: 539212467, nom: 'Très précis (medium)' }
};
// phrase d'amorce : vocabulaire de Majordome (aide Whisper à écrire ces mots comme il faut)
const AMORCE = 'Majordome, allume la lumière du salon. Ferme les volets. Quelle heure est-il ? Météo à Lamanon, vent et rafales. ' +
  'Mets un minuteur de dix minutes. Rappelle-moi la formation échafaudage chez CFM. Lance la présentation. Prix du gazole.';
// phrases que Whisper « invente » sur du silence ou du bruit (sous-titres de vidéos) : on les ignore
const FANTOMES = [/sous-?titr/i, /amara\.org/i, /merci d'avoir regard/i, /abonnez-vous/i, /^\W*(musique|applaudissements|rires|silence|bruit)\W*$/i,
  /^\W*\[.*\]\W*$/, /^\W*\(.*\)\W*$/, /^\W*(\.|…|,)+\W*$/, /^\W*(merci|merci\.)\W*$/i, /^\W*(au revoir|bonne journée)\W*$/i];

module.exports = function (app, ipcMain) {
  const DIR = path.join(app.getPath('userData'), 'whisper');
  const CONF = path.join(DIR, 'whisper.json');
  try { fs.mkdirSync(DIR, { recursive: true }); } catch (e) { }
  const EXE = process.platform === 'win32' ? 'whisper-server.exe' : 'whisper-server';
  const BIN = app.isPackaged ? path.join(process.resourcesPath, 'whisper', EXE) : path.join(__dirname, 'build', 'whisper', EXE);
  let conf = { modele: '' };
  try { conf = Object.assign(conf, JSON.parse(fs.readFileSync(CONF, 'utf8'))); } catch (e) { }
  function save() { try { fs.writeFileSync(CONF, JSON.stringify(conf)); } catch (e) { } }
  function chemin(id) { return MODELES[id] ? path.join(DIR, MODELES[id].fichier) : ''; }
  function installe(id) { try { return fs.statSync(chemin(id)).size > 20e6; } catch (e) { return false; } }
  if (conf.modele && !installe(conf.modele)) { conf.modele = ''; save(); }

  let dl = null;           // téléchargement en cours : { id, recu, total, ctl }
  let srv = null;          // serveur : { proc, port, id, pret: Promise }
  let veille = 0;          // minuterie d'arrêt du serveur inutilisé
  let derniere = '';       // dernière erreur

  function etat() {
    return {
      dispo: fs.existsSync(BIN),
      state: dl ? 'downloading' : conf.modele && installe(conf.modele) ? 'ready' : derniere && !conf.modele ? 'error' : 'none',
      modele: conf.modele || '', progress: dl && dl.total ? dl.recu / dl.total : 0, msg: derniere,
      modeles: Object.keys(MODELES).map((k) => ({ id: k, nom: MODELES[k].nom, taille: MODELES[k].taille, installe: installe(k) })),
      actif: !!(srv && srv.ok)
    };
  }
  function diffuser() {
    const e = JSON.stringify(etat());
    BrowserWindow.getAllWindows().forEach((w) => { try { if (!w.isDestroyed()) w.webContents.send('whisper-ev', e); } catch (x) { } });
  }

  /* ---------------- Téléchargement du modèle ---------------- */
  async function telecharger(id) {
    if (!MODELES[id]) return { ok: false, err: 'modèle inconnu' };
    if (dl) return { ok: false, err: 'un téléchargement est déjà en cours' };
    const dest = chemin(id), part = dest + '.part';
    dl = { id, recu: 0, total: MODELES[id].taille };
    derniere = ''; diffuser();
    let dernierEnvoi = 0;
    try {
      const r = await net.fetch(HF + MODELES[id].fichier, { headers: { 'user-agent': 'SuiteMAG/1.0 (majordome)' } });
      if (!r.ok || !r.body) throw new Error('réponse ' + r.status);
      dl.total = +r.headers.get('content-length') || dl.total;
      const out = fs.createWriteStream(part);
      const rd = r.body.getReader();
      for (;;) {
        const x = await rd.read();
        if (x.done) break;
        if (!dl) throw new Error('annulé');
        out.write(Buffer.from(x.value));
        dl.recu += x.value.length;
        if (Date.now() - dernierEnvoi > 400) { dernierEnvoi = Date.now(); diffuser(); }
      }
      await new Promise((ok, ko) => out.end((e) => (e ? ko(e) : ok())));
      // fichier ggml : commence par « lmgg »
      const fd = fs.openSync(part, 'r'), b = Buffer.alloc(4); fs.readSync(fd, b, 0, 4, 0); fs.closeSync(fd);
      if (b.toString('latin1') !== 'lmgg' || fs.statSync(part).size < 20e6) throw new Error('fichier reçu incomplet ou invalide');
      fs.renameSync(part, dest);
      conf.modele = id; save();
      arreter();      // le serveur repartira avec le nouveau modèle
      dl = null; diffuser();
      return { ok: true };
    } catch (e) {
      try { fs.unlinkSync(part); } catch (x) { }
      derniere = 'Téléchargement impossible : ' + String(e && e.message || e) + '. Vérifiez la connexion internet et réessayez.';
      dl = null; diffuser();
      return { ok: false, err: derniere };
    }
  }

  /* ---------------- Serveur whisper.cpp ---------------- */
  function portLibre() {
    return new Promise((ok, ko) => { const s = require('net').createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); s.on('error', ko); });
  }
  function arreter() {
    clearTimeout(veille);
    if (srv && srv.proc) { try { srv.proc.kill(); } catch (e) { } }
    srv = null;
  }
  function attendre(port, ms) {
    const fin = Date.now() + ms;
    return new Promise((ok, ko) => {
      (function essai() {
        // /health : 200 quand le modèle est chargé, 503 pendant le chargement
        const req = http.get({ host: '127.0.0.1', port, path: '/health', timeout: 1500 }, (res) => { res.resume(); if (res.statusCode === 200) ok(); else if (Date.now() > fin) ko(new Error('le moteur Whisper ne démarre pas')); else setTimeout(essai, 300); });
        req.on('error', () => { if (Date.now() > fin) ko(new Error('le moteur Whisper ne démarre pas')); else setTimeout(essai, 300); });
        req.on('timeout', () => { req.destroy(); });
      })();
    });
  }
  async function demarrer() {
    if (srv && srv.id === conf.modele && srv.proc && srv.proc.exitCode === null) return srv.pret;
    arreter();
    if (!fs.existsSync(BIN)) throw new Error('moteur Whisper absent de cette version du programme');
    if (!conf.modele || !installe(conf.modele)) throw new Error('modèle Whisper non installé');
    const port = await portLibre();
    const fils = Math.max(2, Math.min(8, (os.cpus() || []).length > 4 ? Math.floor(os.cpus().length / 2) : (os.cpus() || []).length || 4));
    const args = ['-m', chemin(conf.modele), '-l', 'fr', '-t', String(fils), '--host', '127.0.0.1', '--port', String(port), '-nt', '-sns'];
    const proc = spawn(BIN, args, { cwd: path.dirname(BIN), windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
    let log = '';
    proc.stderr.on('data', (d) => { log = (log + d.toString()).slice(-4000); });
    const s = { proc, port, id: conf.modele, ok: false };
    s.pret = attendre(port, 60000).then(() => { s.ok = true; diffuser(); return s; }, (e) => { try { proc.kill(); } catch (x) { } throw new Error(e.message + (log ? ' (' + log.split('\n').filter(Boolean).slice(-2).join(' ') + ')' : '')); });
    proc.on('exit', () => { if (srv === s) { srv = null; diffuser(); } });
    srv = s;
    return s.pret;
  }
  function relancerVeille() { clearTimeout(veille); veille = setTimeout(() => { arreter(); diffuser(); }, 15 * 60000); }

  function wav(pcm, rate) {
    const h = Buffer.alloc(44), n = pcm.length;
    h.write('RIFF', 0); h.writeUInt32LE(36 + n, 4); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16);
    h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
    h.write('data', 36); h.writeUInt32LE(n, 40);
    return Buffer.concat([h, pcm]);
  }
  function nettoyer(t) {
    t = String(t || '').replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*/g, ' ').replace(/\s+/g, ' ').trim();
    if (FANTOMES.some((r) => r.test(t))) return '';
    // l'amorce recopiée telle quelle (arrive sur du silence)
    if (t.length > 25 && AMORCE.indexOf(t.slice(0, 25)) >= 0) return '';
    return t;
  }
  async function transcrire(buf, rate, amorce) {
    const t0 = Date.now();
    const pcm = Buffer.from(buf instanceof ArrayBuffer ? new Uint8Array(buf) : buf);
    if (pcm.length < 16000 * 2 * 0.3) return { ok: true, text: '', ms: 0 };   // moins de 0,3 s
    const s = await demarrer();
    clearTimeout(veille);
    const fd = new FormData();
    fd.append('file', new Blob([wav(pcm, rate || 16000)], { type: 'audio/wav' }), 'commande.wav');
    fd.append('temperature', '0.0');
    fd.append('temperature_inc', '0.2');
    fd.append('response_format', 'json');
    fd.append('prompt', String(amorce || AMORCE).slice(0, 600));
    try {
      const r = await fetch('http://127.0.0.1:' + s.port + '/inference', { method: 'POST', body: fd, signal: AbortSignal.timeout(45000) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j.error) throw new Error(j.error || ('réponse ' + r.status));
      relancerVeille();
      return { ok: true, text: nettoyer(j.text), brut: String(j.text || '').trim(), ms: Date.now() - t0 };
    } catch (e) {
      relancerVeille();
      return { ok: false, err: 'Whisper : ' + String(e && e.message || e) };
    }
  }

  ipcMain.handle('whisper-etat', () => etat());
  ipcMain.handle('whisper-telecharger', (e, id) => telecharger(String(id || 'precis')));
  ipcMain.handle('whisper-annuler', () => { dl = null; diffuser(); return etat(); });
  ipcMain.handle('whisper-choisir', (e, id) => { if (installe(id)) { conf.modele = id; save(); arreter(); } diffuser(); return etat(); });
  ipcMain.handle('whisper-supprimer', (e, id) => {
    if (!MODELES[id]) return etat();
    if (conf.modele === id) { arreter(); conf.modele = Object.keys(MODELES).find((k) => k !== id && installe(k)) || ''; save(); }
    try { fs.unlinkSync(chemin(id)); } catch (x) { }
    diffuser(); return etat();
  });
  // préchauffage : le serveur charge le modèle avant la première commande (Majordome ouvert avec Whisper choisi)
  ipcMain.handle('whisper-prechauffer', () => demarrer().then(() => { relancerVeille(); return { ok: true }; }, (e) => ({ ok: false, err: String(e.message || e) })));
  ipcMain.handle('whisper-transcrire', (e, buf, rate, amorce) => transcrire(buf, rate, amorce).catch((x) => ({ ok: false, err: String(x && x.message || x) })));
  app.on('before-quit', arreter);
  app.on('will-quit', arreter);
  return { etat, arreter };
};
