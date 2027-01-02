// Créer la clé Nova OS (version 2) — programme Windows qui prépare tout seul une clé USB Nova OS « à plusieurs lecteurs ».
//
// La clé obtenue (Ventoy, logiciel libre de démarrage multiple) :
//   - un lecteur visible sous Windows, avec « Mes fichiers », « Autres systèmes » et le dossier Nova-OS ;
//   - au démarrage, un menu Nova : Nova OS (qui garde fichiers et réglages : persistance), les autres systèmes
//     copiés sur la clé (fichiers .iso), et, dans le menu de Nova OS, les outils de dépannage.
//
// Sécurité : seuls les disques USB sont proposés (jamais un disque interne, jamais celui de Windows) ; double
// confirmation au-delà de 130 Go ; Ventoy refuse aussi de lui-même un disque non USB.
// Une clé Nova déjà préparée peut être MISE À JOUR (nouvelle version de Nova OS) sans effacer les fichiers.
//
// Compilé sur Windows avec le compilateur C# de .NET Framework 4 (C# 5) : voir .github/workflows/nova-cle.yml.

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Management;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;

namespace NovaCle
{
    class Cle
    {
        public int Index;
        public string Modele, Pnp, Lettres, Lecteur;   // Lecteur : lettre du premier lecteur (« E: »), ou null
        public long Taille;
        public string NovaVersion;                    // version de Nova OS si c'est déjà une clé Nova, sinon null
        public override string ToString()
        {
            string t = (Taille / 1e9).ToString("0.0") + " Go";
            return Modele + "  —  " + t + (Lettres.Length > 0 ? "  —  " + Lettres : "") + (NovaVersion != null ? "  —  clé Nova " + NovaVersion : "");
        }
    }

