package co.prenzao.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Calendar;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;

/** Timbra cuando entra un pedido de prenzao.com, así la app esté cerrada o el celular en silencio. */
public class GuardiaService extends Service {
    static final String PREFS = "guardia";
    private static final String FIJO = "guardia_v1", TIMBRE = "timbre_v1";
    private static final int ID_FIJO = 7001, ID_TIMBRE = 7002;
    static volatile boolean visible = false; // con la app a la vista suena ella, no el servicio
    static volatile boolean corriendo = false;
    static volatile long ultima = 0;
    private Thread hilo;
    private volatile boolean sigue;
    private static volatile Thread vivo;
    /** Pregunta ya, sin esperar el turno: por ejemplo, apenas se escoge el banco. */
    static void despertar() { Thread t = vivo; if (t != null) t.interrupt(); }
    private PowerManager.WakeLock despierto;

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, MODE_PRIVATE); }

    static void encender(Context c) {
        if (!prefs(c).getBoolean("on", false)) return;
        try { ContextCompat.startForegroundService(c, new Intent(c, GuardiaService.class)); } catch (Exception e) { /* el sistema no lo dejó arrancar ahora: arranca al abrir la app */ }
    }

    static void canales(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager m = c.getSystemService(NotificationManager.class);
        NotificationChannel f = new NotificationChannel(FIJO, "Pendiente de los pedidos", NotificationManager.IMPORTANCE_LOW);
        f.setShowBadge(false);
        m.createNotificationChannel(f);
        NotificationChannel t = new NotificationChannel(TIMBRE, "Pedidos de la página", NotificationManager.IMPORTANCE_HIGH);
        t.setSound(Uri.parse("android.resource://" + c.getPackageName() + "/raw/pedido_nuevo"), new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        t.enableVibration(true);
        t.setVibrationPattern(new long[] { 0, 400, 200, 400 });
        t.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        m.createNotificationChannel(t);
    }

    private static PendingIntent abrir(Context c) {
        return PendingIntent.getActivity(c, 1, new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void timbrar(Context c, String titulo, String texto) {
        canales(c);
        NotificationManager m = (NotificationManager) c.getSystemService(NOTIFICATION_SERVICE);
        try {
            m.cancel(ID_TIMBRE);
            m.notify(ID_TIMBRE, new NotificationCompat.Builder(c, TIMBRE).setSmallIcon(R.drawable.ic_stat_prenzao).setColor(0xFFE65404).setContentTitle(titulo).setContentText(texto)
                .setPriority(NotificationCompat.PRIORITY_MAX).setCategory(NotificationCompat.CATEGORY_ALARM).setAutoCancel(true).setContentIntent(abrir(c)).build());
        } catch (SecurityException e) { /* sin permiso de notificaciones */ }
    }

    @Override
    public int onStartCommand(Intent i, int flags, int id) {
        canales(this);
        Notification n = new NotificationCompat.Builder(this, FIJO).setSmallIcon(R.drawable.ic_stat_prenzao).setColor(0xFFE65404).setContentTitle("Pendiente de los pedidos").setContentText("Si entra uno de la página, suena aquí").setOngoing(true).setContentIntent(abrir(this)).build();
        try {
            ServiceCompat.startForeground(this, ID_FIJO, n, Build.VERSION.SDK_INT >= 34 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE : 0);
        } catch (Exception e) { stopSelf(); return START_NOT_STICKY; }
        if (!prefs(this).getBoolean("on", false)) { stopSelf(); return START_NOT_STICKY; }
        if (hilo == null || !hilo.isAlive()) { sigue = true; hilo = new Thread(this::ronda, "guardia"); vivo = hilo; hilo.start(); }
        else despertar();
        corriendo = true;
        return START_STICKY;
    }

    private void ronda() {
        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        despierto = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "prenzao:guardia");
        despierto.setReferenceCounted(false);
        int fallas = 0;
        boolean habia = false;
        while (sigue) {
            boolean turno = enHoras();
            try {
                if (turno) despierto.acquire(120_000);
                AvisosPago.enviar(this); // pagos que no alcanzaron a salir por falta de señal
                if (!visible || AvisosPago.lee(this)) {
                    JSONObject r = preguntar();
                    fallas = 0;
                    ultima = System.currentTimeMillis();
                    vigilar(r.optString("alerta", ""));
                    JSONArray l = r.optJSONArray("l");
                    int k = l == null ? 0 : l.length();
                    if (k > 0 && !visible) {
                        JSONObject p = l.getJSONObject(0);
                        timbrar(this, k == 1 ? "Pedido de la página" : k + " pedidos de la página", p.optString("t", "Ábrelo para aceptarlo"));
                        habia = true;
                    } else if (habia) { ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).cancel(ID_TIMBRE); habia = false; }
                } else if (habia) { ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).cancel(ID_TIMBRE); habia = false; }
            } catch (Exception e) {
                if (!prefs(this).getBoolean("on", false)) { stopSelf(); return; }
                if (fallas++ == 0) caida = System.currentTimeMillis();
                if (turno && System.currentTimeMillis() - caida > 5 * 60_000L && hayInternet()) vigilar("La página no contesta. Atiendan por teléfono y en la caja");
            }
            try { Thread.sleep(fallas > 0 ? Math.min(120_000L, 15_000L * fallas) : turno ? 15_000L : 60_000L); } catch (InterruptedException e) { if (!sigue) return; }
        }
    }

    private long avisado = 0, caida = 0;
    private boolean malo = false;

    /** Si la página se cae o empieza a fallar, el celular lo dice: una vez por hora, y avisa cuando vuelve. */
    private void vigilar(String que) {
        long ya = System.currentTimeMillis();
        if (que == null || que.isEmpty() || que.equals("null")) { if (malo) timbrar(this, "La página ya volvió", "Todo está funcionando otra vez"); malo = false; return; }
        if (malo && ya - avisado < 3600_000L) return;
        malo = true;
        avisado = ya;
        timbrar(this, "Ojo con la página", que);
    }

    private boolean hayInternet() {
        try {
            android.net.ConnectivityManager m = (android.net.ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
            android.net.NetworkCapabilities n = m.getNetworkCapabilities(m.getActiveNetwork());
            return n != null && n.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_VALIDATED);
        } catch (Exception e) { return false; }
    }

    /** Dentro del horario de alguna sede el equipo no se deja dormir. */
    private boolean enHoras() {
        try {
            JSONArray h = new JSONArray(prefs(this).getString("horas", "[]"));
            Calendar c = Calendar.getInstance(TimeZone.getTimeZone("America/Bogota"));
            int m = c.get(Calendar.HOUR_OF_DAY) * 60 + c.get(Calendar.MINUTE);
            for (int i = 0; i < h.length(); i++) {
                int a = h.getJSONArray(i).getInt(0), z = h.getJSONArray(i).getInt(1);
                if (a <= z ? m >= a && m < z : m >= a || m < z) return true;
            }
        } catch (Exception e) { return true; }
        return false;
    }

    private JSONObject preguntar() throws Exception { return pedir(this, "timbre", null); }

    /** Habla con el servidor de Prenzao. Siempre por conexión cifrada y con la clave del negocio. */
    static JSONObject pedir(Context x, String que, JSONObject cuerpo) throws Exception {
        String u = prefs(x).getString("url", "");
        if (u.isEmpty()) throw new Exception("sin conectar");
        u = u.replaceFirst("\\?timbre", "?" + que) + "&lector=" + (AvisosPago.lee(x) ? "1" : "0");
        HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection();
        c.setConnectTimeout(9000);
        c.setReadTimeout(9000);
        c.setRequestProperty("Authorization", "Bearer " + Boveda.abrir(prefs(x).getString("clave", "")));
        try {
            if (cuerpo != null) { byte[] b = cuerpo.toString().getBytes("UTF-8"); c.setRequestMethod("POST"); c.setDoOutput(true); c.setRequestProperty("Content-Type", "application/json"); c.setFixedLengthStreamingMode(b.length); c.getOutputStream().write(b); }
            if (c.getResponseCode() == 403) { prefs(x).edit().clear().commit(); AvisosPago.prefs(x).edit().clear().commit(); throw new Exception("fuera"); } // sacaron este celular del negocio
            if (c.getResponseCode() != 200) throw new Exception("http " + c.getResponseCode());
            InputStream in = c.getInputStream();
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] b = new byte[4096];
            for (int n; (n = in.read(b)) > 0 && o.size() < 200_000; ) o.write(b, 0, n);
            return new JSONObject(o.toString("UTF-8"));
        } finally { c.disconnect(); }
    }

    @Override
    public void onDestroy() {
        sigue = false;
        corriendo = false;
        if (hilo != null) hilo.interrupt();
        if (despierto != null && despierto.isHeld()) despierto.release();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent i) { return null; }
}
