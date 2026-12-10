/* Formations de MAG Formation 13 dans Suite MAG.exe : catalogue par client et lancement des fichiers.
   - Le dossier racine est « Documents\Formations\Clients pour Formations » (OneDrive compris) ou celui choisi dans l'outil Formations.
   - Sécurité : la page ne donne qu'un identifiant de formation et un type (diaporama, version ludique…) ;
     le chemin vient de ce catalogue, et on vérifie qu'il reste dans le dossier racine.
   - « Projeter » lance PowerPoint en diaporama (POWERPNT.EXE /S, trouvé dans le registre) ; sinon le fichier s'ouvre normalement.
   - Commande vocale de Majordome : « lance la formation aide monteur pour CFM » (ipc 'formations-voix'). */
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile, spawn } = require('child_process');

const CATALOGUE = {
 "mag": {
  "n": "MAG Formation 13",
  "f": [
   {
    "id": "accueil",
    "code": "Accueil",
    "t": "Présentation des formations MAG",
    "q": "tout",
    "main": "MAG Formation 13/Toutes les Formations de MAG/00_Accueil_Formations_MAG.pptx",
    "dir": "MAG Formation 13/Toutes les Formations de MAG/"
   },
   {
    "id": "f1",
    "code": "F1",
    "t": "Harnais et travaux en hauteur",
    "q": "harnais",
    "main": "MAG Formation 13/Toutes les Formations de MAG/F1_Harnais_travaux_en_hauteur.pptx",
    "lud": "MAG Formation 13/Toutes les Formations de MAG/VERSION LUDIQUE 3 NIVEAUX/F1_Harnais_travaux_en_hauteur/F1_Harnais_travaux_en_hauteur_3_niveaux.pptx",
    "dir": "MAG Formation 13/Toutes les Formations de MAG/VERSION LUDIQUE 3 NIVEAUX/F1_Harnais_travaux_en_hauteur"
   },
   {
    "id": "f2",
    "code": "F2",
    "t": "Gestes et postures PSPEE",
    "q": "gestes",
    "main": "MAG Formation 13/Toutes les Formations de MAG/F2_Gestes_et_postures_PSPEE.pptx",
    "lud": "MAG Formation 13/Toutes les Formations de MAG/VERSION LUDIQUE 3 NIVEAUX/F2_Gestes_et_postures_PSPEE/F2_Gestes_et_postures_PSPEE_3_niveaux.pptx",
    "dir": "MAG Formation 13/Toutes les Formations de MAG/VERSION LUDIQUE 3 NIVEAUX/F2_Gestes_et_postures_PSPEE"
   },
   {
    "id": "f3",
    "code": "F3",
    "t": "Aide monteur",
    "q": "montage",
    "main": "MAG Formation 13/Toutes les Formations de MAG/F3_Aide_monteur.pptx",
    "lud": "MAG Formation 13/Toutes les Formations de MAG/VERSION LUDIQUE 3 NIVEAUX/F3_Aide_monteur/F3_Aide_monteur_3_niveaux.pptx",
    "dir": "MAG Formation 13/Toutes les Formations de MAG/VERSION LUDIQUE 3 NIVEAUX/F3_Aide_monteur"
   },
   {
    "id": "f4",
    "code": "F4",
    "t": "Monteur",
    "q": "montage",
    "main": "MAG Formation 13/Toutes les Formations de MAG/F4_Monteur.pptx",
    "lud": "MAG Formation 13/Toutes les Formations de MAG/VERSION LUDIQUE 3 NIVEAUX/F4_Monteur/F4_Monteur_3_niveaux.pptx",
    "dir": "MAG Formation 13/Toutes les Formations de MAG/VERSION LUDIQUE 3 NIVEAUX/F4_Monteur"
   },
   {
    "id": "f5",
    "code": "F5",
    "t": "Échafaudage roulant",
    "q": "roulant",
    "main": "MAG Formation 13/Toutes les Formations de MAG/F5_Echafaudage_roulant.pptx",
    "lud": "MAG Formation 13/Toutes les Formations de MAG/VERSION LUDIQUE 3 NIVEAUX/F5_Echafaudage_roulant/F5_Echafaudage_roulant_3_niveaux.pptx",
    "dir": "MAG Formation 13/Toutes les Formations de MAG/VERSION LUDIQUE 3 NIVEAUX/F5_Echafaudage_roulant"
   },
   {
    "id": "f6",
    "code": "F6",
    "t": "Vérification journalière",
    "q": "verif",
    "main": "MAG Formation 13/Toutes les Formations de MAG/F6_Verification_journaliere.pptx",
    "lud": "MAG Formation 13/Toutes les Formations de MAG/VERSION LUDIQUE 3 NIVEAUX/F6_Verification_journaliere/F6_Verification_journaliere_3_niveaux_avec_exercice_3D.pptx",
    "dir": "MAG Formation 13/Toutes les Formations de MAG/VERSION LUDIQUE 3 NIVEAUX/F6_Verification_journaliere",
    "x3d": "MAG Formation 13/Toutes les Formations de MAG/VERSION LUDIQUE 3 NIVEAUX/F6_Verification_journaliere/Verification_journaliere_3D_MAG.html"
   },
   {
    "id": "f7",
    "code": "F7",
    "t": "Mise en service et réception",
    "q": "reception",
    "main": "MAG Formation 13/Toutes les Formations de MAG/F7_Mise_en_service_et_reception.pptx",
    "lud": "MAG Formation 13/Toutes les Formations de MAG/VERSION LUDIQUE 3 NIVEAUX/F7_Mise_en_service_et_reception/F7_Mise_en_service_et_reception_3_niveaux.pptx",
    "dir": "MAG Formation 13/Toutes les Formations de MAG/VERSION LUDIQUE 3 NIVEAUX/F7_Mise_en_service_et_reception"
   },
   {
    "id": "f8",
    "code": "F8",
    "t": "Aide monteur + gestes et postures",
    "q": "montage",
    "main": "MAG Formation 13/Toutes les Formations de MAG/F8_Aide_monteur_et_gestes_postures.pptx",
    "lud": "MAG Formation 13/Toutes les Formations de MAG/VERSION LUDIQUE 3 NIVEAUX/F8_Aide_monteur_et_gestes_postures/F8_Aide_monteur_et_gestes_postures_3_niveaux.pptx",
    "dir": "MAG Formation 13/Toutes les Formations de MAG/VERSION LUDIQUE 3 NIVEAUX/F8_Aide_monteur_et_gestes_postures"
   },
   {
    "id": "f9",
    "code": "F9",
    "t": "Manutention, poulies et cordes",
    "q": "tout",
    "main": "MAG Formation 13/Toutes les Formations de MAG/F9_Manutention_poulies_cordes.pptx",
    "lud": "MAG Formation 13/Toutes les Formations de MAG/VERSION LUDIQUE 3 NIVEAUX/F9_Manutention_poulies_cordes/F9_Manutention_poulies_cordes_3_niveaux.pptx",
    "dir": "MAG Formation 13/Toutes les Formations de MAG/VERSION LUDIQUE 3 NIVEAUX/F9_Manutention_poulies_cordes"
   },
   {
    "id": "f10",
    "code": "F10",
    "t": "Incendie, EPI et extincteurs",
    "q": "tout",
    "main": "MAG Formation 13/Toutes les Formations de MAG/F10_Incendie_EPI_extincteurs.pptx",
    "lud": "MAG Formation 13/Toutes les Formations de MAG/VERSION LUDIQUE 3 NIVEAUX/F10_Incendie_EPI_extincteurs/F10_Incendie_EPI_extincteurs_3_niveaux.pptx",
    "dir": "MAG Formation 13/Toutes les Formations de MAG/VERSION LUDIQUE 3 NIVEAUX/F10_Incendie_EPI_extincteurs"
   },
   {
    "id": "f11",
    "code": "F11",
    "t": "Prise de cotes calorifuge",
    "q": "tout",
    "main": "MAG Formation 13/Toutes les Formations de MAG/F11_Prise_de_cotes_calorifuge.pptx",
    "lud": "MAG Formation 13/Toutes les Formations de MAG/VERSION LUDIQUE 3 NIVEAUX/F11_Prise_de_cotes_calorifuge/F11_Prise_de_cotes_calorifuge_3_niveaux.pptx",
    "dir": "MAG Formation 13/Toutes les Formations de MAG/VERSION LUDIQUE 3 NIVEAUX/F11_Prise_de_cotes_calorifuge"
   },
   {
    "id": "cordes",
    "code": "Cordes",
    "t": "Cordes et poulies",
    "q": "tout",
    "main": "MAG Formation 13/Cordes et Poulies/Présentation Finale.pptx",
    "dir": "MAG Formation 13/Cordes et Poulies"
   },
   {
    "id": "elingueur",
    "code": "Élingage",
    "t": "Chef de manœuvre – élingueur",
    "q": "tout",
    "main": "MAG Formation 13/Gestes et Postures/HG-MF-066 Rév 2 Module formation Chef de manoeuvre - Elingueur.pptx",
    "dir": "MAG Formation 13/Gestes et Postures"
   }
  ]
 },
 "cfm": {
  "n": "CFM",
  "f": [
   {
    "id": "f07-011",
    "code": "F07-011",
    "t": "Travaux en hauteur – port du harnais",
    "q": "harnais",
    "main": "CFM/Echafaudage/F07-011 - TRAVAUX EN HAUTEUR - PORT DU HARNAIS/FORMATION - VERSION CFM 3 NIVEAUX/F07-011 - Travaux en hauteur - Port du harnais - CFM 3 niveaux.pptx",
    "docs": "CFM/Echafaudage/F07-011 - TRAVAUX EN HAUTEUR - PORT DU HARNAIS/DOCUMENT A IMPRIMER POUR LES STAGIAIRES",
    "dir": "CFM/Echafaudage/F07-011 - TRAVAUX EN HAUTEUR - PORT DU HARNAIS"
   },
   {
    "id": "ech001",
    "code": "ECH001",
    "t": "Aide-monteur d'échafaudage",
    "q": "montage",
    "main": "CFM/Echafaudage/F08-001 - ECH001 - AIDE MONTEUR/FORMATION - VERSION CFM 3 NIVEAUX/ECH001 - Aide-monteur d'échafaudage - CFM 3 niveaux v2 (plateau et plan).pptx",
    "docs": "CFM/Echafaudage/F08-001 - ECH001 - AIDE MONTEUR/DOCUMENT STAGIAIRE A IMPRIMER",
    "dir": "CFM/Echafaudage/F08-001 - ECH001 - AIDE MONTEUR"
   },
   {
    "id": "ech002",
    "code": "ECH002",
    "t": "Monteur d'échafaudage",
    "q": "montage",
    "main": "CFM/Echafaudage/F08-002 - ECH002 - MONTEUR ECHAFAUDAGE/FORMATION - VERSION CFM 3 NIVEAUX/ECH002 Monteur d'échafaudage - CFM 3 niveaux.pptx",
    "docs": "CFM/Echafaudage/F08-002 - ECH002 - MONTEUR ECHAFAUDAGE/DOCUMENT STAGIAIRE A IMPRIMER",
    "dir": "CFM/Echafaudage/F08-002 - ECH002 - MONTEUR ECHAFAUDAGE"
   },
   {
    "id": "ech003",
    "code": "ECH003",
    "t": "Actualisation monteur échafaudage",
    "q": "montage",
    "main": "CFM/Echafaudage/F08-003 - ECH003 - ACTUALISATION MONTEUR ECHAFAUDAGE/DP-Echaf-3-rev1.ppt",
    "docs": "CFM/Echafaudage/F08-003 - ECH003 - ACTUALISATION MONTEUR ECHAFAUDAGE/DOCUMENT STAGIAIRE A IMPRIMER",
    "dir": "CFM/Echafaudage/F08-003 - ECH003 - ACTUALISATION MONTEUR ECHAFAUDAGE"
   },
   {
    "id": "ech008",
    "code": "ECH008",
    "t": "Vérification mise ou remise en service (6 h)",
    "q": "reception",
    "main": "CFM/Echafaudage/F08-004 - ECH008 - VERIFICATION MISE OU REMISE EN SERVICE ECHAFAUDAGE DE PIED/FORMATION 6H - VERSION CFM/ECH008 - Vérification échafaudages fixes - 6h - 3 niveaux - CFM v2 (vidéo) avec exercice 3D.pptx",
    "lud": "CFM/Echafaudage/F08-004 - ECH008 - VERIFICATION MISE OU REMISE EN SERVICE ECHAFAUDAGE DE PIED/FORMATION 6H - VERSION LUDIQUE/ECH008 - Vérification échafaudages fixes - 6h (diaporama ludique) v2.pptx",
    "x3d": "CFM/Echafaudage/F08-004 - ECH008 - VERIFICATION MISE OU REMISE EN SERVICE ECHAFAUDAGE DE PIED/FORMATION 6H - VERSION CFM/Verification_journaliere_3D_CFM.html",
    "docs": "CFM/Echafaudage/F08-004 - ECH008 - VERIFICATION MISE OU REMISE EN SERVICE ECHAFAUDAGE DE PIED/DOCUMENT STAGIAIRE A IMPRIMER",
    "dir": "CFM/Echafaudage/F08-004 - ECH008 - VERIFICATION MISE OU REMISE EN SERVICE ECHAFAUDAGE DE PIED"
   },
   {
    "id": "ech015",
    "code": "ECH015",
    "t": "Monter, utiliser, vérification journalière",
    "q": "verif",
    "x3d": "CFM/Echafaudage/F08-005 - ECH015 - MONTER UTILISER REALISER LA VERIF JOURNALIERE ECHAFAUDAGE/Verification_journaliere_3D_CFM.html",
    "dir": "CFM/Echafaudage/F08-005 - ECH015 - MONTER UTILISER REALISER LA VERIF JOURNALIERE ECHAFAUDAGE"
   },
   {
    "id": "ech016",
    "code": "ECH016",
    "t": "Vérification et maintenance échafaudages de pied",
    "q": "verif",
    "dir": "CFM/Echafaudage/F08-006 - ECH016 - VERIF MAINTENANCE DES ECHAF PIEDS"
   },
   {
    "id": "ech017",
    "code": "ECH017",
    "t": "Utilisation et vérification échafaudage fixe et roulant",
    "q": "verif",
    "main": "CFM/Echafaudage/F08-007 - ECH017 - UTILISATION ET VERIFICATION ECHAFAUDAGE PIED/F08-007- M - Rév.1 - ECH017 - UTILISATION ET VERIFICATION ECHAFAUDAGE FIXE ET ROULANT.pptx",
    "docs": "CFM/Echafaudage/F08-007 - ECH017 - UTILISATION ET VERIFICATION ECHAFAUDAGE PIED/DOCUMENT A IMPRIMER POUR LES STAGIAIRES",
    "dir": "CFM/Echafaudage/F08-007 - ECH017 - UTILISATION ET VERIFICATION ECHAFAUDAGE PIED"
   },
   {
    "id": "ech018",
    "code": "ECH018",
    "t": "Échafaudages roulants",
    "q": "roulant",
    "main": "CFM/Echafaudage/F08-008 - ECH018 - MONTER UTILISER VERIFIER LES ECHAFAUDAGES ROULANTS/FORMATION - VERSION CFM 3 NIVEAUX/ECH018 - Échafaudages roulants - CFM 3 niveaux.pptx",
    "dir": "CFM/Echafaudage/F08-008 - ECH018 - MONTER UTILISER VERIFIER LES ECHAFAUDAGES ROULANTS"
   },
   {
    "id": "reiti-m1",
    "code": "REITI M1",
    "t": "REITI – Organisation",
    "q": "tout",
    "main": "CFM/REITI/Modules Reiti/M1 - ORGANISATION/F03-009-M1 - Rév.0 - Module REITI ORGANISATION.pptx",
    "dir": "CFM/REITI/Modules Reiti/M1 - ORGANISATION"
   },
   {
    "id": "reiti-m2",
    "code": "REITI M2",
    "t": "REITI – Communication",
    "q": "tout",
    "main": "CFM/REITI/Modules Reiti/M2 - COMMUNICATION/presentation communication RETI.pptx",
    "dir": "CFM/REITI/Modules Reiti/M2 - COMMUNICATION"
   },
   {
    "id": "reiti-m3",
    "code": "REITI M3",
    "t": "REITI – HSE",
    "q": "tout",
    "main": "CFM/REITI/Modules Reiti/M3 - HSE/F03-009-M3 - Rév.0 - Module REITI HSE.pptx",
    "dir": "CFM/REITI/Modules Reiti/M3 - HSE"
   },
   {
    "id": "reiti-m4",
    "code": "REITI M4",
    "t": "REITI – Technique",
    "q": "tout",
    "main": "CFM/REITI/Modules Reiti/M4 - TECHNIQUE DU REITI/F03-009 - M4-Rév.1- Module REITI Technique.pptx",
    "dir": "CFM/REITI/Modules Reiti/M4 - TECHNIQUE DU REITI"
   },
   {
    "id": "plan-iso",
    "code": "F03-005",
    "t": "Lecture de plan isométrique",
    "q": "tout",
    "main": "CFM/REITI/Modules Reiti/LECTURE DE PLAN ISO/F03-005 - Rév.0 - Module DESSIN ISOMETRIQUE.pptx",
    "dir": "CFM/REITI/Modules Reiti/LECTURE DE PLAN ISO"
   },
   {
    "id": "prise-cotes",
    "code": "Cotes",
    "t": "Prise de cotes",
    "q": "tout",
    "main": "CFM/Formation Prise de Côtes/Final/CFM_Formation_Prise_de_Cotes.pptx",
    "dir": "CFM/Formation Prise de Côtes"
   }
  ]
 },
 "ifcen": {
  "n": "IFCEN",
  "f": [
   {
    "id": "calo-complet",
    "code": "Calo",
    "t": "Calorifuge – module complet",
    "q": "tout",
    "main": "IFCEN/IFCEN Calo/Formation Calorifuge IFCEN - Dossier complet/01 Diaporamas/F00071582_Formation calorifuge_Module complet_Support formateur_D.pptx",
    "docs": "IFCEN/IFCEN Calo/Formation Calorifuge IFCEN - Dossier complet/02 Positionnement et évaluations",
    "dir": "IFCEN/IFCEN Calo/Formation Calorifuge IFCEN - Dossier complet"
   },
   {
    "id": "calo-m0",
    "code": "Calo 0",
    "t": "La fonction du calorifuge",
    "q": "tout",
    "main": "IFCEN/IFCEN Calo/Formation Calorifuge IFCEN - Dossier complet/01 Diaporamas/0.01 F00071582_La fonction du calorifuge_Support formateur_D.pptx",
    "dir": "IFCEN/IFCEN Calo/Formation Calorifuge IFCEN - Dossier complet/01 Diaporamas"
   },
   {
    "id": "calo-m1",
    "code": "Calo 1",
    "t": "Pose et dépose d'isolation thermique",
    "q": "tout",
    "main": "IFCEN/IFCEN Calo/Formation Calorifuge IFCEN - Dossier complet/01 Diaporamas/1. F00071582_La pose et la dépose d'isolation thermique_Support formateur_D.pptx",
    "dir": "IFCEN/IFCEN Calo/Formation Calorifuge IFCEN - Dossier complet/01 Diaporamas"
   },
   {
    "id": "calo-anim",
    "code": "Calo 2h30",
    "t": "Animation 2 h 30 avec QCM minuté",
    "q": "tout",
    "main": "IFCEN/F00071582_Calorifuge_Animation_2h30_QCM_Minuterie20s_Support_formateur_H.pptx",
    "dir": "IFCEN"
   }
  ]
 }
};

