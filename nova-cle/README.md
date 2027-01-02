# Créer la clé Nova OS (version 2)

Programme Windows (`Creer-cle-Nova-OS.exe`) qui prépare une clé USB Nova « à plusieurs lecteurs », sans autre logiciel.

- Ne propose **que les disques USB** (jamais un disque SATA/NVMe/eMMC, jamais celui qui porte Windows) ;
  deuxième confirmation au-delà de 130 Go. Ventoy refuse aussi un disque non USB.
- Installe **Ventoy** sur la clé (dernière version, téléchargée depuis ventoy/Ventoy ; `Ventoy2Disk.exe VTOYCLI /I /PhyDrive:N`,
  Secure Boot activé, MBR pour les vieux PC aussi).
- Copie `Nova-OS/Nova-OS-amd64.iso` (release `nova-os`, empreinte SHA-256 vérifiée avant et après copie),
  le menu Nova (`ventoy/theme`, `ventoy/ventoy.json` : langue, délai, Nova par défaut, persistance),
  la mémoire `Nova-OS/persistance.dat` (ext4 `casper-rw`, 1 à 16 Go, livrée compressée),
  et crée `Mes fichiers` et `Autres systèmes`.
- **Mettre à jour Nova OS** : remplace seulement l'image sur une clé Nova (fichiers et mémoire gardés).
- **Ajouter un système…** : copie des `.iso` dans `Autres systèmes` (ils apparaissent dans le menu de la clé).

Fabrication : `.github/workflows/nova-cle.yml`. Le système est fabriqué et testé par `.github/workflows/nova-os.yml`.
