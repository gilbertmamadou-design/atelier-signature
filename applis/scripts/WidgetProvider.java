package __PKG__;

// Canal privé entre les applis MAG et Socle (tuiles de l'écran d'accueil).
// Chaque appli publie un petit résumé (JSON) avec MAGPrint.widgetPut(json) ; Socle le lit ici.
// Accès réservé aux applis signées avec la même clé (permission « signature » fr.magformation13.permission.WIDGET).

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.Bundle;
import org.json.JSONObject;

public class WidgetProvider extends ContentProvider {
    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("socle_widget", Context.MODE_PRIVATE); }

    static void put(Context c, String json) {
        try { new JSONObject(json); } catch (Exception e) { return; }
        prefs(c).edit().putString("data", json).putLong("at", System.currentTimeMillis()).apply();
        try { c.getContentResolver().notifyChange(Uri.parse("content://" + c.getPackageName() + ".widget/data"), null); } catch (Exception e) { }
        widgetsChanged(c);
    }
    // Majordome : son widget Android (MajordomeWidget) se met à jour quand le contenu affiché change vraiment
    static void widgetsChanged(Context c) {
        if (!c.getPackageName().endsWith(".majordome")) return;
        try { Class.forName(c.getPackageName() + ".MajordomeWidget").getDeclaredMethod("changed", Context.class).invoke(null, c); } catch (Throwable t) { }
    }

    // Majordome : nombre de lumières Philips Hue allumées (lu par le panneau Jarvis de Socle), tenu par MajordomeBridge
    static void putHue(Context c, String json) {
        prefs(c).edit().putString("hue", json).apply();
        try { c.getContentResolver().notifyChange(Uri.parse("content://" + c.getPackageName() + ".widget/data"), null); } catch (Exception e) { }
        widgetsChanged(c);
    }

    // Majordome : volets roulants TaHoma (tuile Volets de Socle), tenu par MajordomeBridge.somfyDo
    static void putSomfy(Context c, String json) {
        prefs(c).edit().putString("somfy", json).apply();
        try { c.getContentResolver().notifyChange(Uri.parse("content://" + c.getPackageName() + ".widget/data"), null); } catch (Exception e) { }
    }

    // Sauvegarde : chaque appli MAG peut déposer une copie complète de ses données (JSON), lue par l'appli Sauvegarde
    static void putBackup(Context c, String json) {
        prefs(c).edit().putString("backup", json).putLong("backupAt", System.currentTimeMillis()).apply();
    }

    @Override public boolean onCreate() { return true; }

    @Override
    public Cursor query(Uri uri, String[] projection, String selection, String[] selectionArgs, String sortOrder) {
        Context c = getContext();
        MatrixCursor m = new MatrixCursor(new String[]{ "json" });
        if ("backup".equals(uri.getLastPathSegment())) {
            String b = prefs(c).getString("backup", "");
            m.addRow(new Object[]{ b.isEmpty() ? "" : "{\"at\":" + prefs(c).getLong("backupAt", 0) + ",\"data\":" + b + "}" });
            return m;
        }
        try {
            JSONObject o;
            try { o = new JSONObject(prefs(c).getString("data", "{}")); } catch (Exception e) { o = new JSONObject(); }
            o.put("at", prefs(c).getLong("at", 0));
            String hue = prefs(c).getString("hue", "");
            if (!hue.isEmpty()) try { o.put("hue", new JSONObject(hue)); } catch (Exception e) { }
            String somfy = prefs(c).getString("somfy", "");
            if (!somfy.isEmpty()) try { o.put("somfy", new JSONObject(somfy)); } catch (Exception e) { }
            String tuya = prefs(c).getString("tuya", "");   // prises Wi-Fi Smart Life (tuile Prises de Socle), sans les clés
            if (!tuya.isEmpty()) try { o.put("tuya", new JSONObject(tuya)); } catch (Exception e) { }
            // Toile : état du fond d'écran, tenu par la partie native
            SharedPreferences t = c.getSharedPreferences("toile", Context.MODE_PRIVATE);
            if (t.contains("folder") || t.contains("msg")) {
                JSONObject w = new JSONObject();
                w.put("msg", t.getString("msg", "")); w.put("at", t.getLong("at", 0));
                w.put("thumb", t.getString("thumb", "")); w.put("name", t.getString("thumbName", ""));
                w.put("folder", t.getString("folder", null) != null);
                o.put("toile", w);
            }
            m.addRow(new Object[]{ o.toString() });
        } catch (Exception e) { m.addRow(new Object[]{ "{}" }); }
        return m;
    }

    // Actions sans ouvrir l'appli (ex. Toile : fond suivant / précédent)
    @Override
    public Bundle call(String method, String arg, Bundle extras) {
        Bundle b = new Bundle();
        Context c = getContext();
        try {
            if ("wp_next".equals(method)) { WallpaperJob.runSoon(c, WallpaperJob.JOB_NOW); b.putBoolean("ok", true); }
            else if ("wp_prev".equals(method)) { WallpaperJob.runSoon(c, WallpaperJob.JOB_PREV); b.putBoolean("ok", true); }
            // Mélodie : le lecteur tourne-t-il vraiment ? (après un arrêt d'Android, la tuile garderait un état périmé)
            else if ("music_alive".equals(method)) {
                Class<?> k = Class.forName(c.getPackageName() + ".MusicService");
                b.putBoolean("ok", k.getDeclaredField("alive").getBoolean(null));
            }
            // Mélodie : commande au lecteur (Jarvis : « reprends la musique », pause, suivant…) ; ok = false si le lecteur n'est plus lancé
            else if ("music_cmd".equals(method) && c.getPackageName().endsWith(".musique")) {
                Class<?> k = Class.forName(c.getPackageName() + ".MusicService");
                boolean alive = k.getDeclaredField("alive").getBoolean(null);
                String act = arg == null ? "" : arg;
                if (alive && act.matches("resume|pause|toggle|next|prev")) {
                    java.lang.reflect.Method m = k.getDeclaredMethod("cmd", Context.class, String.class, int.class, int.class); m.setAccessible(true);
                    m.invoke(null, c, act, 0, 0);
                    b.putBoolean("ok", true);
                } else b.putBoolean("ok", false);
            }
            // Majordome : lumières Philips Hue (relire l'état, tout éteindre) sans ouvrir l'appli ; la clé du pont reste chez Majordome
            else if ("hue_refresh".equals(method) || "hue_all_off".equals(method) || "hue_room".equals(method) || "hue_bri".equals(method) || "hue_scene".equals(method) || "hue_off".equals(method)
                     || "somfy_refresh".equals(method) || "somfy_cmd".equals(method) || "tuya_refresh".equals(method) || "tuya_set".equals(method)) {
                Class<?> k = Class.forName(c.getPackageName() + ".MajordomeBridge");
                Object r = k.getMethod("widgetCall", Context.class, String.class, String.class).invoke(null, c, method, arg);
                b.putBoolean("ok", Boolean.TRUE.equals(r));
            }
            // Liseuse : lecture à voix haute (Jarvis de Majordome, tuile Socle) sans ouvrir l'appli quand la lecture tourne déjà
            else if ("liseuse_audio".equals(method)) {
                Class<?> k = Class.forName(c.getPackageName() + ".LiseuseBridge");
                Object r = k.getMethod("widgetCall", Context.class, String.class, String.class).invoke(null, c, method, arg);
                b.putBoolean("ok", c.getPackageName().endsWith(".liseuse") && Boolean.TRUE.equals(r));
            }
            else b.putBoolean("ok", false);
        } catch (Throwable t) { b.putBoolean("ok", false); b.putString("err", String.valueOf(t.getMessage())); }
        return b;
    }

    @Override public String getType(Uri uri) { return "application/json"; }
    // Transfert vers un autre appareil (SuiteTransfert) : lecture de la copie de la page, dépôt de données à reprendre
    @Override
    public android.os.ParcelFileDescriptor openFile(Uri uri, String mode) throws java.io.FileNotFoundException {
        Context c = getContext(); String p = uri.getLastPathSegment();
        if ("transfert".equals(p)) {
            java.io.File f = SuiteTransfert.export(c);
            if (!f.exists()) throw new java.io.FileNotFoundException("pas encore de copie : ouvrir l'appli une fois");
            return android.os.ParcelFileDescriptor.open(f, android.os.ParcelFileDescriptor.MODE_READ_ONLY);
        }
        if ("import".equals(p)) {
            return android.os.ParcelFileDescriptor.open(SuiteTransfert.depot(c), android.os.ParcelFileDescriptor.MODE_WRITE_ONLY | android.os.ParcelFileDescriptor.MODE_CREATE | android.os.ParcelFileDescriptor.MODE_TRUNCATE);
        }
        throw new java.io.FileNotFoundException(p);
    }
    @Override public Uri insert(Uri uri, ContentValues values) { return null; }
    @Override public int delete(Uri uri, String selection, String[] selectionArgs) { return 0; }
    @Override public int update(Uri uri, ContentValues values, String selection, String[] selectionArgs) { return 0; }
}
