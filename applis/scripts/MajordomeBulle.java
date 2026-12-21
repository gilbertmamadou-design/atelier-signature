package __PKG__;

// Bulle flottante de Majordome : une petite sphère animée par-dessus les autres applis (autorisation « Affichage par-dessus
// les autres applis »). Un appui : Majordome s'ouvre en écoute (comme l'assistant du téléphone) et, la réponse donnée,
// rend la main à l'appli d'avant. Glisser : la bulle se range contre le bord le plus proche (position gardée).
// Glisser jusqu'à la croix en bas : la bulle se ferme (réglage coupé). Cachée quand Majordome est à l'écran.
// Service au premier plan (type « specialUse » : Android 14 l'exige pour garder la bulle), notification discrète
// avec « Masquer la bulle ». Redémarre avec le téléphone si elle était affichée (récepteur MajordomeBulle$Demarrage).

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;

public class MajordomeBulle extends Service {
    static final String PREFS = "majordome_bulle", CH = "mj_bulle", ACT_CACHER = "mj.BULLE_CACHER";
    static final int N_BULLE = 7730;
    static volatile String etat = "idle";      // idle | listen | think | speak (donné par la page)
    static volatile boolean vientDeLaBulle = false;
    static volatile MajordomeBulle vivante;

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
    static boolean autorise(Context c) { return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(c); }
    static boolean active(Context c) { return prefs(c).getBoolean("on", false); }

