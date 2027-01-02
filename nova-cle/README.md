# Créer la clé Nova OS

Programme Windows (`Creer-cle-Nova-OS.exe`) qui prépare une clé USB de démarrage Nova OS sans autre logiciel.

- Ne propose **que les disques USB** (jamais un disque SATA/NVMe/eMMC, jamais celui qui porte Windows) ;
  deuxième confirmation au-delà de 130 Go (disque externe ?).
- Télécharge `Nova-OS-amd64.iso` depuis la release fixe `nova-os`, vérifie l'empreinte SHA-256
  (un fichier déjà téléchargé et intact est réutilisé, dans `%TEMP%\NovaOS`).
- Vide la clé (`diskpart clean`), écrit l'image en mode brut (le premier Mo en dernier, pour que Windows
  ne monte pas la clé pendant l'écriture), puis relit la clé entière et compare l'empreinte.

Fabrication : `.github/workflows/nova-cle.yml` (compilateur C# de .NET Framework 4, aucun téléchargement).

Nouvelle version du système : mettre l'image en morceaux sur la branche `nova-os-iso`
(`iso/Nova-OS-amd64.iso.part-NN`), son empreinte dans `nova-os.sha256`, le numéro dans `nova-os-version.txt`.
Le programme prend toujours la version en ligne : rien à changer chez l'utilisateur.
