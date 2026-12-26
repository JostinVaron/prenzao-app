package co.prenzao.app;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;

@CapacitorPlugin(name = "Avisos")
public class AvisosPlugin extends Plugin {
    @Override
    public void load() { AvisosPago.alLlegar = () -> notifyListeners("llego", new JSObject(), true); }

    @Override
    protected void handleOnDestroy() { AvisosPago.alLlegar = null; }

    @PluginMethod
    public void estado(PluginCall call) {
        Context c = getContext();
        JSObject r = new JSObject();
        r.put("permiso", NotificationManagerCompat.getEnabledListenerPackages(c).contains(c.getPackageName()));
        JSArray l = new JSArray();
        for (String p : AvisosPago.bancos(c)) { JSObject o = new JSObject(); o.put("pkg", p); o.put("app", AvisosPago.nombre(c, p)); l.put(o); }
        r.put("bancos", l);
        r.put("aprende", AvisosPago.prefs(c).getLong("aprende", 0) > System.currentTimeMillis());
        r.put("vistos", lista("vistos"));
        call.resolve(r);
    }

    private JSONArray lista(String k) { try { return new JSONArray(AvisosPago.prefs(getContext()).getString(k, "[]")); } catch (Exception e) { return new JSONArray(); } }

    @PluginMethod
    public void permiso(PluginCall call) {
        Context c = getContext();
        Intent i = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
        if (Build.VERSION.SDK_INT >= 30) i = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS).putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, new ComponentName(c, AvisosPago.class).flattenToString());
        try { getActivity().startActivity(i); } catch (Exception e) { getActivity().startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)); }
        call.resolve();
    }

    /** Android 13 en adelante bloquea este permiso en aplicaciones instaladas por fuera de la tienda: se libera en los datos de la app. */
    @PluginMethod
    public void datosApp(PluginCall call) {
        getActivity().startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName())));
        call.resolve();
    }

    @PluginMethod
    public void aprender(PluginCall call) {
        int min = call.getInt("min", 10);
        AvisosPago.prefs(getContext()).edit().putLong("aprende", min > 0 ? System.currentTimeMillis() + min * 60_000L : 0).putString("vistos", "[]").commit();
        call.resolve();
    }

    @PluginMethod
    public void fijar(PluginCall call) {
        Set<String> b = new HashSet<>(AvisosPago.bancos(getContext()));
        String p = call.getString("pkg", "");
        if (Boolean.TRUE.equals(call.getBoolean("on", true))) b.add(p); else b.remove(p);
        AvisosPago.prefs(getContext()).edit().putStringSet("bancos", b).putLong("aprende", 0).putString("vistos", "[]").commit();
        GuardiaService.despertar();
        call.resolve();
    }

    @PluginMethod
    public void tomar(PluginCall call) { JSObject r = new JSObject(); r.put("l", lista("cola")); call.resolve(r); }

    @PluginMethod
    public void soltar(PluginCall call) {
        synchronized (AvisosPago.class) {
            try {
                Set<String> ids = new HashSet<>(call.getArray("ids").<String>toList());
                JSONArray l = lista("cola"), n = new JSONArray();
                for (int i = 0; i < l.length(); i++) if (!ids.contains(l.getJSONObject(i).getString("id"))) n.put(l.get(i));
                AvisosPago.prefs(getContext()).edit().putString("cola", n.toString()).commit();
            } catch (Exception e) { /* se reintenta en la próxima vuelta */ }
        }
        call.resolve();
    }
}
