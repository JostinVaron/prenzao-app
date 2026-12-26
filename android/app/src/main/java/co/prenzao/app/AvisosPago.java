package co.prenzao.app;

import android.app.Notification;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.util.HashSet;
import java.util.Set;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Lee solo los avisos de las aplicaciones de banco que el dueño escogió, para saber que entró un pago.
 * De las demás aplicaciones no guarda ni mira nada, salvo en los minutos en que se le está enseñando cuál es el banco.
 */
public class AvisosPago extends NotificationListenerService {
    static final Pattern PLATA = Pattern.compile("\\$\\s?\\d|\\d[\\d.,]*\\s?(pesos|COP)", Pattern.CASE_INSENSITIVE);
    static volatile Runnable alLlegar;

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("avisos", MODE_PRIVATE); }
    static Set<String> bancos(Context c) { return new HashSet<>(prefs(c).getStringSet("bancos", new HashSet<>())); }

    /** Un mensaje lo escribe cualquiera: "Recibiste $16.999" por SMS, WhatsApp o correo no es prueba de pago. Solo vale lo que dice la app del banco. */
    static boolean esMensaje(Context c, String pkg, Notification n) {
        return Notification.CATEGORY_MESSAGE.equals(n.category) || Notification.CATEGORY_EMAIL.equals(n.category)
            || pkg.equals(android.provider.Telephony.Sms.getDefaultSmsPackage(c)) || CHATS.matcher(pkg).find();
    }
    private static final Pattern CHATS = Pattern.compile("whatsapp|telegram|messaging|\\.mms|securesms|facebook\\.orca|instagram|android\\.gm$|outlook|\\.mail|\\.email");

    static String nombre(Context c, String pkg) {
        try { PackageManager p = c.getPackageManager(); return p.getApplicationLabel(p.getApplicationInfo(pkg, 0)).toString(); } catch (Exception e) { return pkg; }
    }

    static synchronized void sumar(Context c, String lista, JSONObject x) {
        try {
            JSONArray l = new JSONArray(prefs(c).getString(lista, "[]")), n = new JSONArray();
            String t = x.getString("texto"), p = x.getString("pkg");
            long at = x.getLong("at");
            // los bancos a veces publican el mismo aviso dos veces seguidas
            for (int i = 0; i < l.length(); i++) { JSONObject y = l.getJSONObject(i); if (y.getString("pkg").equals(p) && y.getString("texto").equals(t) && Math.abs(at - y.getLong("at")) < 20_000) return; }
            for (int i = Math.max(0, l.length() - 60); i < l.length(); i++) n.put(l.get(i));
            n.put(x);
            prefs(c).edit().putString(lista, n.toString()).commit();
        } catch (Exception e) { /* aviso raro: se ignora */ }
    }

    static boolean lee(Context c) { return androidx.core.app.NotificationManagerCompat.getEnabledListenerPackages(c).contains(c.getPackageName()) && !bancos(c).isEmpty(); }

    /** Le cuenta el pago al servidor al instante, con la pantalla apagada y la app cerrada. Si no hay señal, el servicio lo reintenta. */
    static void contar(Context c) { new Thread(() -> enviar(c), "pago").start(); }

    private static final Object UNO = new Object();
    static void enviar(Context c) {
        synchronized (UNO) {
            JSONArray l;
            try { l = new JSONArray(prefs(c).getString("cola", "[]")); } catch (Exception e) { return; }
            for (int i = 0; i < l.length(); i++) {
                try {
                    JSONObject x = l.getJSONObject(i);
                    if (x.has("srv") || System.currentTimeMillis() - x.getLong("at") > 7_200_000L) continue;
                    JSONObject r = GuardiaService.pedir(c, "aviso", x);
                    marcar(c, x.getString("id"), r.optBoolean("usado"));
                } catch (Exception e) { return; /* sin señal: se reintenta */ }
            }
        }
        Runnable r = alLlegar;
        if (r != null) r.run();
    }

    /** Usado: ya pagó un pedido de la página, sale de la lista. Si no, queda para que la app busque entre los pedidos de la caja. */
    private static synchronized void marcar(Context c, String id, boolean usado) {
        try {
            JSONArray l = new JSONArray(prefs(c).getString("cola", "[]")), n = new JSONArray();
            for (int i = 0; i < l.length(); i++) { JSONObject y = l.getJSONObject(i); if (y.getString("id").equals(id)) { if (usado) continue; y.put("srv", "no"); } n.put(y); }
            prefs(c).edit().putString("cola", n.toString()).commit();
        } catch (Exception e) { /* se reintenta */ }
    }

    @Override
    public void onNotificationPosted(StatusBarNotification s) {
        try {
            String pkg = s.getPackageName();
            if (pkg.equals(getPackageName())) return;
            boolean banco = bancos(this).contains(pkg), aprende = prefs(this).getLong("aprende", 0) > System.currentTimeMillis();
            if (!banco && !aprende) return;
            if ((s.getNotification().flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;
            if (esMensaje(this, pkg, s.getNotification())) return;
            Bundle e = s.getNotification().extras;
            CharSequence ti = e.getCharSequence(Notification.EXTRA_TITLE), tx = e.getCharSequence(Notification.EXTRA_BIG_TEXT);
            if (tx == null) tx = e.getCharSequence(Notification.EXTRA_TEXT);
            String t = ((ti == null ? "" : ti) + ". " + (tx == null ? "" : tx)).trim();
            if (t.length() > 600) t = t.substring(0, 600);
            if (!PLATA.matcher(t).find()) return;
            JSONObject x = new JSONObject();
            x.put("id", s.getPostTime() + "-" + Integer.toHexString((pkg + t).hashCode()));
            x.put("pkg", pkg);
            x.put("app", nombre(this, pkg));
            x.put("texto", t);
            x.put("at", s.getPostTime());
            sumar(this, banco ? "cola" : "vistos", x);
            if (banco) contar(getApplicationContext());
            Runnable r = alLlegar;
            if (r != null) r.run();
        } catch (Exception e) { /* nunca tumba el servicio */ }
    }
}
