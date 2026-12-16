/* Majordome sur PC : ouvrir les applis de la Suite et les programmes de Windows à la voix.
   - Applis de la Suite : fenêtre ouverte par le programme lui-même (pas de lien à toucher : la page n'a pas le droit
     d'ouvrir une fenêtre sans clic, le programme si). ipc « appli-ouvrir » (id d'appli + paramètres).
   - Programmes et applis de Windows : liste du menu Démarrer (PowerShell Get-StartApps : programmes classiques et applis
     du Microsoft Store), gardée 10 minutes ; lancement par « shell:AppsFolder\<AppID> », seulement pour un AppID de cette liste.
   - Paramètres de Windows : une liste fermée d'adresses « ms-settings: ».
   - Liens internet (https) : navigateur par défaut. */
'use strict';
const { execFile, spawn } = require('child_process');

const REGLAGES = {   // mêmes noms que SETSUB de mj-nlu.js (« ouvre les paramètres Wi-Fi »)
  settings: 'ms-settings:', wifi: 'ms-settings:network-wifi', bluetooth: 'ms-settings:bluetooth', battery: 'ms-settings:batterysaver', display: 'ms-settings:display',
  sound: 'ms-settings:sound', apps: 'ms-settings:appsfeatures', location: 'ms-settings:privacy-location', storage: 'ms-settings:storagesense',
  security: 'ms-settings:windowsdefender', a11y: 'ms-settings:easeofaccess', date: 'ms-settings:dateandtime', lang: 'ms-settings:regionlanguage',
  network: 'ms-settings:network-status', airplane: 'ms-settings:network-airplanemode', update: 'ms-settings:windowsupdate', printers: 'ms-settings:printers'
};
// entrées du menu Démarrer qui ne sont pas des programmes (désinstalleurs, aides, sites…)
const BRUIT = /(d[ée]sinstall|uninstall|\bremove\b|readme|lisez[- ]moi|\baide\b|\bhelp\b|documentation|manuel|release notes|notes de version|licen[cs]e|site web|website|\bfaq\b)/i;

module.exports = function (app, ipcMain, shell, ouvrirAppli, appliExiste) {
  let cache = null, quand = 0, enCours = null;
  function lire() {
    if (process.platform !== 'win32') return Promise.resolve([]);
    if (cache && Date.now() - quand < 10 * 60000) return Promise.resolve(cache);
    if (enCours) return enCours;
    const ps = '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-StartApps | Select-Object Name,AppID | ConvertTo-Json -Compress';
    enCours = new Promise((res) => {
      execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', ps], { windowsHide: true, timeout: 20000, maxBuffer: 8 * 1024 * 1024, encoding: 'utf8' }, (err, out) => {
        let l = [];
        try { l = JSON.parse(String(out || '').trim() || '[]'); if (!Array.isArray(l)) l = [l]; } catch (e) { l = []; }
        l = l.filter((a) => a && a.Name && a.AppID && !BRUIT.test(a.Name) && !/^https?:/i.test(a.AppID) && !/\.(txt|chm|pdf|html?|url|rtf)$/i.test(a.AppID))
          .map((a) => ({ name: String(a.Name), id: String(a.AppID) }));
        // doublons de nom : on garde le premier
        const vu = new Set(); l = l.filter((a) => { const k = a.name.toLowerCase(); if (vu.has(k)) return false; vu.add(k); return true; });
        if (l.length || !cache) { cache = l; quand = Date.now(); }
        enCours = null; res(cache);
      });
    });
    return enCours;
  }
  setTimeout(() => { lire().catch(() => { }); }, 8000);   // liste prête avant la première demande

  ipcMain.handle('windows-applis', () => lire());
  ipcMain.handle('windows-lancer', async (e, id) => {
    const l = await lire(), a = l.find((x) => x.id === String(id || ''));
    if (!a) return { ok: false, err: 'Programme inconnu.' };
    try {
      const c = spawn('explorer.exe', ['shell:AppsFolder\\' + a.id], { detached: true, stdio: 'ignore', windowsHide: false });
      c.on('error', () => { }); c.unref();
      return { ok: true, nom: a.name };
    } catch (x) { return { ok: false, err: String(x && x.message || x) }; }
  });
  ipcMain.handle('windows-reglage', async (e, what) => {
    const u = REGLAGES[String(what || '')]; if (!u) return { ok: false, err: 'Réglage inconnu.' };
    try { await shell.openExternal(u); return { ok: true }; } catch (x) { return { ok: false, err: String(x && x.message || x) }; }
  });
  // appli de la Suite : le programme ouvre sa fenêtre (paramètres d'adresse limités à des lettres, chiffres, = et &)
  ipcMain.handle('appli-ouvrir', (e, id, q) => {
    id = String(id || ''); q = String(q || '');
    if (!/^[a-z0-9-]+$/.test(id) || !appliExiste(id)) return { ok: false, err: 'Appli inconnue.' };
    if (q && !/^[a-zA-Z0-9=&_.-]{1,200}$/.test(q)) q = '';
    try { ouvrirAppli(id, q); return { ok: true }; } catch (x) { return { ok: false, err: String(x && x.message || x) }; }
  });
  ipcMain.handle('lien-ouvrir', async (e, url) => {
    url = String(url || '');
    if (!/^https:\/\/[^\s]+$/i.test(url)) return { ok: false, err: 'Lien refusé.' };
    try { await shell.openExternal(url); return { ok: true }; } catch (x) { return { ok: false, err: String(x && x.message || x) }; }
  });
};
