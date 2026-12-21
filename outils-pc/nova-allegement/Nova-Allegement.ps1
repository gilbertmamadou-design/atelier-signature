# Nova - Allègement du téléphone (Oukitel WP60 et autres Android)
# Passe par ADB depuis le PC. Rien n'est supprimé : les applis sont seulement désactivées,
# et tout ce que fait cet outil est noté pour pouvoir le rétablir (menu « Tout rétablir »).

$ErrorActionPreference = 'Stop'
$Host.UI.RawUI.WindowTitle = 'Nova - Allègement du téléphone'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }

$Dossier  = Join-Path $env:LOCALAPPDATA 'NovaAllegement'
$Journal  = Join-Path $Dossier 'desactivees.txt'      # une appli désactivée par ligne
$Anim     = Join-Path $Dossier 'animations.txt'       # réglages d'animation d'avant
$AdbDir   = Join-Path $Dossier 'platform-tools'
$Adb      = Join-Path $AdbDir 'adb.exe'
New-Item -ItemType Directory -Force -Path $Dossier | Out-Null

# Applis souvent préinstallées et sans risque à désactiver. Chacune est proposée une par une.
$Candidates = [ordered]@{
  'com.google.android.apps.youtube.music'      = 'YouTube Music'
  'com.google.android.apps.youtube.kids'       = 'YouTube Kids'
  'com.google.android.apps.tachyon'            = 'Google Meet'
  'com.google.android.videos'                  = 'Google TV (films et séries)'
  'com.google.android.apps.subscriptions.red'  = 'Google One'
  'com.google.android.apps.magazines'          = 'Google Actualités'
  'com.google.android.apps.podcasts'           = 'Google Podcasts'
  'com.google.android.apps.books'              = 'Google Play Livres'
  'com.google.android.feedback'                = 'Envoi de commentaires Google'
  'com.facebook.appmanager'                    = 'Facebook (gestionnaire préinstallé)'
  'com.facebook.services'                      = 'Facebook (services préinstallés)'
  'com.facebook.system'                        = 'Facebook (installeur préinstallé)'
  'com.netflix.partner.activation'             = 'Netflix (activation préinstallée)'
  'com.amazon.appmanager'                      = 'Amazon (installeur préinstallé)'
  'com.debug.loggerui'                         = 'Journal de débogage MediaTek'
}
# Jamais proposées : sans elles le téléphone pourrait mal fonctionner, ou Socle et Majordome perdraient une fonction.
$Interdites = 'launcher|systemui|settings|phone|telephony|dialer|contacts|messag|mms|sms|camera|gallery|bluetooth|nfc|wifi|inputmethod|keyboard|packageinstaller|permission|gms|gsf|vending|webview|chrome|clock|deskclock|calendar|provider|setupwizard|fingerprint|biometric|update|ota|socle|majordome|mag'

function Titre($t) { Write-Host ''; Write-Host "  $t" -ForegroundColor Cyan; Write-Host ('  ' + ('-' * $t.Length)) -ForegroundColor DarkCyan }
function Ok($t)    { Write-Host "  [OK] $t" -ForegroundColor Green }
function Info($t)  { Write-Host "  $t" }
function Alerte($t){ Write-Host "  [!] $t" -ForegroundColor Yellow }
function Oui($q)   { do { $r = (Read-Host "  $q (O/N)").Trim().ToUpper() } while ($r -notin 'O','N'); return $r -eq 'O' }

function Run-Adb([string[]]$a) {
  $out = & $Adb @a 2>&1 | Out-String
  return $out.Trim()
}

function Preparer-Adb {
  if (Test-Path $Adb) { return }
  Titre 'Préparation (une seule fois)'
  Info "Je télécharge les outils Android officiels de Google (environ 7 Mo)..."
  $zip = Join-Path $Dossier 'platform-tools.zip'
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  Invoke-WebRequest -UseBasicParsing -Uri 'https://dl.google.com/android/repository/platform-tools-latest-windows.zip' -OutFile $zip
  Expand-Archive -Force -Path $zip -DestinationPath $Dossier
  Remove-Item $zip -Force
  Ok 'Outils prêts.'
}

function Attendre-Telephone {
  Titre 'Connexion du téléphone'
  while ($true) {
    $l = (Run-Adb @('devices')) -split "`n" | Select-Object -Skip 1 | Where-Object { $_.Trim() }
    if ($l -match "`tdevice") {
      $modele = Run-Adb @('shell','getprop','ro.product.model')
      Ok "Téléphone connecté : $modele"
      return
    }
    if ($l -match 'unauthorized') {
      Alerte 'Sur le téléphone, une fenêtre demande « Autoriser le débogage USB ? » : cochez « Toujours autoriser » puis touchez Autoriser.'
    } else {
      Alerte "Je ne vois pas le téléphone. Vérifiez :"
      Info  "  1. Réglages > À propos du téléphone > touchez 7 fois « Numéro de build » (mode développeur)."
      Info  "  2. Réglages > Système > Options pour les développeurs > activez « Débogage USB »."
      Info  "  3. Branchez le câble USB au PC (un câble qui transfère des données, pas seulement la charge)."
    }
    Read-Host '  Appuyez sur Entrée pour réessayer'
  }
}