const SORTES = { main: 'Diaporama', lud: 'Version ludique', x3d: 'Exercice 3D', docs: 'Documents stagiaires', dir: 'Dossier' };

module.exports = function (app, ipcMain, shell, dialog, BrowserWindow) {
  const F = path.join(app.getPath('userData'), 'formations.json');
  let reglage = {};
  try { reglage = JSON.parse(fs.readFileSync(F, 'utf8')) || {}; } catch (e) { }
  function enregistrer() { try { fs.writeFileSync(F, JSON.stringify(reglage)); } catch (e) { } }

  function candidats() {
    const l = [];
    if (reglage.racine) l.push(reglage.racine);
    const fin = path.join('Formations', 'Clients pour Formations');
    try { l.push(path.join(app.getPath('documents'), fin)); } catch (e) { }
    l.push(path.join(os.homedir(), 'OneDrive', 'Documents', fin), path.join(os.homedir(), 'Documents', fin));
    return l;
  }
  function racine() { for (const r of candidats()) { try { if (fs.statSync(r).isDirectory()) return r; } catch (e) { } } return ''; }
  function toutes() { const l = []; for (const c of Object.keys(CATALOGUE)) for (const f of CATALOGUE[c].f) l.push(Object.assign({ client: c, cn: CATALOGUE[c].n }, f)); return l; }
  function chemin(r, rel) {
    const p = path.resolve(r, ...String(rel).split('/'));
    const base = path.resolve(r) + path.sep;
    return p.toLowerCase().startsWith(base.toLowerCase()) ? p : '';
  }

  // PowerPoint : chemin de POWERPNT.EXE (App Paths du registre), mémorisé
  let pp = null;
  function powerpoint() {
    if (pp !== null || process.platform !== 'win32') return Promise.resolve(pp || '');
    const cles = ['HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\powerpnt.exe', 'HKCU\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\powerpnt.exe'];
    return new Promise((res) => {
      const essai = (i) => {
        if (i >= cles.length) { pp = ''; return res(''); }
        execFile('reg', ['query', cles[i], '/ve'], { windowsHide: true, timeout: 5000 }, (err, out) => {
          const m = !err && /REG_SZ\s+(.+?\.exe)/i.exec(String(out || ''));
          const exe = m ? m[1].trim().replace(/^"|"$/g, '') : '';
          if (exe && fs.existsSync(exe)) { pp = exe; return res(exe); }
          essai(i + 1);
        });
      };
      essai(0);
    });
  }

  async function lancer(id, sorte) {
    const f = toutes().find((x) => x.id === String(id));
    if (!f) return { ok: false, err: 'Formation inconnue.' };
    sorte = SORTES[sorte] ? sorte : 'main';
    const rel = sorte === 'main' ? (f.main || f.lud) : f[sorte];
    if (!rel) return { ok: false, err: SORTES[sorte] + ' : absent pour cette formation.' };
    const r = racine();
    if (!r) return { ok: false, err: 'Dossier des formations introuvable : choisissez-le dans l\'outil Formations.', racine: false };
    let p = chemin(r, rel);
    // diaporama absent mais version ludique présente : on projette la version ludique
    if (sorte === 'main' && (!p || !fs.existsSync(p)) && f.lud) { const q = chemin(r, f.lud); if (q && fs.existsSync(q)) { p = q; sorte = 'lud'; } }
    if (!p || !fs.existsSync(p)) return { ok: false, err: 'Introuvable : ' + rel.split('/').pop() };
    const titre = f.code + ' – ' + f.t;
    if (/\.pptx?$/i.test(p) && (sorte === 'main' || sorte === 'lud')) {
      const exe = await powerpoint();
      if (exe) {
        try {
          const c = spawn(exe, ['/S', p], { detached: true, stdio: 'ignore', windowsHide: false });
          c.on('error', () => { shell.openPath(p); });
          c.unref();
          return { ok: true, titre: titre, sorte: SORTES[sorte], comment: 'diaporama' };
        } catch (e) { }
      }
      const err = await shell.openPath(p);
      return err ? { ok: false, err: err } : { ok: true, titre: titre, sorte: SORTES[sorte], comment: 'ouvert (F5 pour projeter)' };
    }
    const err = await shell.openPath(p);
    return err ? { ok: false, err: err } : { ok: true, titre: titre, sorte: SORTES[sorte], comment: 'ouvert' };
  }

  // ---- reconnaissance d'une demande parlée : « la formation aide monteur pour CFM », « F3 version ludique »
  const CHIFFRES = { zero: 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, quinze: 15, seize: 16, dix_sept: 17, dix_huit: 18 };
  function norm(s) {
    let t = String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim();
    t = t.replace(/\bdix (sept|huit)\b/g, 'dix_$1').replace(/\b(effe|ef)\b/g, 'f');
    t = t.split(' ').map((w) => (w in CHIFFRES ? String(CHIFFRES[w]) : w)).join(' ');
    t = t.replace(/\b(f|ech|m)((?: \d+)+)\b/g, (x, l, n) => l + n.replace(/ /g, ''));
    return t.replace(/\bech 0*(\d+)\b/g, 'ech$1').replace(/\bech0*(\d+)\b/g, (a, n) => 'ech' + String(+n).padStart(3, '0'));
  }
  const VIDES = new Set('la le les l de du des d un une pour avec en et a au aux sur formation formations module lance lancer ouvre ouvrir projette projeter demarre mets moi client clients version'.split(' '));
  function mots(s) { return norm(s).split(' ').filter((w) => w && !VIDES.has(w)); }
  function voix(q) {
    const t = ' ' + norm(q) + ' ';
    let sorte = 'main';
    if (/ ludique /.test(t)) sorte = 'lud';
    else if (/ (3d|trois d|exercice) /.test(t)) sorte = 'x3d';
    else if (/ (documents?|docs?|stagiaires?) /.test(t)) sorte = 'docs';
    else if (/ dossier /.test(t)) sorte = 'dir';
    let client = null;
    if (/ cfm /.test(t)) client = 'cfm'; else if (/ ifcen /.test(t)) client = 'ifcen'; else if (/ (mag|magformation) /.test(t)) client = 'mag';
    const q2 = mots(t.replace(/ (ludique|3d|exercice|documents?|docs?|stagiaires?|dossier|cfm|ifcen|mag) /g, ' '));
    if (!q2.length) return { ok: false, err: 'Quelle formation ?' };
    const scores = toutes().filter((f) => !client || f.client === client).map((f) => {
      const code = norm(f.code).replace(/ /g, ''), tm = mots(f.t + ' ' + f.code);
      let s = 0;
      for (const w of q2) {
        if (w === code || w === code.replace(/^f0?/, 'f')) s += 5;
        else if (tm.includes(w)) s += 2;
        else if (tm.some((x) => x.length > 4 && (x.startsWith(w) || w.startsWith(x)))) s += 1;
      }
      // tous les mots de la demande retrouvés : bonus ; mots du titre non demandés : léger malus (« monteur » ≠ « aide monteur »)
      if (q2.every((w) => tm.includes(w) || w === code)) s += 2;
      s -= 0.1 * tm.filter((x) => !q2.includes(x)).length;
      return { f: f, s: s };
    }).filter((x) => x.s > 0.5).sort((a, b) => b.s - a.s);
    if (!scores.length) return { ok: false, err: 'Je ne trouve pas cette formation.' };
    const best = scores[0];
    const egaux = scores.filter((x) => x.s >= best.s - 0.05 && x.f.client !== best.f.client);
    if (egaux.length && !client) return { ok: false, choix: [best].concat(egaux).map((x) => x.f.cn + ' ' + x.f.code + ' – ' + x.f.t), err: 'Pour quel client ?' };
    return lancer(best.f.id, sorte);
  }

  // Majordome Formation (appli Claude installée) : raccourci du menu Démarrer « Claude Apps » (ou du Bureau)
  function appliClaude() {
    const dossiers = [];
    try { dossiers.push(path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Claude Apps')); } catch (e) { }
    try { dossiers.push(app.getPath('desktop')); } catch (e) { }
    for (const d of dossiers) {
      let l = [];
      try { l = fs.readdirSync(d); } catch (e) { continue; }
      const f = l.find((n) => /\.lnk$/i.test(n) && /majordome/i.test(n) && /formation/i.test(n)) || l.find((n) => /\.lnk$/i.test(n) && /majordome/i.test(n) && d.endsWith('Claude Apps'));
      if (f) return path.join(d, f);
    }
    return '';
  }
  ipcMain.handle('formations-claude', () => { const p = appliClaude(); return { trouve: !!p, nom: p ? path.basename(p, '.lnk') : '' }; });
  ipcMain.handle('formations-claude-ouvrir', async () => { const p = appliClaude(); if (!p) return { ok: false, err: 'Majordome Formation n\'est pas installé sur ce PC.' }; const err = await shell.openPath(p); return err ? { ok: false, err: err } : { ok: true }; });

  ipcMain.handle('formations-etat', () => {
    const r = racine();
    const l = toutes().map((f) => {
      const ex = {};
      for (const k of Object.keys(SORTES)) { const rel = k === 'main' ? f.main : f[k]; if (rel) ex[k] = !!(r && fs.existsSync(chemin(r, rel))); }
      return { id: f.id, existe: ex };
    });
    return { racine: r, choisie: !!reglage.racine, catalogue: CATALOGUE, presence: l };
  });
  ipcMain.handle('formations-choisir', async (e) => {
    const res = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { title: 'Dossier « Clients pour Formations »', properties: ['openDirectory'], defaultPath: racine() || app.getPath('documents') });
    if (res.canceled || !res.filePaths || !res.filePaths[0]) return { ok: false };
    reglage.racine = res.filePaths[0]; enregistrer();
    return { ok: true, racine: reglage.racine };
  });
  ipcMain.handle('formations-lancer', (e, id, sorte) => lancer(id, sorte));
  ipcMain.handle('formations-voix', (e, q) => voix(q));
  return { lancer: lancer, voix: voix, racine: racine };
};