    static class Programme
    {
        [STAThread]
        static void Main()
        {
            try { ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072 | (SecurityProtocolType)12288; }
            catch { ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072; }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new Fenetre());
        }
    }

    class Fenetre : Form
    {
        const string BASE = "https://github.com/gilbertmamadou-design/atelier-signature/releases/download/nova-os/";
        const string ISO = "Nova-OS-amd64.iso";
        const string VENTOY_API = "https://api.github.com/repos/ventoy/Ventoy/releases/latest";
        const string VENTOY_SECOURS = "https://github.com/ventoy/Ventoy/releases/download/v1.1.19/ventoy-1.1.19-windows.zip";
        const long TAILLE_MINI = 3900000000L;      // 4 Go
        const long TAILLE_ALERTE = 130000000000L;  // au-delà de 130 Go : deuxième confirmation

        static readonly Color FOND = Color.FromArgb(11, 16, 32), CARTE = Color.FromArgb(20, 28, 52), CYAN = Color.FromArgb(111, 246, 255), ROSE = Color.FromArgb(255, 46, 126), TEXTE = Color.FromArgb(232, 236, 248), DOUX = Color.FromArgb(150, 165, 200), VERT = Color.FromArgb(0, 150, 170);

        ComboBox liste, memoire;
        Button bActualiser, bCreer, bMaj, bAjouter, bFermer;
        ProgressBar barre;
        Label etat, detail, version, infoCle;
        volatile bool annule, occupe;
        string versionEnLigne = "";

        public Fenetre()
        {
            Text = "Créer la clé Nova OS";
            Font = new Font("Segoe UI", 10f);
            BackColor = FOND; ForeColor = TEXTE;
            FormBorderStyle = FormBorderStyle.FixedSingle; MaximizeBox = false;
            ClientSize = new Size(680, 540);
            StartPosition = FormStartPosition.CenterScreen;
            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }

            var titre = new Label { Text = "Nova OS", Font = new Font("Segoe UI Semibold", 24f), ForeColor = CYAN, AutoSize = true, Location = new Point(28, 14) };
            var sous = new Label { Text = "Prépare une clé USB Nova : le système, vos fichiers et d'autres systèmes au choix.", ForeColor = DOUX, AutoSize = true, Location = new Point(32, 62) };
            version = new Label { Text = "", ForeColor = DOUX, AutoSize = true, Location = new Point(470, 30), Font = new Font("Segoe UI", 9f) };

            var l1 = new Label { Text = "1.  Branchez la clé USB (4 Go minimum, 16 Go conseillés) et choisissez-la :", AutoSize = true, Location = new Point(30, 100) };
            liste = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList, Location = new Point(34, 128), Width = 510, BackColor = CARTE, ForeColor = TEXTE, FlatStyle = FlatStyle.Flat };
            liste.SelectedIndexChanged += delegate { MajBoutons(); };
            bActualiser = Bouton("Actualiser", new Point(554, 126), 96, CARTE);
            bActualiser.Click += delegate { Lister(); };
            infoCle = new Label { Text = "", AutoSize = false, Size = new Size(616, 22), Location = new Point(32, 160), ForeColor = CYAN, Font = new Font("Segoe UI", 9f) };

            var l2 = new Label { Text = "2.  Place pour garder vos fichiers et réglages de Nova OS d'un démarrage à l'autre :", AutoSize = true, Location = new Point(30, 192) };
            memoire = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList, Location = new Point(34, 220), Width = 250, BackColor = CARTE, ForeColor = TEXTE, FlatStyle = FlatStyle.Flat };
            var l2b = new Label { Text = "Le reste de la clé sert à « Mes fichiers » et aux autres systèmes.", AutoSize = true, Location = new Point(294, 223), ForeColor = DOUX, Font = new Font("Segoe UI", 9f) };

            var l3 = new Label { Text = "3.  « Créer la clé » efface tout son contenu. « Mettre à jour » garde vos fichiers.", AutoSize = true, Location = new Point(30, 262), ForeColor = ROSE };

            bCreer = Bouton("Créer la clé", new Point(34, 294), 190, VERT);
            bCreer.Font = new Font("Segoe UI Semibold", 11f);
            bCreer.Click += delegate { Lancer(false); };
            bMaj = Bouton("Mettre à jour Nova OS", new Point(234, 294), 200, CARTE);
            bMaj.Click += delegate { Lancer(true); };
            bAjouter = Bouton("Ajouter un système…", new Point(444, 294), 206, CARTE);
            bAjouter.Click += delegate { Ajouter(); };

            barre = new ProgressBar { Location = new Point(34, 350), Width = 616, Height = 18, Maximum = 1000 };
            etat = new Label { Text = "Prêt.", AutoSize = false, Size = new Size(616, 24), Location = new Point(32, 376), Font = new Font("Segoe UI Semibold", 10.5f) };
            detail = new Label { Text = "", AutoSize = false, Size = new Size(616, 60), Location = new Point(32, 402), ForeColor = DOUX, Font = new Font("Segoe UI", 9f) };

            bFermer = Bouton("Fermer", new Point(550, 484), 100, CARTE);
            bFermer.Click += delegate { if (occupe) { annule = true; etat.Text = "Arrêt en cours…"; } else Close(); };
            var aide = new LinkLabel { Text = "Guide (démarrer sur la clé, Secure Boot…)", AutoSize = true, Location = new Point(32, 492), LinkColor = CYAN, ActiveLinkColor = Color.White };
            aide.LinkClicked += delegate { try { Process.Start(BASE + "Guide-Nova-OS.txt"); } catch { } };

            Controls.AddRange(new Control[] { titre, sous, version, l1, liste, bActualiser, infoCle, l2, memoire, l2b, l3, bCreer, bMaj, bAjouter, barre, etat, detail, bFermer, aide });
            FormClosing += delegate (object s, FormClosingEventArgs e)
            {
                if (occupe)
                {
                    if (MessageBox.Show(this, "Une clé est en cours de préparation. Arrêter maintenant ?\nLa clé devra être refaite.", "Créer la clé Nova OS", MessageBoxButtons.YesNo, MessageBoxIcon.Warning) == DialogResult.Yes) annule = true;
                    e.Cancel = true;
                }
            };
            Shown += delegate { Lister(); ChargerVersion(); };
        }

        Button Bouton(string t, Point p, int w, Color c)
        {
            var b = new Button { Text = t, Location = p, Width = w, Height = 36, FlatStyle = FlatStyle.Flat, BackColor = c, ForeColor = Color.White, Cursor = Cursors.Hand };
            b.FlatAppearance.BorderColor = Color.FromArgb(60, 80, 120);
            return b;
        }

        void Ui(Action a) { try { if (IsHandleCreated) BeginInvoke(a); } catch { } }
        void Etat(string e, string d) { Ui(delegate { etat.Text = e; if (d != null) detail.Text = d; }); }
        void Progres(double f) { Ui(delegate { barre.Value = Math.Max(0, Math.Min(1000, (int)(f * 1000))); }); }

        void ChargerVersion()
        {
            new Thread(delegate ()
            {
                try { string v = Telecharger(BASE + "nova-os-version.txt").Trim(); versionEnLigne = v; Ui(delegate { version.Text = "Version en ligne : Nova OS " + v; MajBoutons(); }); }
                catch { Ui(delegate { version.Text = "Hors ligne ?"; }); }
            }) { IsBackground = true }.Start();
        }

        // ---------- Les clés USB ----------
        static List<Cle> ClesUsb()
        {
            var res = new List<Cle>();
            string systeme = (Environment.GetEnvironmentVariable("SystemDrive") ?? "C:").ToUpperInvariant();
            using (var s = new ManagementObjectSearcher("SELECT * FROM Win32_DiskDrive"))
            {
                foreach (ManagementObject d in s.Get())
                {
                    string iface = Convert.ToString(d["InterfaceType"]) ?? "", pnp = Convert.ToString(d["PNPDeviceID"]) ?? "";
                    bool usb = iface.Equals("USB", StringComparison.OrdinalIgnoreCase) || pnp.StartsWith("USBSTOR", StringComparison.OrdinalIgnoreCase);
                    if (!usb) continue;   // jamais de disque interne (SATA, NVMe, eMMC…)
                    long taille = 0; try { taille = Convert.ToInt64(d["Size"]); } catch { }
                    var lettres = new List<string>(); bool contientWindows = false; string premier = null; long debutMin = long.MaxValue;
                    foreach (ManagementObject p in d.GetRelated("Win32_DiskPartition"))
                    {
                        long debut = 0; try { debut = Convert.ToInt64(p["StartingOffset"]); } catch { }
                        foreach (ManagementObject l in p.GetRelated("Win32_LogicalDisk"))
                        {
                            string id = Convert.ToString(l["DeviceID"]) ?? "";
                            lettres.Add(id);
                            if (id.ToUpperInvariant() == systeme) contientWindows = true;
                            if (debut < debutMin) { debutMin = debut; premier = id; }
                        }
                    }
                    if (contientWindows) continue;   // par sécurité, même s'il était vu comme USB
                    var c = new Cle { Index = Convert.ToInt32(d["Index"]), Modele = (Convert.ToString(d["Model"]) ?? "Clé USB").Trim(), Pnp = pnp, Taille = taille, Lettres = string.Join(" ", lettres.ToArray()), Lecteur = premier };
                    try
                    {
                        if (premier != null && File.Exists(premier + @"\ventoy\ventoy.json") && Directory.Exists(premier + @"\Nova-OS"))
                        {
                            string vf = premier + @"\Nova-OS\version.txt";
                            c.NovaVersion = File.Exists(vf) ? File.ReadAllText(vf).Trim() : "?";
                        }
                    }
                    catch { }
                    res.Add(c);
                }
            }
            return res;
        }

        void Lister()
        {
            liste.Items.Clear();
            try { foreach (var c in ClesUsb()) liste.Items.Add(c); }
            catch (Exception ex) { Etat("Impossible de lire la liste des disques.", ex.Message); }
            if (liste.Items.Count > 0) { liste.SelectedIndex = 0; if (!occupe) Etat("Prêt.", liste.Items.Count == 1 ? "Une clé USB trouvée." : liste.Items.Count + " clés USB trouvées : vérifiez bien laquelle est choisie."); }
            else if (!occupe) Etat("Aucune clé USB trouvée.", "Branchez une clé USB puis cliquez sur « Actualiser ».");
            MajBoutons();
        }

        void MajBoutons()
        {
            var c = liste.SelectedItem as Cle;
            bool nova = c != null && c.NovaVersion != null;
            bMaj.Enabled = !occupe && nova; bAjouter.Enabled = !occupe && nova; bCreer.Enabled = !occupe && c != null;
            infoCle.Text = c == null ? "" : nova ? "Clé Nova déjà préparée (Nova OS " + c.NovaVersion + ")" + (versionEnLigne.Length > 0 && versionEnLigne != c.NovaVersion ? " : la version " + versionEnLigne + " est disponible, cliquez sur « Mettre à jour »." : ".") : "";
            // place de la mémoire : selon la taille de la clé
            string avant = memoire.SelectedItem as string;
            memoire.Items.Clear();
            memoire.Items.Add("Aucune (Nova OS repart à neuf)");
            double go = c == null ? 0 : c.Taille / 1e9;
            foreach (int t in new[] { 1, 4, 8, 16 }) if (go - 2.5 - t >= 1) memoire.Items.Add(t + " Go");
            int defaut = go >= 30 ? 8 : go >= 7 ? 4 : go >= 5 ? 1 : 0;
            int idx = 0;
            for (int i = 0; i < memoire.Items.Count; i++)
            {
                string s = memoire.Items[i].ToString();
                if (avant != null ? s == avant : s == defaut + " Go") idx = i;
            }
            memoire.SelectedIndex = idx;
            memoire.Enabled = !occupe;
        }

        int MemoireGo() { var s = memoire.SelectedItem as string; if (s == null || !s.EndsWith(" Go")) return 0; return int.Parse(s.Split(' ')[0]); }

        void Verrou(bool on)
        {
            occupe = on; liste.Enabled = !on; bActualiser.Enabled = !on;
            bFermer.Text = on ? "Arrêter" : "Fermer";
            MajBoutons();
            if (on) { bCreer.Enabled = false; bMaj.Enabled = false; bAjouter.Enabled = false; memoire.Enabled = false; }
        }

        void Lancer(bool miseAJour)
        {
            var c = liste.SelectedItem as Cle;
            if (c == null) { MessageBox.Show(this, "Branchez une clé USB puis cliquez sur « Actualiser ».", Text, MessageBoxButtons.OK, MessageBoxIcon.Information); return; }
            int mem = MemoireGo();
            if (!miseAJour)
            {
                if (c.Taille < TAILLE_MINI) { MessageBox.Show(this, "Cette clé est trop petite (" + (c.Taille / 1e9).ToString("0.0") + " Go). Il faut au moins 4 Go.", Text, MessageBoxButtons.OK, MessageBoxIcon.Warning); return; }
                string msg = "Tout le contenu de cette clé va être EFFACÉ :\n\n" + c.Modele + "  —  " + (c.Taille / 1e9).ToString("0.0") + " Go" + (c.Lettres.Length > 0 ? "  (" + c.Lettres + ")" : "") + "\n\nContinuer ?";
                if (MessageBox.Show(this, msg, Text, MessageBoxButtons.YesNo, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2) != DialogResult.Yes) return;
                if (c.Taille > TAILLE_ALERTE && MessageBox.Show(this, "Ce support fait " + (c.Taille / 1e9).ToString("0") + " Go : est-ce bien une clé USB et pas un disque dur externe avec vos fichiers ?\n\nTout son contenu sera effacé.", Text, MessageBoxButtons.YesNo, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2) != DialogResult.Yes) return;
            }
            else if (MessageBox.Show(this, "Mettre à jour Nova OS sur cette clé ?\n\nVos fichiers (« Mes fichiers », autres systèmes) et vos réglages de Nova OS sont gardés.", Text, MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;
            annule = false; Verrou(true); Progres(0);
            new Thread(delegate () { Preparer(c, miseAJour, mem); }) { IsBackground = true }.Start();
        }

        void Fin(bool ok, string titre, string texte)
        {
            Ui(delegate
            {
                Verrou(false);
                etat.Text = titre; detail.Text = ok ? "Vous pouvez retirer la clé (ou y ajouter d'autres systèmes)." : texte;
                if (ok) Progres(1);
                MessageBox.Show(this, texte, titre, MessageBoxButtons.OK, ok ? MessageBoxIcon.Information : MessageBoxIcon.Error);
                Lister();
            });
        }

        // ---------- Le travail ----------
        void Preparer(Cle c, bool miseAJour, int memGo)
        {
            try
            {
                string dossier = Path.Combine(Path.GetTempPath(), "NovaOS");
                Directory.CreateDirectory(dossier);

                // 1. Nova OS (réutilisé s'il est déjà téléchargé et intact)
                Etat("Recherche de la dernière version…", "");
                string attendu = Telecharger(BASE + ISO + ".sha256").Trim().Split(' ')[0].ToLowerInvariant();
                string ver = Telecharger(BASE + "nova-os-version.txt").Trim();
                if (attendu.Length != 64) throw new Exception("L'empreinte de Nova OS en ligne est illisible.");
                string iso = Path.Combine(dossier, ISO);
                bool dejaLa = File.Exists(iso) && Empreinte(iso, "Vérification du fichier déjà téléchargé", 0, 0.05) == attendu;
                if (!dejaLa)
                {
                    TelechargerFichier(BASE + ISO, iso, "Téléchargement de Nova OS", 0, 0.35);
                    Etat("Vérification du téléchargement…", "");
                    if (Empreinte(iso, "Vérification du téléchargement", 0.35, 0.40) != attendu) { try { File.Delete(iso); } catch { } throw new Exception("Le fichier téléchargé est abîmé (empreinte différente). Relancez : il sera téléchargé à nouveau."); }
                }
                if (annule) throw new OperationCanceledException();
                string menu = Path.Combine(dossier, "nova-cle-menu.zip");
                TelechargerFichier(BASE + "nova-cle-menu.zip", menu, "Téléchargement du menu de la clé", 0.40, 0.41);

                // la clé est-elle toujours là, et toujours la même ?
                Cle encore = null;
                foreach (var k in ClesUsb()) if (k.Index == c.Index && k.Pnp == c.Pnp) encore = k;
                if (encore == null) throw new Exception("La clé choisie n'est plus branchée (ou a changé). Rebranchez-la et recommencez.");

                string L;
                if (!miseAJour)
                {
                    // 2. Ventoy sur la clé (efface tout)
                    string ventoy = InstallerVentoyOutil(dossier);
                    Etat("Préparation de la clé (menu de démarrage)…", "Tout le contenu de la clé est effacé.");
                    VentoySurCle(ventoy, c.Index, 0.43, 0.50);
                    if (annule) throw new OperationCanceledException();
                    L = AttendreLecteur(c);
                }
                else
                {
                    L = encore.Lecteur;
                    if (L == null || !Directory.Exists(L + @"\Nova-OS")) throw new Exception("Ce n'est pas une clé Nova préparée par ce programme : utilisez « Créer la clé ».");
                }
                string racine = L + @"\";

                // 3. Fichiers Nova sur la clé
                Directory.CreateDirectory(racine + "Nova-OS");
                Directory.CreateDirectory(racine + "ventoy");
                Directory.CreateDirectory(racine + "Mes fichiers");
                Directory.CreateDirectory(racine + "Autres systèmes");
                File.WriteAllText(racine + @"Autres systèmes\LISEZ-MOI.txt", "Copiez ici d'autres systèmes (fichiers .iso : un autre Linux, l'installation de Windows, un outil de sauvegarde…).\r\nIls apparaîtront tout seuls dans le menu de démarrage de la clé Nova.\r\nLe programme « Créer la clé Nova OS » peut aussi les copier pour vous (bouton « Ajouter un système… »).\r\n", Encoding.UTF8);
                File.WriteAllText(racine + @"Mes fichiers\LISEZ-MOI.txt", "Ce dossier est à vous : vos documents ici sont lisibles sous Windows et sous Nova OS.\r\n", Encoding.UTF8);

                string dest = racine + @"Nova-OS\" + ISO;
                string tmp = dest + ".nouveau";
                CopierFichier(iso, tmp, "Copie de Nova OS sur la clé", 0.50, 0.78);
                if (annule) { try { File.Delete(tmp); } catch { } throw new OperationCanceledException(); }
                Etat("Vérification de la copie…", "Relecture de Nova OS sur la clé.");
                if (Empreinte(tmp, "Vérification de la copie", 0.78, 0.88) != attendu) { try { File.Delete(tmp); } catch { } throw new Exception("La copie sur la clé est abîmée. La clé est peut-être défectueuse : essayez avec une autre clé."); }
                if (File.Exists(dest)) File.Delete(dest);
                File.Move(tmp, dest);
                File.WriteAllText(racine + @"Nova-OS\version.txt", ver, Encoding.ASCII);

                // menu (thème) de la clé
                using (var z = ZipFile.OpenRead(menu))
                    foreach (var e in z.Entries)
                    {
                        if (e.Name.Length == 0) continue;
                        string cible = Path.Combine(racine + "ventoy", e.FullName.Replace('/', '\\'));
                        if (Path.GetFileName(cible) == "ventoy.json") continue;   // écrit ci-dessous
                        Directory.CreateDirectory(Path.GetDirectoryName(cible));
                        e.ExtractToFile(cible, true);
                    }

                // 4. Mémoire (persistance)
                string pers = racine + @"Nova-OS\persistance.dat";
                if (miseAJour) memGo = File.Exists(pers) ? -1 : 0;    // -1 : on garde celle qui existe
                if (memGo > 0)
                {
                    string gz = Path.Combine(dossier, "persistance-" + memGo + "G.dat.gz");
                    if (!File.Exists(gz)) TelechargerFichier(BASE + "persistance-" + memGo + "G.dat.gz", gz, "Téléchargement de la mémoire de Nova OS", 0.88, 0.89);
                    Decompresser(gz, pers, (long)memGo << 30, 0.89, 0.99);
                }
                File.WriteAllText(racine + @"ventoy\ventoy.json", VentoyJson(memGo != 0), new UTF8Encoding(false));

                string fin = miseAJour ? "Nova OS est à jour sur la clé (version " + ver + "). Vos fichiers et réglages sont gardés." :
                    "La clé Nova est prête et vérifiée.\n\nSur la clé (lecteur " + L + ") :\n  • « Mes fichiers » : vos documents, lisibles sous Windows et Nova OS ;\n  • « Autres systèmes » : copiez-y d'autres systèmes (.iso), ou utilisez « Ajouter un système… ».\n\nPour démarrer dessus :\n1. Clé branchée, redémarrez le PC et appuyez plusieurs fois sur F12 au logo Dell.\n2. Choisissez la clé sous « UEFI BOOT ».\n3. La première fois, si un écran bleu « Verification failed » apparaît (Secure Boot) : appuyez sur Entrée, choisissez « Enroll key from disk », puis « VTOYEFI », « ENROLL_THIS_KEY_IN_MOKMANAGER.cer », « Continue », « Yes » et « Reboot ». C'est à faire une seule fois (détails dans le guide).\n4. Dans le menu Nova, choisissez « Nova OS ».";
                Fin(true, miseAJour ? "Clé mise à jour !" : "Clé prête !", fin);
            }
            catch (OperationCanceledException) { Fin(false, "Arrêté.", "La préparation a été arrêtée. Relancez pour terminer la clé."); }
            catch (WebException ex) { Fin(false, "Problème de connexion.", "Un téléchargement n'a pas abouti. Vérifiez la connexion internet puis recommencez.\n\n(" + ex.Message + ")"); }
            catch (UnauthorizedAccessException) { Fin(false, "Accès refusé.", "Windows a refusé l'accès à la clé. Fermez les fenêtres qui l'utilisent, rebranchez-la et recommencez."); }
            catch (Exception ex) { Fin(false, "La clé n'a pas pu être préparée.", ex.Message); }
        }

        static string VentoyJson(bool memoire)
        {
            var sb = new StringBuilder();
            sb.Append("{\n  \"control\": [\n");
            sb.Append("    { \"VTOY_MENU_LANGUAGE\": \"fr_FR\" },\n    { \"VTOY_DEFAULT_MENU_MODE\": \"0\" },\n    { \"VTOY_DEFAULT_IMAGE\": \"/Nova-OS/Nova-OS-amd64.iso\" },\n");
            sb.Append("    { \"VTOY_MENU_TIMEOUT\": \"10\" },\n    { \"VTOY_SECONDARY_BOOT_MENU\": \"0\" },\n    { \"VTOY_DEFAULT_SEARCH_ROOT\": \"/\" },\n    { \"VTOY_FILT_DOT_UNDERSCORE_FILE\": \"1\" }\n  ],\n");
            sb.Append("  \"theme\": { \"file\": \"/ventoy/theme/theme.txt\", \"gfxmode\": \"1024x768\" },\n");
            sb.Append("  \"menu_alias\": [ { \"image\": \"/Nova-OS/Nova-OS-amd64.iso\", \"alias\": \"Nova OS\" } ]");
            if (memoire) sb.Append(",\n  \"persistence\": [ { \"image\": \"/Nova-OS/Nova-OS-amd64.iso\", \"backend\": \"/Nova-OS/persistance.dat\", \"autosel\": 1, \"timeout\": 4 } ]");
            sb.Append("\n}\n");
            return sb.ToString();
        }

        // ---------- Ventoy ----------
        string InstallerVentoyOutil(string dossier)
        {
            Etat("Téléchargement de l'outil de démarrage (Ventoy)…", "");
            string url = VENTOY_SECOURS;
            try
            {
                string json = TelechargerApi(VENTOY_API);
                var m = Regex.Match(json, "\"browser_download_url\"\\s*:\\s*\"(https://[^\"]*ventoy-[0-9.]+-windows\\.zip)\"");
                if (m.Success) url = m.Groups[1].Value;
            }
            catch { }
            string zip = Path.Combine(dossier, Path.GetFileName(url));
            if (!File.Exists(zip)) TelechargerFichier(url, zip, "Téléchargement de Ventoy", 0.41, 0.43);
            string dest = Path.Combine(dossier, Path.GetFileNameWithoutExtension(zip));
            if (!Directory.Exists(dest))
            {
                try { ZipFile.ExtractToDirectory(zip, dest); }
                catch { try { Directory.Delete(dest, true); } catch { } try { File.Delete(zip); } catch { } throw new Exception("L'outil Ventoy téléchargé est abîmé. Relancez."); }
            }
            foreach (var f in Directory.GetFiles(dest, "Ventoy2Disk.exe", SearchOption.AllDirectories)) return f;
            throw new Exception("Ventoy2Disk.exe introuvable dans l'outil téléchargé.");
        }

        void VentoySurCle(string exe, int index, double a, double b)
        {
            string dir = Path.GetDirectoryName(exe);
            foreach (var n in new[] { "cli_log.txt", "cli_percent.txt", "cli_done.txt" }) try { File.Delete(Path.Combine(dir, n)); } catch { }
            var p = Process.Start(new ProcessStartInfo(exe, "VTOYCLI /I /PhyDrive:" + index) { WorkingDirectory = dir, UseShellExecute = false, CreateNoWindow = true });
            string fait = Path.Combine(dir, "cli_done.txt"), pct = Path.Combine(dir, "cli_percent.txt");
            var sw = Stopwatch.StartNew();
            while (!File.Exists(fait))
            {
                if (sw.Elapsed.TotalMinutes > 10) throw new Exception("La préparation de la clé par Ventoy ne se termine pas. Rebranchez la clé et recommencez.");
                try { int v; if (File.Exists(pct) && int.TryParse(File.ReadAllText(pct).Trim(), out v)) Progres(a + (b - a) * v / 100.0); } catch { }
                Thread.Sleep(500);
                if (p.HasExited && !File.Exists(fait)) { Thread.Sleep(1500); break; }
            }
            string r = ""; try { r = File.ReadAllText(fait).Trim(); } catch { }
            if (r != "0")
            {
                string log = ""; try { var lignes = File.ReadAllLines(Path.Combine(dir, "cli_log.txt")); log = string.Join("\n", lignes, Math.Max(0, lignes.Length - 6), Math.Min(6, lignes.Length)); } catch { }
                throw new Exception("Ventoy n'a pas pu préparer la clé. Rebranchez-la (ou essayez une autre clé) et recommencez.\n\n" + log);
            }
        }

        string AttendreLecteur(Cle c)
        {
            Etat("Ouverture du lecteur de la clé…", "");
            for (int i = 0; i < 40; i++)
            {
                Thread.Sleep(1000);
                foreach (var k in ClesUsb())
                    if (k.Index == c.Index && k.Lecteur != null && Directory.Exists(k.Lecteur + @"\")) return k.Lecteur;
                if (i == 15) { try { Diskpart("select disk " + c.Index + "\r\nselect partition 1\r\nassign\r\n"); } catch { } }
            }
            throw new Exception("Windows n'a pas ouvert le lecteur de la clé. Débranchez-la, rebranchez-la, puis cliquez sur « Mettre à jour Nova OS ».");
        }

        // ---------- Ajouter un autre système ----------
        void Ajouter()
        {
            var c = liste.SelectedItem as Cle;
            if (c == null || c.NovaVersion == null || c.Lecteur == null) return;
            var d = new OpenFileDialog { Title = "Choisissez un ou plusieurs systèmes à mettre sur la clé", Filter = "Systèmes (*.iso;*.img;*.wim;*.vhd;*.vhdx;*.efi)|*.iso;*.img;*.wim;*.vhd;*.vhdx;*.efi|Tous les fichiers|*.*", Multiselect = true };
            if (d.ShowDialog(this) != DialogResult.OK) return;
            var fichiers = d.FileNames; string dossier = c.Lecteur + @"\Autres systèmes\";
            long total = 0; foreach (var f in fichiers) total += new FileInfo(f).Length;
            try { var di = new DriveInfo(c.Lecteur.Substring(0, 1)); if (di.AvailableFreeSpace < total + 50000000) { MessageBox.Show(this, "Pas assez de place sur la clé : il faut " + (total / 1e9).ToString("0.0") + " Go, il reste " + (di.AvailableFreeSpace / 1e9).ToString("0.0") + " Go.", Text, MessageBoxButtons.OK, MessageBoxIcon.Warning); return; } } catch { }
            annule = false; Verrou(true); Progres(0);
            new Thread(delegate ()
            {
                try
                {
                    Directory.CreateDirectory(dossier);
                    long fait = 0;
                    foreach (var f in fichiers)
                    {
                        long t = new FileInfo(f).Length;
                        CopierFichier(f, dossier + Path.GetFileName(f), "Copie de « " + Path.GetFileName(f) + " »", (double)fait / total, (double)(fait + t) / total);
                        fait += t;
                    }
                    Fin(true, "Système ajouté !", (fichiers.Length == 1 ? "Le système a été copié" : fichiers.Length + " systèmes ont été copiés") + " sur la clé.\n\nAu démarrage de la clé, il apparaît dans le menu Nova, sous « Autres systèmes ».");
                }
                catch (OperationCanceledException) { Fin(false, "Arrêté.", "La copie a été arrêtée."); }
                catch (Exception ex) { Fin(false, "La copie n'a pas abouti.", ex.Message); }
            }) { IsBackground = true }.Start();
        }

        // ---------- Outils ----------
        static string Telecharger(string url)
        {
            using (var w = new WebClient()) { w.Headers.Add("User-Agent", "Creer-cle-Nova-OS"); w.Encoding = Encoding.UTF8; return w.DownloadString(url); }
        }
        static string TelechargerApi(string url)
        {
            using (var w = new WebClient()) { w.Headers.Add("User-Agent", "Creer-cle-Nova-OS"); w.Headers.Add("Accept", "application/vnd.github+json"); w.Encoding = Encoding.UTF8; return w.DownloadString(url); }
        }

        void TelechargerFichier(string url, string dest, string quoi, double a, double b)
        {
            string part = dest + ".part";
            var req = (HttpWebRequest)WebRequest.Create(url);
            req.UserAgent = "Creer-cle-Nova-OS"; req.AllowAutoRedirect = true; req.Timeout = 60000; req.ReadWriteTimeout = 60000;
            using (var rep = (HttpWebResponse)req.GetResponse())
            using (var src = rep.GetResponseStream())
            using (var dst = new FileStream(part, FileMode.Create, FileAccess.Write, FileShare.None, 1 << 20))
                Pomper(src, dst, rep.ContentLength, quoi, a, b);
            if (File.Exists(dest)) File.Delete(dest);
            File.Move(part, dest);
        }

        void CopierFichier(string src, string dest, string quoi, double a, double b)
        {
            using (var s = new FileStream(src, FileMode.Open, FileAccess.Read, FileShare.Read, 1 << 20))
            using (var d = new FileStream(dest, FileMode.Create, FileAccess.Write, FileShare.None, 1 << 20, FileOptions.WriteThrough))
                Pomper(s, d, s.Length, quoi, a, b);
        }

        void Decompresser(string gz, string dest, long taille, double a, double b)
        {
            using (var s = new GZipStream(new FileStream(gz, FileMode.Open, FileAccess.Read, FileShare.Read, 1 << 20), CompressionMode.Decompress))
            using (var d = new FileStream(dest, FileMode.Create, FileAccess.Write, FileShare.None, 1 << 20))
                Pomper(s, d, taille, "Création de la mémoire de Nova OS", a, b);
        }

        void Pomper(Stream src, Stream dst, long total, string quoi, double a, double b)
        {
            long fait = 0; var buf = new byte[4 << 20]; int n;
            var sw = Stopwatch.StartNew(); long dernier = -1000;
            while ((n = src.Read(buf, 0, buf.Length)) > 0)
            {
                if (annule) throw new OperationCanceledException();
                dst.Write(buf, 0, n); fait += n;
                if (sw.ElapsedMilliseconds - dernier > 400)
                {
                    dernier = sw.ElapsedMilliseconds;
                    double mbs = fait / 1e6 / Math.Max(0.5, sw.Elapsed.TotalSeconds);
                    string reste = total > 0 && mbs > 0 ? " — encore " + Duree((total - fait) / 1e6 / mbs) : "";
                    Etat(quoi + "…", (fait / 1e6).ToString("0") + " Mo" + (total > 0 ? " sur " + (total / 1e6).ToString("0") + " Mo" : "") + "  (" + mbs.ToString("0.0") + " Mo/s)" + reste + ". Ne retirez pas la clé.");
                    if (total > 0) Progres(a + (b - a) * fait / total);
                }
            }
            dst.Flush();
        }

        static string Duree(double s) { return s < 60 ? Math.Ceiling(s) + " s" : Math.Ceiling(s / 60) + " min"; }

        string Empreinte(string f, string quoi, double a, double b)
        {
            using (var sha = SHA256.Create())
            using (var fs = new FileStream(f, FileMode.Open, FileAccess.Read, FileShare.Read, 1 << 20))
            {
                var buf = new byte[4 << 20]; long total = fs.Length, fait = 0; int n;
                while ((n = fs.Read(buf, 0, buf.Length)) > 0)
                {
                    if (annule) throw new OperationCanceledException();
                    sha.TransformBlock(buf, 0, n, null, 0); fait += n;
                    Progres(a + (b - a) * fait / Math.Max(1, total));
                }
                sha.TransformFinalBlock(new byte[0], 0, 0);
                var sb = new StringBuilder(); foreach (byte x in sha.Hash) sb.Append(x.ToString("x2")); return sb.ToString();
            }
        }

        static void Diskpart(string script)
        {
            string f = Path.Combine(Path.GetTempPath(), "nova-diskpart.txt");
            File.WriteAllText(f, script + "exit\r\n", Encoding.ASCII);
            var p = new Process { StartInfo = new ProcessStartInfo("diskpart.exe", "/s \"" + f + "\"") { CreateNoWindow = true, UseShellExecute = false, RedirectStandardOutput = true } };
            p.Start(); p.StandardOutput.ReadToEnd(); p.WaitForExit(120000);
            try { File.Delete(f); } catch { }
        }
    }
}
