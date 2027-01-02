#!/bin/bash
# Nova OS 1.2 — s'exécute DANS le système (chroot), à partir de Nova OS 1.1.
# Ajoute : impression et scanner, Firefox (dépôt Mozilla), outils de dépannage, Suite MAG pour Linux,
# démarrage avec la sphère (Plymouth), version 1.2 partout.
set -e
export DEBIAN_FRONTEND=noninteractive LANG=C
V="${NOVA_VERSION:-1.3}"

apt-get update
# ---------- impression (Brother et la plupart des imprimantes : pilote « sans pilote » IPP) et scanner ----------
apt-get install -y --no-install-recommends \
  cups cups-client cups-bsd cups-filters cups-browsed ipp-usb avahi-daemon libnss-mdns \
  system-config-printer system-config-printer-udev printer-driver-brlaser printer-driver-gutenprint \
  sane-utils sane-airscan simple-scan
# ---------- outils de dépannage ----------
apt-get install -y --no-install-recommends gparted testdisk memtest86+ exfatprogs ntfs-3g dosfstools smartmontools
# ---------- pavé numérique activé d'office (Verr Num) ----------
apt-get install -y --no-install-recommends numlockx
# ---------- bibliothèques de Suite MAG (Electron) ----------
apt-get install -y --no-install-recommends libnss3 libgbm1 libasound2t64 libsecret-1-0 libxss1 libnotify4 libatspi2.0-0t64 libdrm2 xdg-utils
# ---------- démarrage : sphère Nova ----------
apt-get install -y --no-install-recommends plymouth plymouth-label

# ---------- Firefox : paquet .deb de Mozilla (pas le « snap ») ----------
install -d -m 0755 /etc/apt/keyrings
wget -q https://packages.mozilla.org/apt/repo-signing-key.gpg -O /etc/apt/keyrings/packages.mozilla.org.asc
echo "deb [signed-by=/etc/apt/keyrings/packages.mozilla.org.asc] https://packages.mozilla.org/apt mozilla main" > /etc/apt/sources.list.d/mozilla.list
apt-get update
apt-get install -y firefox firefox-l10n-fr
# navigateur par défaut
mkdir -p /etc/xdg/xfce4
printf 'WebBrowser=firefox\n' > /etc/xdg/xfce4/helpers.rc
update-alternatives --set x-www-browser /usr/bin/firefox 2>/dev/null || true

# ---------- Suite MAG pour Linux ----------
if [ -f /tmp/suite-mag-linux.tar.gz ]; then
  rm -rf /opt/suite-mag && mkdir -p /opt/suite-mag
  tar -xzf /tmp/suite-mag-linux.tar.gz -C /opt/suite-mag --strip-components=1
  EXE=$(ls /opt/suite-mag | grep -E '^(suite-mag|Suite MAG|suite_mag)$' | head -1)
  [ -n "$EXE" ] || { echo "Exécutable de Suite MAG introuvable"; ls /opt/suite-mag; exit 1; }
  [ -f /opt/suite-mag/chrome-sandbox ] && chown root:root /opt/suite-mag/chrome-sandbox && chmod 4755 /opt/suite-mag/chrome-sandbox
  printf '#!/bin/sh\nexec "/opt/suite-mag/%s" "$@"\n' "$EXE" > /usr/local/bin/suite-mag && chmod +x /usr/local/bin/suite-mag
  python3 - <<'PY'
import json, os, shutil
R = '/opt/suite-mag/resources/pc'
apps = [a for a in json.load(open(os.path.join(R, 'pc-apps.json'), encoding='utf-8'))['apps'] if os.path.exists(os.path.join(R, a['id'], 'index.html'))]
ic = '/usr/share/icons/hicolor/256x256/apps'; os.makedirs(ic, exist_ok=True)
def icone(i):
    for n in ('icon-512.png', 'icon-192.png'):
        p = os.path.join(R, i, n)
        if os.path.exists(p): return p
for a in apps:
    src = icone(a['id'])
    if src: shutil.copy(src, os.path.join(ic, 'suitemag-%s.png' % a['id']))
    nom = (a.get('name') or a['id']).replace('\n', ' ')
    open('/usr/share/applications/suitemag-%s.desktop' % a['id'], 'w', encoding='utf-8').write(
        '[Desktop Entry]\nType=Application\nName=%s\nExec=suite-mag --app=%s\nIcon=suitemag-%s\nCategories=X-SuiteMAG;\nTerminal=false\n' % (nom, a['id'], a['id']))
if icone('lecteur'): shutil.copy(icone('lecteur'), os.path.join(ic, 'suitemag.png'))
open('/usr/share/applications/suitemag.desktop', 'w', encoding='utf-8').write(
    '[Desktop Entry]\nType=Application\nName=Suite MAG\nComment=Toutes les applis de la Suite MAG\nExec=suite-mag\nIcon=suitemag\nCategories=X-SuiteMAG;Office;\nTerminal=false\n')
print(len(apps), 'applis Suite MAG dans le menu')
PY
  gtk-update-icon-cache -f /usr/share/icons/hicolor 2>/dev/null || true
