// Créer la clé Nova OS — programme Windows qui prépare tout seul une clé USB de démarrage Nova OS.
//
// 1. Il ne montre QUE les clés USB (jamais un disque interne, jamais le disque de Windows).
// 2. Il télécharge la dernière version de Nova OS (release GitHub « nova-os ») et vérifie son empreinte SHA-256.
//    Si le fichier a déjà été téléchargé et qu'il est intact, il est réutilisé.
// 3. Après confirmation, il vide la clé (diskpart « clean »), écrit l'image (les premiers Mo en dernier, pour que
//    Windows ne monte pas la clé en cours d'écriture) puis relit toute la clé pour vérifier qu'elle est identique.
//
// Compilé sur Windows avec le compilateur C# livré avec .NET Framework 4 (C# 5) : voir .github/workflows/nova-cle.yml.
// Demande les droits administrateur (manifeste), indispensables pour écrire une clé de démarrage.

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Management;
using System.Net;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32.SafeHandles;

namespace NovaCle
{
    class Cle
    {
        public int Index;
        public string Modele, Pnp, Lettres;
        public long Taille;
        public override string ToString()
        {
            string t = (Taille / 1e9).ToString("0.0") + " Go";
            return Modele + "  —  " + t + (Lettres.Length > 0 ? "  —  " + Lettres : "") + "  (disque n° " + Index + ")";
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
        const long TAILLE_MINI = 2000000000L;      // 2 Go (l'image fait 1,5 Go)
        const long TAILLE_ALERTE = 130000000000L;  // au-delà de 130 Go : deuxième confirmation (gros disque externe ?)

        static readonly Color FOND = Color.FromArgb(11, 16, 32), CARTE = Color.FromArgb(20, 28, 52), CYAN = Color.FromArgb(111, 246, 255), ROSE = Color.FromArgb(255, 46, 126), TEXTE = Color.FromArgb(232, 236, 248), DOUX = Color.FromArgb(150, 165, 200);

        ComboBox liste;
        Button bActualiser, bCreer, bFermer;
        ProgressBar barre;
        Label etat, detail, version;
        volatile bool annule, occupe;
        Thread travail;

        public Fenetre()
        {
            Text = "Créer la clé Nova OS";
            Font = new Font("Segoe UI", 10f);
            BackColor = FOND; ForeColor = TEXTE;
            FormBorderStyle = FormBorderStyle.FixedSingle; MaximizeBox = false;
            ClientSize = new Size(640, 430);
            StartPosition = FormStartPosition.CenterScreen;
            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }

            var titre = new Label { Text = "Nova OS", Font = new Font("Segoe UI Semibold", 24f), ForeColor = CYAN, AutoSize = true, Location = new Point(28, 18) };
            var sous = new Label { Text = "Prépare une clé USB pour démarrer votre PC sur Nova OS.", ForeColor = DOUX, AutoSize = true, Location = new Point(32, 66) };
            version = new Label { Text = "", ForeColor = DOUX, AutoSize = true, Location = new Point(460, 34), Font = new Font("Segoe UI", 9f) };

            var l1 = new Label { Text = "1.  Branchez la clé USB (2 Go minimum) puis choisissez-la :", AutoSize = true, Location = new Point(30, 108) };
            liste = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList, Location = new Point(34, 136), Width = 470, BackColor = CARTE, ForeColor = TEXTE, FlatStyle = FlatStyle.Flat };
            bActualiser = Bouton("Actualiser", new Point(514, 134), 96, CARTE);
            bActualiser.Click += delegate { Lister(); };

            var l2 = new Label { Text = "2.  Tout le contenu de la clé sera effacé.", AutoSize = true, Location = new Point(30, 182), ForeColor = ROSE };
            var l3 = new Label { Text = "3.  Cliquez sur « Créer la clé » : téléchargement, écriture et vérification se font tout seuls.", AutoSize = false, Size = new Size(590, 44), Location = new Point(30, 210) };

            barre = new ProgressBar { Location = new Point(34, 268), Width = 576, Height = 18, Maximum = 1000 };
            etat = new Label { Text = "Prêt.", AutoSize = false, Size = new Size(576, 24), Location = new Point(32, 294), Font = new Font("Segoe UI Semibold", 10.5f) };
            detail = new Label { Text = "", AutoSize = false, Size = new Size(576, 40), Location = new Point(32, 320), ForeColor = DOUX, Font = new Font("Segoe UI", 9f) };