function Paquets-Systeme {
  $txt = Run-Adb @('shell','pm','list','packages','-e')
  return @($txt -split "`n" | ForEach-Object { ($_ -replace '^package:','').Trim() } | Where-Object { $_ })
}

function Desactiver($pkg, $nom) {
  $r = Run-Adb @('shell','pm','disable-user','--user','0',$pkg)
  if ($r -match 'disabled') {
    Add-Content -Path $Journal -Value $pkg -Encoding UTF8
    Ok "$nom désactivée."
  } else { Alerte "$nom : Android a refusé ($r)." }
}

function Alleger {
  Titre 'Alléger le téléphone'
  Info 'Je vous propose les applis une par une. Répondez N pour garder celles que vous utilisez.'
  $actives = Paquets-Systeme
  $vus = 0
  foreach ($pkg in $Candidates.Keys) {
    if ($actives -notcontains $pkg) { continue }
    $vus++
    if (Oui "Désactiver « $($Candidates[$pkg]) » ?") { Desactiver $pkg $Candidates[$pkg] }
  }
  # Applis ajoutées par le fabricant (Oukitel), proposées à part avec leur nom technique
  $fab = $actives | Where-Object { $_ -match 'oukitel' -and $_ -notmatch $Interdites }
  if ($fab) {
    Write-Host ''
    Info 'Applis ajoutées par le fabricant (nom technique). Dans le doute, répondez N :'
    foreach ($pkg in $fab) { $vus++; if (Oui "Désactiver « $pkg » ?") { Desactiver $pkg $pkg } }
  }
  if ($vus -eq 0) { Ok 'Rien à alléger : aucune des applis connues n''est active sur ce téléphone.' }
}

function Animations {
  Titre 'Interface plus vive'
  if (-not (Test-Path $Anim)) {
    $avant = @('window_animation_scale','transition_animation_scale','animator_duration_scale') | ForEach-Object {
      $v = Run-Adb @('shell','settings','get','global',$_); if (-not $v -or $v -eq 'null') { $v = '1.0' }; "$_=$v" }
    Set-Content -Path $Anim -Value $avant -Encoding UTF8
  }
  Info '1. Rapide (animations deux fois plus courtes, recommandé)'
  Info '2. Instantané (aucune animation)'
  Info '3. Normal (comme à l''origine)'
  do { $c = (Read-Host '  Votre choix').Trim() } while ($c -notin '1','2','3')
  $v = @{ '1'='0.5'; '2'='0'; '3'='1.0' }[$c]
  foreach ($k in 'window_animation_scale','transition_animation_scale','animator_duration_scale') { Run-Adb @('shell','settings','put','global',$k,$v) | Out-Null }
  Ok 'Réglé. Le changement est immédiat.'
}

function Retablir {
  Titre 'Tout rétablir comme avant'
  $n = 0
  if (Test-Path $Journal) {
    foreach ($pkg in (Get-Content $Journal -Encoding UTF8 | Where-Object { $_.Trim() } | Select-Object -Unique)) {
      $r = Run-Adb @('shell','pm','enable',$pkg)
      if ($r -match 'enabled') { Ok "$pkg réactivée."; $n++ } else { Alerte "$pkg : $r" }
    }
    Remove-Item $Journal -Force
  }
  if (Test-Path $Anim) {
    foreach ($l in Get-Content $Anim -Encoding UTF8) { $k,$v = $l -split '=',2; Run-Adb @('shell','settings','put','global',$k,$v) | Out-Null }
    Remove-Item $Anim -Force
    Ok 'Animations remises comme avant.'; $n++
  }
  if ($n -eq 0) { Ok 'Rien à rétablir : cet outil n''a encore rien changé.' }
}

function Etat {
  Titre 'Ce que cet outil a changé'
  if (Test-Path $Journal) { Get-Content $Journal -Encoding UTF8 | Select-Object -Unique | ForEach-Object { $n = $Candidates[$_]; Info ("- " + ($(if ($n) { $n } else { $_ })) + ' (désactivée)') } }
  else { Info '- Aucune appli désactivée.' }
  $cur = Run-Adb @('shell','settings','get','global','animator_duration_scale')
  Info "- Vitesse des animations : $cur (1.0 = normal)"
}

# ------------------------------------------------------------------
Clear-Host
Write-Host ''
Write-Host '   N O V A   -   Allègement du téléphone' -ForegroundColor Cyan
Write-Host '   Rien n''est supprimé, tout se rétablit depuis le menu 4.' -ForegroundColor DarkGray
try {
  Preparer-Adb
  Attendre-Telephone
  while ($true) {
    Titre 'Menu'
    Info '1. Alléger le téléphone (applis inutiles, une par une)'
    Info '2. Interface plus vive (animations)'
    Info '3. Voir ce qui a été changé'
    Info '4. Tout rétablir comme avant'
    Info '5. Quitter'
    $c = (Read-Host '  Votre choix').Trim()
    switch ($c) {
      '1' { Alleger }
      '2' { Animations }
      '3' { Etat }
      '4' { if (Oui 'Réactiver toutes les applis et remettre les animations d''origine ?') { Retablir } }
      '5' { break }
      default { Alerte 'Tapez un chiffre de 1 à 5.' }
    }
    if ($c -eq '5') { break }
  }
} catch {
  Alerte "Erreur : $($_.Exception.Message)"
  Read-Host '  Appuyez sur Entrée pour fermer'
}