    /** Affiche (true) ou retire (false) la bulle ; renvoie false si l'autorisation « par-dessus » manque. */
    static boolean regler(Context c, boolean on) {
        prefs(c).edit().putBoolean("on", on).apply();
        Intent i = new Intent(c, MajordomeBulle.class);
        if (!on) { c.stopService(i); return true; }
        if (!autorise(c)) return false;
        try { if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i); return true; } catch (Throwable t) { return false; }
    }

    /** Apparence de la bulle : "sphere" (par défaut) ou "nova" (la mascotte de Socle), et couleur de Nova. */
    static String look(Context c) { return prefs(c).getString("look", "sphere"); }
    static int couleurNova(Context c) { try { return Color.parseColor(prefs(c).getString("col", "#ffb84d")); } catch (Throwable t) { return Color.rgb(255, 184, 77); } }
    /** Change l'apparence : la bulle se recrée tout de suite si elle est affichée. */
    static void apparence(Context c, String lk, String col) {
        SharedPreferences.Editor e = prefs(c).edit();
        if (lk != null) e.putString("look", "nova".equals(lk) ? "nova" : "sphere");
        if (col != null && col.matches("#[0-9a-fA-F]{6}")) e.putString("col", col);
        e.apply();
        MajordomeBulle v = vivante; if (v != null) v.h.post(new Runnable() { public void run() { v.recreer(); } });
    }

    private WindowManager wm;
    private View vue;
    private Croix croix;
    private WindowManager.LayoutParams lp, lpc;
    private final Handler h = new Handler(Looper.getMainLooper());
    private int taille, ecranL, ecranH;

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent in, int flags, int id) {
        if (in != null && ACT_CACHER.equals(in.getAction())) { prefs(this).edit().putBoolean("on", false).apply(); stopSelf(); return START_NOT_STICKY; }
        premierPlan();
        if (!autorise(this)) { stopSelf(); return START_NOT_STICKY; }
        if (vue == null) creer();
        return START_STICKY;
    }

    private void premierPlan() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CH) == null) {
            NotificationChannel ch = new NotificationChannel(CH, "Bulle de Majordome", NotificationManager.IMPORTANCE_MIN);
            ch.setDescription("Garde la bulle de Majordome à l'écran"); ch.setShowBadge(false); nm.createNotificationChannel(ch);
        }
        Intent cacher = new Intent(this, MajordomeBulle.class).setAction(ACT_CACHER);
        PendingIntent pc = PendingIntent.getService(this, 6910, cacher, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CH) : new Notification.Builder(this);
        int ic = getResources().getIdentifier("ic_launcher_foreground", "mipmap", getPackageName());
        if (ic == 0) ic = getApplicationInfo().icon;
        b.setSmallIcon(ic).setContentTitle("Bulle de Majordome").setContentText("Touchez la bulle pour parler")
            .setOngoing(true).addAction(new Notification.Action.Builder(null, "Masquer la bulle", pc).build());
        if (Build.VERSION.SDK_INT >= 34) startForeground(N_BULLE, b.build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        else startForeground(N_BULLE, b.build());
    }

    private int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }
    private void mesurer() { DisplayMetrics m = getResources().getDisplayMetrics(); ecranL = m.widthPixels; ecranH = m.heightPixels; }
    private int type() { return Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE; }

    private void creer() {
        vivante = this;
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        boolean nova = "nova".equals(look(this));
        taille = dp(nova ? 76 : 62); mesurer();
        vue = nova ? new Nova(this, couleurNova(this)) : new Sphere(this);
        lp = new WindowManager.LayoutParams(taille, taille, type(),
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS, PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.TOP | Gravity.START;
        SharedPreferences p = prefs(this);
        lp.x = p.getInt("x", ecranL - taille - dp(6)); lp.y = p.getInt("y", ecranH / 3);
        borner();
        try { wm.addView(vue, lp); } catch (Throwable t) { stopSelf(); return; }
        // croix de fermeture, montrée pendant qu'on déplace la bulle
        croix = new Croix(this);
        lpc = new WindowManager.LayoutParams(dp(64), dp(64), type(), WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE, PixelFormat.TRANSLUCENT);
        lpc.gravity = Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL; lpc.y = dp(48);
        croix.setVisibility(View.GONE);
        try { wm.addView(croix, lpc); } catch (Throwable t) { croix = null; }
        vue.setOnTouchListener(new View.OnTouchListener() {
            float x0, y0; int px, py; long t0; boolean bouge;
            @Override public boolean onTouch(View v, MotionEvent e) {
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN: x0 = e.getRawX(); y0 = e.getRawY(); px = lp.x; py = lp.y; t0 = SystemClock.uptimeMillis(); bouge = false; presse(true); return true;
                    case MotionEvent.ACTION_MOVE: {
                        float dx = e.getRawX() - x0, dy = e.getRawY() - y0;
                        if (!bouge && Math.hypot(dx, dy) > dp(8)) { bouge = true; if (croix != null) croix.setVisibility(View.VISIBLE); }
                        if (bouge) { lp.x = px + Math.round(dx); lp.y = py + Math.round(dy); try { wm.updateViewLayout(vue, lp); } catch (Throwable t) { } if (croix != null) { boolean pr = surCroix(); if (pr != croix.proche) { croix.proche = pr; croix.invalidate(); } } }
                        return true;
                    }
                    case MotionEvent.ACTION_UP: case MotionEvent.ACTION_CANCEL: {
                        presse(false);
                        if (croix != null) croix.setVisibility(View.GONE);
                        if (bouge && surCroix()) { prefs(MajordomeBulle.this).edit().putBoolean("on", false).apply(); stopSelf(); return true; }
                        if (bouge) { ranger(); return true; }
                        if (SystemClock.uptimeMillis() - t0 < 600) parler();
                        return true;
                    }
                }
                return false;
            }
        });
        // cachée quand Majordome est à l'écran ; suit l'état de l'écoute (couleur)
        h.post(new Runnable() { public void run() {
            if (vue == null) return;
            boolean front = MajordomeBridge.resumed;
            vue.setVisibility(front ? View.GONE : View.VISIBLE);
            h.postDelayed(this, 400);
        } });
    }

    private void presse(boolean on) { if (vue instanceof Sphere) ((Sphere) vue).presse = on; else if (vue instanceof Nova) ((Nova) vue).presse = on; }
    /** Recrée la bulle (changement d'apparence ou de couleur) à la même place. */
    private void recreer() {
        if (vue == null) return;
        try { wm.removeView(vue); } catch (Throwable t) { }
        try { if (croix != null) wm.removeView(croix); } catch (Throwable t) { }
        vue = null; croix = null; h.removeCallbacksAndMessages(null);
        creer();
    }
    private boolean surCroix() {
        if (croix == null) return false;
        int cx = ecranL / 2, cy = ecranH - dp(48) - dp(32), bx = lp.x + taille / 2, by = lp.y + taille / 2;
        return Math.hypot(cx - bx, cy - by) < dp(70);
    }
    private void borner() { mesurer(); lp.x = Math.max(0, Math.min(ecranL - taille, lp.x)); lp.y = Math.max(dp(24), Math.min(ecranH - taille - dp(24), lp.y)); }
    private void ranger() {
        mesurer();
        lp.x = lp.x + taille / 2 < ecranL / 2 ? dp(6) : ecranL - taille - dp(6);
        borner();
        try { wm.updateViewLayout(vue, lp); } catch (Throwable t) { }
        prefs(this).edit().putInt("x", lp.x).putInt("y", lp.y).apply();
    }
    private void parler() {
        // même chemin que l'assistant du téléphone (ACTION_ASSIST) : Majordome s'ouvre et écoute
        vientDeLaBulle = true;
        Intent i = getPackageManager().getLaunchIntentForPackage(getPackageName());
        if (i == null) return;
        i.setAction(Intent.ACTION_ASSIST);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        try { startActivity(i); } catch (Throwable t) { }
    }

    @Override public void onConfigurationChanged(android.content.res.Configuration c) { super.onConfigurationChanged(c); if (vue != null) { borner(); ranger(); } }

    @Override public void onDestroy() {
        h.removeCallbacksAndMessages(null);
        try { if (vue != null) wm.removeView(vue); } catch (Throwable t) { }
        try { if (croix != null) wm.removeView(croix); } catch (Throwable t) { }
        vue = null; croix = null; if (vivante == this) vivante = null;
        super.onDestroy();
    }

    /** Sphère cyan animée : cœur lumineux, anneau qui tourne, couleur selon l'état. */
    static class Sphere extends View {
        final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG), arc = new Paint(Paint.ANTI_ALIAS_FLAG);
        final RectF r = new RectF();
        boolean presse;
        final long t0 = SystemClock.uptimeMillis();
        Sphere(Context c) { super(c); arc.setStyle(Paint.Style.STROKE); arc.setStrokeCap(Paint.Cap.ROUND); }
        int couleur() {
            String e = etat;
            return "listen".equals(e) ? Color.rgb(96, 255, 160) : "think".equals(e) ? Color.rgb(150, 128, 255) : "speak".equals(e) ? Color.rgb(125, 200, 255) : Color.rgb(70, 217, 194);
        }
        @Override protected void onDraw(Canvas cv) {
            float w = getWidth(), cx = w / 2f, cy = getHeight() / 2f, t = (SystemClock.uptimeMillis() - t0) / 1000f;
            int c = couleur(), rr = Color.red(c), gg = Color.green(c), bb = Color.blue(c);
            float puls = 1f + 0.06f * (float) Math.sin(t * 2.2f) + (presse ? 0.08f : 0f);
            // fond sombre et halo
            p.setShader(null); p.setColor(Color.argb(215, 3, 12, 18)); cv.drawCircle(cx, cy, w * 0.47f, p);
            p.setShader(new RadialGradient(cx, cy, w * 0.46f * puls, new int[]{ Color.argb(255, 233, 255, 251), Color.argb(230, rr, gg, bb), Color.argb(0, rr, gg, bb) }, new float[]{ 0f, 0.38f, 1f }, Shader.TileMode.CLAMP));
            cv.drawCircle(cx, cy, w * 0.46f * puls, p);
            // anneaux qui tournent
            arc.setStrokeWidth(w * 0.035f); arc.setColor(Color.argb(200, rr, gg, bb));
            float m = w * 0.08f; r.set(m, m, w - m, w - m);
            float a = (t * 90f) % 360f; cv.drawArc(r, a, 70, false, arc); cv.drawArc(r, a + 180, 70, false, arc);
            arc.setStrokeWidth(w * 0.02f); arc.setColor(Color.argb(140, rr, gg, bb));
            float m2 = w * 0.16f; r.set(m2, m2, w - m2, w - m2);
            float a2 = (360f - (t * 140f) % 360f); cv.drawArc(r, a2, 50, false, arc); cv.drawArc(r, a2 + 120, 50, false, arc); cv.drawArc(r, a2 + 240, 50, false, arc);
            postInvalidateOnAnimation();
        }
    }
    /** Nova, la mascotte de Socle : petit robot qui flotte, cligne des yeux, fait coucou ; ses yeux prennent la couleur de l'état
        (écoute en vert, réflexion en violet, réponse en bleu), comme la sphère. */
    static class Nova extends View {
        final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG), tr = new Paint(Paint.ANTI_ALIAS_FLAG);
        final RectF r = new RectF();
        final android.graphics.Path chemin = new android.graphics.Path();
        final int col, fonce;
        boolean presse;
        final long t0 = SystemClock.uptimeMillis();
        Nova(Context c, int col) {
            super(c); this.col = col;
            fonce = Color.rgb((int) (Color.red(col) * .55 + 0x1d * .45), (int) (Color.green(col) * .55 + 0x2b * .45), (int) (Color.blue(col) * .55 + 0x4a * .45));
            tr.setStyle(Paint.Style.STROKE); tr.setStrokeCap(Paint.Cap.ROUND); tr.setStrokeJoin(Paint.Join.ROUND);
            setLayerType(View.LAYER_TYPE_SOFTWARE, null);   // pour les lueurs (setShadowLayer)
        }
        int oeil() {
            String e = etat;
            return "listen".equals(e) ? Color.rgb(96, 255, 160) : "think".equals(e) ? Color.rgb(190, 150, 255) : "speak".equals(e) ? Color.rgb(125, 200, 255) : Color.rgb(111, 246, 255);
        }
        Shader corps(float x, float y, float rad) { return new RadialGradient(x, y, rad, new int[]{ Color.WHITE, col, fonce }, new float[]{ 0f, .45f, 1f }, Shader.TileMode.CLAMP); }
        void rempli(int c) { p.setShader(null); p.setStyle(Paint.Style.FILL); p.setColor(c); }
        @Override protected void onDraw(Canvas cv) {
            float w = getWidth(), t = (SystemClock.uptimeMillis() - t0) / 1000f, TAU = (float) (Math.PI * 2);
            String e = etat; boolean actif = !"idle".equals(e);
            float cyc = (t % 4f) / 4f;                                   // boucle de 4 s
            float fl = (float) Math.sin(cyc * TAU) * 3f - (presse ? 3f : 0f);
            float k = w / 100f; int oc = oeil();
            cv.save(); cv.scale(k, k); cv.translate(10, 16 + fl);
            tr.setColor(Color.rgb(13, 31, 60)); tr.setStrokeWidth(2f);
            // jet sous le corps
            float fj = (float) Math.abs(Math.sin(t * 9f));
            rempli(Color.argb((int) (150 + 90 * fj), 111, 246, 255)); p.setShadowLayer(6, 0, 0, Color.rgb(111, 246, 255));
            r.set(34, 84 - 2 * fj, 46, 90 + 2 * fj); cv.drawOval(r, p); p.clearShadowLayer();
            // bras : le droit fait coucou (ou s'agite quand il parle)
            float salut = (float) Math.max(0, Math.sin(cyc * TAU * 2)) * ("speak".equals(e) ? 40f : 22f);
            for (int i = 0; i < 2; i++) {
                cv.save(); cv.translate(i == 0 ? 12 : 68, 57); cv.rotate(i == 0 ? 0 : -salut);
                r.set(-6, -2, 6, 20); p.setStyle(Paint.Style.FILL); p.setShader(corps(-2, 2, 16)); cv.save(); cv.rotate(i == 0 ? 30 : -30, 0, 9); cv.drawOval(r, p); cv.drawOval(r, tr); cv.restore();
                cv.restore();
            }
            // corps
            chemin.reset(); chemin.moveTo(30, 60); chemin.lineTo(50, 60); chemin.quadTo(56, 60, 56, 66); chemin.lineTo(53, 76); chemin.quadTo(51, 80, 47, 80);
            chemin.lineTo(33, 80); chemin.quadTo(29, 80, 27, 76); chemin.lineTo(24, 66); chemin.quadTo(24, 60, 30, 60); chemin.close();
            p.setStyle(Paint.Style.FILL); p.setShader(corps(34, 62, 26)); cv.drawPath(chemin, p); cv.drawPath(chemin, tr);
            rempli(((int) (t * 2)) % 2 == 0 ? Color.rgb(111, 246, 255) : Color.rgb(47, 111, 224)); cv.drawCircle(46, 68, 2.6f, p);
            // antenne et son voyant (il clignote plus vite quand Majordome écoute)
            tr.setColor(Color.rgb(111, 246, 255)); tr.setStrokeWidth(3f); cv.drawLine(58, 10, 64, -6, tr); tr.setColor(Color.rgb(13, 31, 60)); tr.setStrokeWidth(2f);
            float bl = (float) Math.abs(Math.sin(t * (actif ? 9f : 3f)));
            rempli(actif ? oc : Color.rgb(191, 248, 255)); p.setShadowLayer(4 + 6 * bl, 0, 0, actif ? oc : Color.rgb(111, 246, 255)); cv.drawCircle(64, -7, 3.4f, p); p.clearShadowLayer();
            rempli(Color.rgb(47, 111, 224)); cv.drawCircle(58, 10, 3, p);
            // oreilles et tête
            for (int x : new int[]{ 8, 72 }) { rempli(Color.rgb(47, 111, 224)); cv.drawCircle(x, 34, 7, p); cv.drawCircle(x, 34, 7, tr); }
            p.setShader(corps(28, 18, 40)); cv.drawCircle(40, 34, 30, p); cv.drawCircle(40, 34, 30, tr);
            rempli(Color.argb(140, 255, 255, 255)); cv.save(); cv.rotate(-25, 28, 16); r.set(19, 11, 37, 21); cv.drawOval(r, p); cv.restore();
            // visière
            r.set(17, 20, 63, 50); p.setStyle(Paint.Style.FILL); p.setShader(new android.graphics.LinearGradient(0, 20, 0, 50, Color.rgb(27, 63, 115), Color.rgb(11, 28, 56), Shader.TileMode.CLAMP)); cv.drawRoundRect(r, 14, 14, p);
            // yeux : clignement, et « réflexion » qui les fait aller de gauche à droite
            float cl = (cyc > .46f && cyc < .52f) ? .15f : 1f, he = 12 * cl;
            float dx = "think".equals(e) ? (float) Math.sin(t * 5f) * 3f : 0f;
            rempli(oc); p.setShadowLayer(5, 0, 0, oc);
            for (int x : new int[]{ 25, 47 }) { r.set(x + dx, 33 - he / 2, x + 8 + dx, 33 + he / 2); cv.drawRoundRect(r, Math.min(4, he / 2), Math.min(4, he / 2), p); }
            // bouche : sourire, ou qui s'ouvre quand il parle
            tr.setColor(oc); tr.setStrokeWidth(3.5f); tr.setShadowLayer(4, 0, 0, oc);
            if ("speak".equals(e)) { float o = 2 + 4 * (float) Math.abs(Math.sin(t * 14f)); r.set(34, 44 - o / 2, 46, 44 + o / 2); p.setShadowLayer(4, 0, 0, oc); cv.drawRoundRect(r, 3, 3, p); }
            else { chemin.reset(); chemin.moveTo(31, 43); chemin.quadTo(40, 52, 49, 43); cv.drawPath(chemin, tr); }
            p.clearShadowLayer(); tr.clearShadowLayer();
            // micro de casque
            tr.setStrokeWidth(3f); tr.setColor(Color.rgb(111, 246, 255)); chemin.reset(); chemin.moveTo(72, 40); chemin.quadTo(76, 54, 62, 60); cv.drawPath(chemin, tr);
            rempli(Color.rgb(111, 246, 255)); r.set(54, 57, 63, 62); cv.drawRoundRect(r, 2.5f, 2.5f, p);
            cv.restore();
            postInvalidateOnAnimation();
        }
    }
    /** Croix de fermeture en bas de l'écran. */
    static class Croix extends View {
        final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        boolean proche;
        Croix(Context c) { super(c); }
        @Override protected void onDraw(Canvas cv) {
            float w = getWidth(), cx = w / 2f, cy = getHeight() / 2f;
            p.setStyle(Paint.Style.FILL); p.setColor(proche ? Color.argb(235, 255, 107, 125) : Color.argb(190, 20, 30, 38)); cv.drawCircle(cx, cy, w * 0.45f, p);
            p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(w * 0.06f); p.setStrokeCap(Paint.Cap.ROUND); p.setColor(Color.WHITE);
            float d = w * 0.16f; cv.drawLine(cx - d, cy - d, cx + d, cy + d, p); cv.drawLine(cx + d, cy - d, cx - d, cy + d, p);
        }
    }

    /** Au redémarrage du téléphone (ou à la mise à jour de Majordome) : la bulle revient si elle était affichée. */
    public static class Demarrage extends BroadcastReceiver {
        @Override public void onReceive(Context c, Intent in) {
            String a = in.getAction();
            if (!Intent.ACTION_BOOT_COMPLETED.equals(a) && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) return;
            if (active(c) && autorise(c)) regler(c, true);
        }
    }
}
