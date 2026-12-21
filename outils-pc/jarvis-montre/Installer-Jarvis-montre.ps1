# Installer Jarvis sur la montre (Amazfit T-Rex 3) depuis le PC, par la voie officielle de Zepp.
# Tout se fait dans un dossier à part (%LOCALAPPDATA%\JarvisMontre) : rien n'est installé dans Windows.
#  1. Node.js portable (site officiel nodejs.org)
#  2. Zeus CLI, l'outil officiel de Zepp
#  3. le code de Jarvis (dépôt GitHub atelier-signature)
#  4. connexion à votre compte Zepp, puis QR code à scanner avec l'appli Zepp

$ErrorActionPreference = 'Stop'
$Host.UI.RawUI.WindowTitle = 'Installer Jarvis sur la montre'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$Branche  = 'montre-nova'
$Dossier  = Join-Path $env:LOCALAPPDATA 'JarvisMontre'
$NodeVer  = 'v20.18.1'
$NodeDir  = Join-Path $Dossier "node-$NodeVer-win-x64"
$Npm      = Join-Path $NodeDir 'npm.cmd'
$Outils   = Join-Path $Dossier 'outils'
$Zeus     = Join-Path $Outils 'zeus.cmd'
New-Item -ItemType Directory -Force -Path $Dossier, $Outils | Out-Null

function Titre($t) { Write-Host ''; Write-Host "  $t" -ForegroundColor Cyan; Write-Host ('  ' + ('-' * $t.Length)) -ForegroundColor DarkCyan }
function Ok($t)    { Write-Host "  [OK] $t" -ForegroundColor Green }
function Info($t)  { Write-Host "  $t" }
function Alerte($t){ Write-Host "  [!] $t" -ForegroundColor Yellow }

try {
  Clear-Host
  Write-Host ''
  Write-Host '   J A R V I S   -   installation sur la montre T-Rex 3' -ForegroundColor Cyan
  Write-Host ''
  Info 'Avant de commencer, sur le téléphone :'
  Info '  - l''appli Zepp est ouverte et la montre est connectée ;'
  Info '  - le mode développeur est activé : Zepp > Profil > Paramètres > À propos, touchez 7 fois le logo Zepp.'
  Read-Host '  Appuyez sur Entrée pour continuer'

  Titre '1. Node.js (outil nécessaire à Zepp)'
  if (-not (Test-Path $Npm)) {
    Info 'Téléchargement depuis nodejs.org (environ 30 Mo)...'
    $zip = Join-Path $Dossier 'node.zip'
    Invoke-WebRequest -UseBasicParsing -Uri "https://nodejs.org/dist/$NodeVer/node-$NodeVer-win-x64.zip" -OutFile $zip
    Expand-Archive -Force -Path $zip -DestinationPath $Dossier
    Remove-Item $zip -Force
  }
  $env:Path = "$NodeDir;$Outils;$env:Path"
  Ok 'Node.js prêt.'

  Titre '2. Zeus CLI (outil officiel de Zepp)'
  if (-not (Test-Path $Zeus)) {
    Info 'Installation de @zeppos/zeus-cli...'
    & $Npm install -g --prefix $Outils '@zeppos/zeus-cli' --no-audit --no-fund
    if (-not (Test-Path $Zeus)) { throw 'Zeus CLI ne s''est pas installé.' }
  }
  Ok 'Zeus CLI prêt.'

  Titre '3. Le code de Jarvis'
  $zipc = Join-Path $Dossier 'code.zip'
  $tmp  = Join-Path $Dossier 'code'
  if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
  Invoke-WebRequest -UseBasicParsing -Uri "https://github.com/gilbertmamadou-design/atelier-signature/archive/refs/heads/$Branche.zip" -OutFile $zipc
  Expand-Archive -Force -Path $zipc -DestinationPath $tmp
  Remove-Item $zipc -Force
  $Jarvis = Get-ChildItem -Path $tmp -Directory | ForEach-Object { Join-Path $_.FullName 'zepp\jarvis' } | Where-Object { Test-Path $_ } | Select-Object -First 1
  if (-not $Jarvis) { throw 'Le dossier zepp\jarvis est introuvable dans le code téléchargé.' }
  Set-Location $Jarvis
  & $Npm install --no-audit --no-fund
  Ok 'Code de Jarvis prêt.'

  Titre '4. Connexion à votre compte Zepp'
  Info 'Une page de connexion Zepp va s''ouvrir dans le navigateur.'
  Info 'Connectez-vous avec le MÊME compte que l''appli Zepp du téléphone, puis revenez ici.'
  & $Zeus login

  Titre '5. Envoi vers la montre'
  Info 'Si une liste de montres apparaît, choisissez « trex3 » avec les flèches puis Entrée.'
  Info 'Un QR code va s''afficher ici : scannez-le avec Zepp > Profil > T-Rex 3 > Mode développeur > scan.'
  & $Zeus preview
  Write-Host ''
  Ok 'Terminé. Jarvis s''installe sur la montre (environ une minute, montre près du téléphone).'
  Info 'Ensuite : Majordome > Réglages > Montre connectée > Copier le jeton,'
  Info 'puis Zepp > Profil > T-Rex 3 > Jarvis > Réglages > coller le jeton (port 47615).'
  Info ''
  Info 'Si Zeus refuse l''identifiant de l''appli (appId) : créez une appli sur console.zepp.com'
  Info 'et envoyez-moi son numéro, je l''adapterai.'
} catch {
  Alerte "Erreur : $($_.Exception.Message)"
  Info 'Faites une photo de cet écran et envoyez-la : je regarde.'
}
Read-Host '  Appuyez sur Entrée pour fermer'