else
  echo "ATTENTION : Suite MAG pour Linux absente (/tmp/suite-mag-linux.tar.gz)"
fi

# ---------- menu « Outils de dépannage » ----------
ecrire() { printf '[Desktop Entry]\nType=Application\nName=%s\nComment=%s\nExec=%s\nIcon=%s\nTerminal=false\nCategories=X-NovaDepannage;\n' "$2" "$3" "$4" "$5" > "/usr/share/applications/nova-$1.desktop"; }
ecrire partitions "Partitions des disques (GParted)" "Voir, créer ou redimensionner les partitions" "gparted-pkexec" gparted
ecrire disques "Disques" "État des disques, formater une clé" "gnome-disks" gnome-disks
ecrire photorec "Récupérer des fichiers effacés (PhotoRec)" "Retrouver photos et documents effacés d'un disque ou d'une clé" "xfce4-terminal --title=PhotoRec -x sudo photorec" drive-harddisk
ecrire testdisk "Réparer une partition (TestDisk)" "Retrouver une partition perdue ou réparer un démarrage" "xfce4-terminal --title=TestDisk -x sudo testdisk" drive-harddisk
ecrire memoire "Test de la mémoire" "Explique comment lancer le test de la mémoire au démarrage" "xfce4-terminal --title='Test de la mémoire' --hold -x sh -c 'echo; echo \"  Le test de la mémoire se lance au démarrage :\"; echo \"  redémarrez sur la clé, puis choisissez « Tester la mémoire du PC » dans le menu Nova OS.\"; echo; echo \"  (il faut que le Secure Boot soit désactivé dans le BIOS pour ce test)\"'" utilities-system-monitor

# ---------- démarrage avec la sphère ----------
plymouth-set-default-theme nova || update-alternatives --install /usr/share/plymouth/themes/default.plymouth default.plymouth /usr/share/plymouth/themes/nova/nova.plymouth 200
update-alternatives --set default.plymouth /usr/share/plymouth/themes/nova/nova.plymouth 2>/dev/null || true

# ---------- version 1.2 ----------
sed -i "s/^PRETTY_NAME=.*/PRETTY_NAME=\"Nova OS $V (basé sur Ubuntu 24.04 LTS)\"/" /etc/os-release /usr/lib/os-release 2>/dev/null || true
echo "Nova OS $V \\n \\l" > /etc/issue
sed -i -E "s/(version|shortVersion|versionedName|shortVersionedName):(.*)1\.1/\1:\21.2/" /etc/calamares/branding/nova/branding.desc 2>/dev/null || true
sed -i "s/Nova OS 1\.1/Nova OS $V/g" /etc/calamares/branding/nova/branding.desc 2>/dev/null || true

# ---------- barre du haut et bureau : valeurs par défaut plus grandes ----------
if [ -f /etc/xdg/xfce4/panel/default.xml ]; then
  sed -i -E 's/(name="size" type="uint" value=")[0-9]+"/\140"/; s/(name="icon-size" type="uint" value=")[0-9]+"/\128"/' /etc/xdg/xfce4/panel/default.xml
fi

# pavé numérique aussi dans les consoles texte
cat > /etc/systemd/system/nova-verrnum.service <<'UNIT'
[Unit]
Description=Nova OS : Verr Num activé dans les consoles
After=getty.target
[Service]
Type=oneshot
ExecStart=/bin/sh -c 'for t in /dev/tty[1-6]; do setleds -D +num < $t; done'
[Install]
WantedBy=multi-user.target
UNIT
systemctl enable nova-verrnum.service 2>/dev/null || ln -sf /etc/systemd/system/nova-verrnum.service /etc/systemd/system/multi-user.target.wants/nova-verrnum.service

# ---------- message de bienvenue ----------
cat > "/etc/skel/Bureau/Bienvenue dans Nova OS.txt" <<EOF
Bienvenue dans Nova OS $V !

Menu des applications : en haut à gauche de l'écran.

Nouveau dans Nova OS (versions 1.2 et $V) :
  - Impression et scanner : Applications > Paramètres > Imprimantes > Ajouter.
    Votre imprimante (Brother…) est trouvée toute seule sur le Wi-Fi ou en USB.
    Pour scanner : Applications > Graphisme > Numériseur de documents.
  - Firefox est le navigateur internet.
  - Suite MAG : vos applis sont dans Applications > Suite MAG,
    dont « Cap 2027 », votre tableau de bord de l'année.
  - Outils de dépannage : Applications > Outils de dépannage
    (partitions, récupération de fichiers effacés, réparation de disque).
  - Sur la clé Nova, vos fichiers et réglages sont gardés d'un démarrage à l'autre.
    Pour démarrer « à neuf » : au menu de démarrage, choisissez la ligne
    « sans mémoriser ».

Wi-Fi : icône réseau en haut à droite.
EOF

apt-get clean
rm -rf /var/lib/apt/lists/* /tmp/* /var/cache/apt/*.bin
update-initramfs -u -k all
echo "NOVA_${V}_OK"
