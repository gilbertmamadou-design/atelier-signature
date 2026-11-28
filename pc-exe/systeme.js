/* Panneau « Système » de l'écran Jarvis / Majordome dans Suite MAG.exe : l'état de la machine, lu par le programme.
   Sans module à installer : os (processeur, mémoire, durée allumée, réseau local), fs.statfs (disques),
   netstat -e (débit réseau, Windows), app.getGPUInfo (nom de la carte graphique).
   Lecture seule : rien n'est modifié sur la machine. La page demande toutes les 2 s environ (ipc 'systeme'). */
const os = require('os');
const fs = require('fs');
const { execFile } = require('child_process');

module.exports = function (app, ipcMain) {
  let prevCpu = null, prevNet = null, drives = [], drivesAt = 0, gpu = null, netBusy = false, lastNet = { down: 0, up: 0 };

  function cpuPct() {
    const c = os.cpus(); let idle = 0, tot = 0;
    c.forEach((x) => { const t = x.times; idle += t.idle; tot += t.user + t.nice + t.sys + t.idle + t.irq; });
    let p = 0;
    if (prevCpu && tot > prevCpu.tot) p = 100 * (1 - (idle - prevCpu.idle) / (tot - prevCpu.tot));
    prevCpu = { idle, tot };
    return Math.max(0, Math.min(100, p));
  }
  async function disques() {
    if (Date.now() - drivesAt > 60000 || !drives.length) {
      drivesAt = Date.now();
      const l = process.platform === 'win32' ? 'CDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((d) => d + ':\\') : ['/'];
      const ok = [];
      await Promise.all(l.map((p) => fs.promises.access(p).then(() => ok.push(p), () => { })));
      drives = ok.sort();
    }
    const out = [];
    for (const p of drives) {
      try {
        const s = await fs.promises.statfs(p);
        const total = s.blocks * s.bsize, libre = s.bavail * s.bsize;
        if (total > 0) out.push({ nom: process.platform === 'win32' ? p.slice(0, 2) : p, total, libre, systeme: process.platform === 'win32' ? p.toUpperCase() === (process.env.SystemDrive || 'C:').toUpperCase() + '\\' : true });
      } catch (e) { }
    }
    return out;
  }
  // débit réseau : octets reçus / envoyés (toutes cartes) entre deux lectures
  function reseau() {
    if (process.platform !== 'win32' || netBusy) return;
    netBusy = true;
    execFile('netstat', ['-e'], { windowsHide: true, timeout: 4000 }, (err, out) => {
      netBusy = false; if (err || !out) return;
      const l = String(out).split(/\r?\n/).find((x) => /^\s*(Octets|Bytes)\b/i.test(x)); if (!l) return;
      const n = l.replace(/[  ]/g, '').match(/\d+/g); if (!n || n.length < 2) return;
      const rx = +n[0], tx = +n[1], t = Date.now();
      if (prevNet && t > prevNet.t && rx >= prevNet.rx && tx >= prevNet.tx) { const s = (t - prevNet.t) / 1000; lastNet = { down: (rx - prevNet.rx) / s, up: (tx - prevNet.tx) / s }; }
      prevNet = { rx, tx, t };
    });
  }
  async function carteGraphique() {
    if (gpu !== null) return gpu;
    gpu = '';
    try {
      const i = await app.getGPUInfo('complete');
      const r = (i && i.auxAttributes && i.auxAttributes.glRenderer) || '';
      const m = /ANGLE \(([^,]+),\s*([^(,]+?)(?:\s*\(0x[0-9a-f]+\))?\s*(?:Direct3D|D3D|OpenGL|Vulkan|,|\))/i.exec(r);
      gpu = (m ? m[2] : r).replace(/\(R\)|\(TM\)/gi, '').trim().slice(0, 80);
    } catch (e) { }
    return gpu;
  }
  function ipLocale() {
    const n = os.networkInterfaces();
    for (const k of Object.keys(n)) for (const a of n[k] || []) if (a.family === 'IPv4' && !a.internal && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)) return a.address;
    return '';
  }
  cpuPct(); reseau();
  ipcMain.handle('systeme', async () => {
    reseau();
    const c = os.cpus();
    return {
      cpu: cpuPct(), cpuNom: (c[0] && c[0].model || '').replace(/\(R\)|\(TM\)|CPU|Processor|\s+@.*$/gi, '').replace(/\s+/g, ' ').trim(),
      coeurs: c.length, mhz: c[0] ? c[0].speed : 0,
      ramTotal: os.totalmem(), ramLibre: os.freemem(),
      disques: await disques(),
      down: lastNet.down, up: lastNet.up,
      allume: os.uptime(), machine: os.hostname(),
      // Windows 11 se présente encore comme « Windows 10 » : numéro de build 22000 et plus
      os: (os.version ? os.version() : os.type()).replace(/Windows 10/, process.platform === 'win32' && +os.release().split('.')[2] >= 22000 ? 'Windows 11' : 'Windows 10'),
      ip: ipLocale(), gpu: await carteGraphique()
    };
  });
};
