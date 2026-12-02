package __PKG__;

// Radio : écoute des radios en direct (flux MP3 / AAC / HLS des stations), lecture continue écran éteint.
// Exposé en JavaScript sous window.MAGRadio ; changements d'état envoyés à la page par window.radioEvent(json).
//  - play(url, nom, logo) : démarre le service de lecture (premier plan, notification avec Stop, écran de verrouillage)
//  - stop(), state() : arrêt, état {playing, buffering, nom, url, err}
//  - minuterie(min) : arrêt automatique après N minutes (0 = annuler)
// Le service garde le Wi-Fi et le processeur éveillés pendant la lecture seulement, et rend la main au téléphone
// (appel, autre appli audio) grâce à la gestion du focus audio.

import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONObject;

import java.lang.ref.WeakReference;

public class RadioBridge {
    private final Activity a;
    static WeakReference<WebView> page = new WeakReference<>(null);

    public RadioBridge(Activity a, WebView wv) { this.a = a; page = new WeakReference<>(wv); }

    @JavascriptInterface public String play(String url, String nom, String logo) {
        if (url == null || !url.matches("(?i)https?://[^\\s]{4,500}")) return "url";
        Intent i = new Intent(a, Lecteur.class).setAction("play").putExtra("url", url).putExtra("nom", nom == null ? "Radio" : nom);
        try { if (Build.VERSION.SDK_INT >= 26) a.startForegroundService(i); else a.startService(i); return "ok"; } catch (Throwable t) { return "err"; }
    }
    @JavascriptInterface public void stop() { try { a.startService(new Intent(a, Lecteur.class).setAction("stop")); } catch (Throwable t) { } }
    @JavascriptInterface public String state() { return etat().toString(); }
    @JavascriptInterface public void minuterie(int min) { try { a.startService(new Intent(a, Lecteur.class).setAction("minuterie").putExtra("min", min)); } catch (Throwable t) { } }

    static volatile boolean playing = false, buffering = false;
    static volatile String nomEnCours = "", urlEnCours = "", erreur = "";
    static volatile long finMinuterie = 0;
    static JSONObject etat() {
        JSONObject o = new JSONObject();
        try { o.put("playing", playing).put("buffering", buffering).put("nom", nomEnCours).put("url", urlEnCours).put("err", erreur).put("fin", finMinuterie); } catch (Throwable t) { }
        return o;
    }
    static void signal() {
        final WebView w = page.get(); if (w == null) return;
        final String js = "window.radioEvent&&radioEvent(" + etat().toString() + ")";
        new Handler(Looper.getMainLooper()).post(new Runnable() { public void run() { try { w.evaluateJavascript(js, null); } catch (Throwable t) { } } });
    }

    public static class Lecteur extends Service implements AudioManager.OnAudioFocusChangeListener {
        static final int N = 4711; static final String CH = "radio";
        MediaPlayer mp; MediaSession ms; AudioManager am; AudioFocusRequest afr; WifiManager.WifiLock wl;
        final Handler h = new Handler(Looper.getMainLooper());
        final Runnable finMin = new Runnable() { public void run() { finMinuterie = 0; arreter(); } };