            bCreer = Bouton("Créer la clé", new Point(34, 372), 200, Color.FromArgb(0, 150, 170));
            bCreer.Font = new Font("Segoe UI Semibold", 11f);
            bCreer.Click += delegate { Creer(); };
            bFermer = Bouton("Fermer", new Point(510, 372), 100, CARTE);
            bFermer.Click += delegate { if (occupe) { annule = true; etat.Text = "Arrêt en cours…"; } else Close(); };

            Controls.AddRange(new Control[] { titre, sous, version, l1, liste, bActualiser, l2, l3, barre, etat, detail, bCreer, bFermer });
            FormClosing += delegate (object s, FormClosingEventArgs e)
            {
                if (occupe)
                {
                    if (MessageBox.Show(this, "Une clé est en cours de préparation. Arrêter maintenant ?\nLa clé ne sera pas utilisable et devra être refaite.", "Créer la clé Nova OS", MessageBoxButtons.YesNo, MessageBoxIcon.Warning) == DialogResult.Yes) annule = true;
                    e.Cancel = true;
                }
            };
            Shown += delegate { Lister(); ChargerVersion(); };
        }

        Button Bouton(string t, Point p, int w, Color c)
        {
            var b = new Button { Text = t, Location = p, Width = w, Height = 34, FlatStyle = FlatStyle.Flat, BackColor = c, ForeColor = Color.White, Cursor = Cursors.Hand };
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
                try { string v = Telecharger(BASE + "nova-os-version.txt").Trim(); Ui(delegate { version.Text = "Version en ligne : " + v; }); }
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
                    var lettres = new List<string>(); bool contientWindows = false;
                    foreach (ManagementObject p in d.GetRelated("Win32_DiskPartition"))
                        foreach (ManagementObject l in p.GetRelated("Win32_LogicalDisk"))
                        {
                            string id = Convert.ToString(l["DeviceID"]) ?? "";
                            lettres.Add(id);
                            if (id.ToUpperInvariant() == systeme) contientWindows = true;
                        }
                    if (contientWindows) continue;   // par sécurité, même s'il était vu comme USB
                    res.Add(new Cle { Index = Convert.ToInt32(d["Index"]), Modele = (Convert.ToString(d["Model"]) ?? "Clé USB").Trim(), Pnp = pnp, Taille = taille, Lettres = string.Join(" ", lettres.ToArray()) });
                }
            }
            return res;
        }

        void Lister()
        {
            liste.Items.Clear();
            try
            {
                foreach (var c in ClesUsb()) liste.Items.Add(c);
            }
            catch (Exception ex) { Etat("Impossible de lire la liste des disques.", ex.Message); }
            if (liste.Items.Count > 0) { liste.SelectedIndex = 0; if (!occupe) Etat("Prêt.", liste.Items.Count == 1 ? "Une clé USB trouvée." : liste.Items.Count + " clés USB trouvées : vérifiez bien laquelle est choisie."); }
            else if (!occupe) Etat("Aucune clé USB trouvée.", "Branchez une clé USB puis cliquez sur « Actualiser ».");
        }

        void Verrou(bool on)
        {
            occupe = on; liste.Enabled = !on; bActualiser.Enabled = !on; bCreer.Enabled = !on;
            bFermer.Text = on ? "Arrêter" : "Fermer";
        }

        void Creer()
        {
            var c = liste.SelectedItem as Cle;
            if (c == null) { MessageBox.Show(this, "Branchez une clé USB puis cliquez sur « Actualiser ».", "Créer la clé Nova OS", MessageBoxButtons.OK, MessageBoxIcon.Information); return; }
            if (c.Taille < TAILLE_MINI) { MessageBox.Show(this, "Cette clé est trop petite (" + (c.Taille / 1e9).ToString("0.0") + " Go). Il faut au moins 2 Go.", "Créer la clé Nova OS", MessageBoxButtons.OK, MessageBoxIcon.Warning); return; }
            string msg = "Tout le contenu de cette clé va être EFFACÉ :\n\n" + c.Modele + "  —  " + (c.Taille / 1e9).ToString("0.0") + " Go" + (c.Lettres.Length > 0 ? "  (" + c.Lettres + ")" : "") + "\n\nContinuer ?";
            if (MessageBox.Show(this, msg, "Créer la clé Nova OS", MessageBoxButtons.YesNo, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2) != DialogResult.Yes) return;
            if (c.Taille > TAILLE_ALERTE && MessageBox.Show(this, "Ce support fait " + (c.Taille / 1e9).ToString("0") + " Go : est-ce bien une clé USB et pas un disque dur externe avec vos fichiers ?\n\nTout son contenu sera effacé.", "Créer la clé Nova OS", MessageBoxButtons.YesNo, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2) != DialogResult.Yes) return;
            annule = false; Verrou(true); Progres(0);
            travail = new Thread(delegate () { Preparer(c); }) { IsBackground = true };
            travail.Start();
        }

        void Fin(bool ok, string titre, string texte)
        {
            Ui(delegate
            {
                Verrou(false);
                etat.Text = titre; detail.Text = ok ? "Vous pouvez retirer la clé." : texte;
                if (ok) Progres(1);
                MessageBox.Show(this, texte, titre, MessageBoxButtons.OK, ok ? MessageBoxIcon.Information : MessageBoxIcon.Error);
                Lister();
            });
        }

        // ---------- Le travail ----------
        void Preparer(Cle c)
        {
            try
            {
                string dossier = Path.Combine(Path.GetTempPath(), "NovaOS");
                Directory.CreateDirectory(dossier);
                string fichier = Path.Combine(dossier, ISO);

                Etat("Recherche de la dernière version…", "");
                string attendu = Telecharger(BASE + ISO + ".sha256").Trim().Split(' ')[0].ToLowerInvariant();
                if (attendu.Length != 64) throw new Exception("L'empreinte de Nova OS en ligne est illisible.");

                bool dejaLa = false;
                if (File.Exists(fichier))
                {
                    Etat("Vérification du fichier déjà téléchargé…", "");
                    dejaLa = Empreinte(fichier, "Vérification du fichier déjà téléchargé", 0, 0.08) == attendu;
                }
                if (!dejaLa)
                {
                    TelechargerFichier(BASE + ISO, fichier, 0, 0.45);
                    if (annule) throw new OperationCanceledException();
                    Etat("Vérification du téléchargement…", "");
                    if (Empreinte(fichier, "Vérification du téléchargement", 0.45, 0.5) != attendu)
                    {
                        try { File.Delete(fichier); } catch { }
                        throw new Exception("Le fichier téléchargé est abîmé (empreinte différente). Relancez : il sera téléchargé à nouveau.");
                    }
                }
                if (annule) throw new OperationCanceledException();

                // la clé est-elle toujours là, et toujours la même ?
                Cle encore = null;
                foreach (var k in ClesUsb()) if (k.Index == c.Index && k.Pnp == c.Pnp) encore = k;
                if (encore == null) throw new Exception("La clé choisie n'est plus branchée (ou a changé). Rebranchez-la et recommencez.");

                Etat("Préparation de la clé…", "Effacement de l'ancien contenu.");
                Diskpart("select disk " + c.Index + "\r\nattributes disk clear readonly noerr\r\nonline disk noerr\r\nclean\r\nrescan\r\n");
                Thread.Sleep(1500);
                if (annule) throw new OperationCanceledException();

                Ecrire(fichier, c.Index, 0.5, 0.88);
                if (annule) throw new OperationCanceledException();

                Etat("Vérification de la clé…", "Relecture complète de la clé.");
                string surCle = EmpreinteDisque(c.Index, new FileInfo(fichier).Length, 0.88, 1.0);
                if (surCle != attendu) throw new Exception("La vérification a échoué : la clé ne contient pas exactement Nova OS. Elle est peut-être abîmée : essayez avec une autre clé.");
                try { Diskpart("rescan\r\n"); } catch { }

                Fin(true, "Clé prête !", "La clé Nova OS est prête et vérifiée.\n\nPour démarrer dessus :\n1. Laissez la clé branchée et redémarrez le PC.\n2. Au logo Dell, appuyez plusieurs fois sur F12.\n3. Sous « UEFI BOOT », choisissez la ligne avec le nom de votre clé.\n\nSi Windows propose de formater la clé, cliquez sur « Annuler » : c'est normal, Windows ne sait pas lire ce format.");
            }
            catch (OperationCanceledException) { Fin(false, "Arrêté.", "La préparation a été arrêtée. La clé n'est pas utilisable : relancez « Créer la clé » pour la refaire."); }
            catch (WebException ex) { Fin(false, "Problème de connexion.", "Le téléchargement de Nova OS n'a pas abouti. Vérifiez la connexion internet puis recommencez.\n\n(" + ex.Message + ")"); }
            catch (UnauthorizedAccessException) { Fin(false, "Accès refusé.", "Windows a refusé l'écriture sur la clé. Fermez les fenêtres qui l'utilisent, rebranchez-la, et relancez le programme (il doit être lancé en administrateur)."); }
            catch (Exception ex) { Fin(false, "La clé n'a pas pu être créée.", ex.Message); }
        }

        static string Telecharger(string url)
        {
            using (var w = new WebClient()) { w.Headers.Add("User-Agent", "Creer-cle-Nova-OS"); w.Encoding = Encoding.UTF8; return w.DownloadString(url); }
        }

        void TelechargerFichier(string url, string dest, double a, double b)
        {
            string part = dest + ".part";
            var req = (HttpWebRequest)WebRequest.Create(url);
            req.UserAgent = "Creer-cle-Nova-OS"; req.AllowAutoRedirect = true; req.Timeout = 60000; req.ReadWriteTimeout = 60000;
            using (var rep = (HttpWebResponse)req.GetResponse())
            using (var src = rep.GetResponseStream())
            using (var dst = new FileStream(part, FileMode.Create, FileAccess.Write, FileShare.None, 1 << 20))
            {
                long total = rep.ContentLength, fait = 0; var buf = new byte[1 << 20]; int n;
                var sw = Stopwatch.StartNew(); long dernier = 0;
                while ((n = src.Read(buf, 0, buf.Length)) > 0)
                {
                    if (annule) throw new OperationCanceledException();
                    dst.Write(buf, 0, n); fait += n;
                    if (sw.ElapsedMilliseconds - dernier > 400)
                    {
                        dernier = sw.ElapsedMilliseconds;
                        double mbs = fait / 1e6 / Math.Max(0.5, sw.Elapsed.TotalSeconds);
                        string reste = total > 0 && mbs > 0 ? " — encore " + Duree((total - fait) / 1e6 / mbs) : "";
                        Etat("Téléchargement de Nova OS…", (fait / 1e6).ToString("0") + " Mo" + (total > 0 ? " sur " + (total / 1e6).ToString("0") + " Mo" : "") + "  (" + mbs.ToString("0.0") + " Mo/s)" + reste);
                        if (total > 0) Progres(a + (b - a) * fait / total);
                    }
                }
            }
            if (File.Exists(dest)) File.Delete(dest);
            File.Move(part, dest);
        }

        static string Duree(double s)
        {
            if (s < 60) return Math.Ceiling(s) + " s";
            return Math.Ceiling(s / 60) + " min";
        }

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
                return Hex(sha.Hash);
            }
        }

        static string Hex(byte[] h) { var sb = new StringBuilder(); foreach (byte x in h) sb.Append(x.ToString("x2")); return sb.ToString(); }

        static void Diskpart(string script)
        {
            string f = Path.Combine(Path.GetTempPath(), "nova-diskpart.txt");
            File.WriteAllText(f, script + "exit\r\n", Encoding.ASCII);
            var p = new Process { StartInfo = new ProcessStartInfo("diskpart.exe", "/s \"" + f + "\"") { CreateNoWindow = true, UseShellExecute = false, RedirectStandardOutput = true } };
            p.Start(); string sortie = p.StandardOutput.ReadToEnd(); p.WaitForExit(120000);
            try { File.Delete(f); } catch { }
            if (p.ExitCode != 0) throw new Exception("Windows n'a pas pu effacer la clé (diskpart, code " + p.ExitCode + "). Rebranchez la clé et recommencez.\n\n" + sortie.Trim());
        }

        // ---------- Écriture brute sur la clé ----------
        const uint GENERIC_READ = 0x80000000, GENERIC_WRITE = 0x40000000, FILE_SHARE_READ = 1, FILE_SHARE_WRITE = 2, OPEN_EXISTING = 3, FILE_FLAG_WRITE_THROUGH = 0x80000000;
        [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
        static extern SafeFileHandle CreateFile(string nom, uint acces, uint partage, IntPtr secu, uint creation, uint drapeaux, IntPtr modele);

        static FileStream Disque(int index, bool ecriture)
        {
            var h = CreateFile(@"\\.\PhysicalDrive" + index, ecriture ? (GENERIC_READ | GENERIC_WRITE) : GENERIC_READ, FILE_SHARE_READ | FILE_SHARE_WRITE, IntPtr.Zero, OPEN_EXISTING, ecriture ? FILE_FLAG_WRITE_THROUGH : 0, IntPtr.Zero);
            if (h.IsInvalid)
            {
                int err = Marshal.GetLastWin32Error();
                if (err == 5) throw new UnauthorizedAccessException();
                throw new Exception("Impossible d'ouvrir la clé (erreur Windows " + err + "). Rebranchez-la et recommencez.");
            }
            return new FileStream(h, ecriture ? FileAccess.ReadWrite : FileAccess.Read, 4096, false);
        }

        void Ecrire(string fichier, int index, double a, double b)
        {
            const int DEBUT = 1 << 20;            // le premier Mo (tables de partitions) est écrit en dernier
            const int BLOC = 4 << 20;
            using (var src = new FileStream(fichier, FileMode.Open, FileAccess.Read, FileShare.Read, 1 << 20))
            using (var dst = Disque(index, true))
            {
                long total = src.Length, fait = 0;
                var premier = new byte[DEBUT]; int lu = 0;
                while (lu < DEBUT) { int n = src.Read(premier, lu, DEBUT - lu); if (n <= 0) break; lu += n; }
                dst.Seek(DEBUT, SeekOrigin.Begin);
                var buf = new byte[BLOC]; var sw = Stopwatch.StartNew(); long dernier = 0;
                while (true)
                {
                    int n = 0; while (n < BLOC) { int r = src.Read(buf, n, BLOC - n); if (r <= 0) break; n += r; }
                    if (n == 0) break;
                    if (annule) throw new OperationCanceledException();
                    int m = (n + 511) / 512 * 512;           // toujours des secteurs entiers
                    if (m > n) Array.Clear(buf, n, m - n);
                    dst.Write(buf, 0, m); fait += n;
                    if (sw.ElapsedMilliseconds - dernier > 400)
                    {
                        dernier = sw.ElapsedMilliseconds;
                        double mbs = fait / 1e6 / Math.Max(0.5, sw.Elapsed.TotalSeconds);
                        Etat("Écriture de Nova OS sur la clé…", (fait / 1e6).ToString("0") + " Mo sur " + (total / 1e6).ToString("0") + " Mo  (" + mbs.ToString("0.0") + " Mo/s) — encore " + Duree((total - fait) / 1e6 / Math.Max(0.1, mbs)) + ". Ne retirez pas la clé.");
                        Progres(a + (b - a) * fait / total);
                    }
                }
                dst.Flush();
                dst.Seek(0, SeekOrigin.Begin);
                dst.Write(premier, 0, (lu + 511) / 512 * 512);
                dst.Flush();
            }
        }

        string EmpreinteDisque(int index, long longueur, double a, double b)
        {
            using (var sha = SHA256.Create())
            using (var d = Disque(index, false))
            {
                var buf = new byte[4 << 20]; long fait = 0;
                while (fait < longueur)
                {
                    if (annule) throw new OperationCanceledException();
                    int voulu = (int)Math.Min(buf.Length, longueur - fait);
                    int lire = (voulu + 511) / 512 * 512, n = 0;
                    while (n < lire) { int r = d.Read(buf, n, lire - n); if (r <= 0) break; n += r; }
                    if (n < voulu) throw new Exception("La clé est plus petite que prévu ou illisible.");
                    sha.TransformBlock(buf, 0, voulu, null, 0); fait += voulu;
                    Progres(a + (b - a) * fait / longueur);
                }
                sha.TransformFinalBlock(new byte[0], 0, 0);
                return Hex(sha.Hash);
            }
        }
    }
}