        @Override public IBinder onBind(Intent i) { return null; }
        @Override public void onCreate() {
            super.onCreate();
            am = (AudioManager) getSystemService(AUDIO_SERVICE);
            ms = new MediaSession(this, "Radio");
            ms.setCallback(new MediaSession.Callback() {
                @Override public void onPlay() { if (!urlEnCours.isEmpty()) lancer(urlEnCours, nomEnCours); }
                @Override public void onPause() { arreter(); }
                @Override public void onStop() { arreter(); }
            });
            ms.setActive(true);
            if (Build.VERSION.SDK_INT >= 26) {
                NotificationChannel c = new NotificationChannel(CH, "Radio en cours", NotificationManager.IMPORTANCE_LOW);
                c.setShowBadge(false);
                ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).createNotificationChannel(c);
            }
        }
        @Override public int onStartCommand(Intent in, int flags, int id) {
            String act = in == null ? "" : String.valueOf(in.getAction());
            if ("play".equals(act)) { premierPlan(); lancer(in.getStringExtra("url"), in.getStringExtra("nom")); }
            else if ("stop".equals(act)) arreter();
            else if ("minuterie".equals(act)) {
                h.removeCallbacks(finMin); int m = in.getIntExtra("min", 0);
                finMinuterie = m > 0 ? System.currentTimeMillis() + m * 60000L : 0;
                if (m > 0) h.postDelayed(finMin, m * 60000L);
                signal(); if (!playing && !buffering) stopSelf();
            } else if (!playing && !buffering) stopSelf();
            return START_NOT_STICKY;
        }
        void premierPlan() {
            Notification n = notif();
            try {
                if (Build.VERSION.SDK_INT >= 29) startForeground(N, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK); else startForeground(N, n);
            } catch (Throwable t) { }
        }
        Notification notif() {
            Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
            PendingIntent pi = PendingIntent.getActivity(this, 1, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            PendingIntent stop = PendingIntent.getService(this, 2, new Intent(this, Lecteur.class).setAction("stop"), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CH) : new Notification.Builder(this);
            b.setSmallIcon(getApplicationInfo().icon).setContentTitle(nomEnCours.isEmpty() ? "Radio" : nomEnCours)
                .setContentText(buffering ? "Connexion…" : playing ? "En direct" : erreur.isEmpty() ? "Arrêtée" : "Flux indisponible")
                .setContentIntent(pi).setOngoing(playing || buffering).setVisibility(Notification.VISIBILITY_PUBLIC)
                .addAction(new Notification.Action.Builder(null, "Arrêter", stop).build())
                .setStyle(new Notification.MediaStyle().setMediaSession(ms.getSessionToken()).setShowActionsInCompactView(0));
            return b.build();
        }
        void majNotif() { try { ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).notify(N, notif()); } catch (Throwable t) { } }
        void session(int st) {
            ms.setPlaybackState(new PlaybackState.Builder().setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_STOP | PlaybackState.ACTION_PLAY_PAUSE)
                .setState(st, PlaybackState.PLAYBACK_POSITION_UNKNOWN, 1f).build());
            ms.setMetadata(new android.media.MediaMetadata.Builder().putString(android.media.MediaMetadata.METADATA_KEY_TITLE, nomEnCours).putString(android.media.MediaMetadata.METADATA_KEY_ARTIST, "En direct").build());
        }
        boolean focus() {
            AudioAttributes aa = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build();
            if (Build.VERSION.SDK_INT >= 26) {
                afr = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN).setAudioAttributes(aa).setOnAudioFocusChangeListener(this).build();
                return am.requestAudioFocus(afr) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
            }
            return am.requestAudioFocus(this, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
        }
        @Override public void onAudioFocusChange(int f) {
            if (mp == null) return;
            try {
                if (f == AudioManager.AUDIOFOCUS_LOSS) arreter();
                else if (f == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) { if (mp.isPlaying()) mp.pause(); }
                else if (f == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK) mp.setVolume(0.25f, 0.25f);
                else if (f == AudioManager.AUDIOFOCUS_GAIN) { mp.setVolume(1f, 1f); if (playing && !mp.isPlaying()) mp.start(); }
            } catch (Throwable t) { }
        }
        void liberer() {
            if (mp != null) { try { mp.reset(); mp.release(); } catch (Throwable t) { } mp = null; }
            if (wl != null && wl.isHeld()) try { wl.release(); } catch (Throwable t) { }
        }
        void lancer(String url, String nom) {
            liberer();
            urlEnCours = url == null ? "" : url; nomEnCours = nom == null ? "Radio" : nom; erreur = ""; playing = false; buffering = true;
            session(PlaybackState.STATE_BUFFERING); majNotif(); signal();
            if (!focus()) { buffering = false; erreur = "focus"; signal(); majNotif(); return; }
            try {
                WifiManager wm = (WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE);
                wl = wm.createWifiLock(Build.VERSION.SDK_INT >= 29 ? WifiManager.WIFI_MODE_FULL_HIGH_PERF : WifiManager.WIFI_MODE_FULL, "radio"); wl.acquire();
            } catch (Throwable t) { }
            try {
                mp = new MediaPlayer();
                mp.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build());
                mp.setWakeMode(getApplicationContext(), PowerManager.PARTIAL_WAKE_LOCK);
                mp.setDataSource(urlEnCours);
                mp.setOnPreparedListener(new MediaPlayer.OnPreparedListener() { public void onPrepared(MediaPlayer m) {
                    try { m.start(); } catch (Throwable t) { }
                    buffering = false; playing = true; session(PlaybackState.STATE_PLAYING); majNotif(); signal();
                } });
                mp.setOnErrorListener(new MediaPlayer.OnErrorListener() { public boolean onError(MediaPlayer m, int what, int extra) {
                    erreur = "flux"; playing = false; buffering = false; liberer(); session(PlaybackState.STATE_ERROR); majNotif(); signal(); return true;
                } });
                mp.setOnInfoListener(new MediaPlayer.OnInfoListener() { public boolean onInfo(MediaPlayer m, int what, int extra) {
                    if (what == MediaPlayer.MEDIA_INFO_BUFFERING_START) { buffering = true; signal(); }
                    else if (what == MediaPlayer.MEDIA_INFO_BUFFERING_END) { buffering = false; signal(); }
                    return false;
                } });
                mp.setOnCompletionListener(new MediaPlayer.OnCompletionListener() { public void onCompletion(MediaPlayer m) {
                    // un direct qui « finit » : coupure du flux, on relance une fois
                    if (playing) { playing = false; h.postDelayed(new Runnable() { public void run() { lancer(urlEnCours, nomEnCours); } }, 2000); }
                } });
                mp.prepareAsync();
            } catch (Throwable t) { erreur = "flux"; buffering = false; liberer(); majNotif(); signal(); }
        }
        void arreter() {
            playing = false; buffering = false; liberer();
            h.removeCallbacks(finMin); finMinuterie = 0;
            try { if (Build.VERSION.SDK_INT >= 26 && afr != null) am.abandonAudioFocusRequest(afr); else am.abandonAudioFocus(this); } catch (Throwable t) { }
            session(PlaybackState.STATE_STOPPED); signal();
            try { if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE); else stopForeground(true); } catch (Throwable t) { }
            stopSelf();
        }
        @Override public void onDestroy() { liberer(); try { ms.release(); } catch (Throwable t) { } playing = false; buffering = false; signal(); super.onDestroy(); }
    }
}
