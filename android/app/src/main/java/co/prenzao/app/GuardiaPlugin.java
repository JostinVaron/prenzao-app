package co.prenzao.app;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.PowerManager;
import android.provider.Settings;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "Guardia")
public class GuardiaPlugin extends Plugin {
    @PluginMethod
    public void poner(PluginCall call) {
        Context c = getContext();
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        JSArray h = call.getArray("horas");
        String clave = call.getString("clave", "");
        try { clave = clave.isEmpty() ? "" : Boveda.cerrar(clave); } catch (Exception e) { /* un teléfono sin almacén de llaves la guarda en su espacio privado */ }
        GuardiaService.prefs(c).edit().putBoolean("on", on).putString("url", call.getString("url", "")).putString("clave", clave).putString("horas", h == null ? "[]" : h.toString()).commit();
        if (on) GuardiaService.encender(c); else c.stopService(new Intent(c, GuardiaService.class));
        call.resolve();
    }

    @PluginMethod
    public void estado(PluginCall call) {
        Context c = getContext();
        JSObject r = new JSObject();
        r.put("on", GuardiaService.prefs(c).getBoolean("on", false));
        r.put("corriendo", GuardiaService.corriendo);
        r.put("ultima", GuardiaService.ultima);
        r.put("avisos", NotificationManagerCompat.from(c).areNotificationsEnabled());
        r.put("bateria", ((PowerManager) c.getSystemService(Context.POWER_SERVICE)).isIgnoringBatteryOptimizations(c.getPackageName()));
        call.resolve(r);
    }

    @SuppressLint("BatteryLife")
    @PluginMethod
    public void bateria(PluginCall call) {
        try { getActivity().startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getContext().getPackageName()))); }
        catch (Exception e) { getActivity().startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)); }
        call.resolve();
    }

    @PluginMethod
    public void ajustesAvisos(PluginCall call) {
        getActivity().startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName())));
        call.resolve();
    }

    @PluginMethod
    public void probar(PluginCall call) {
        GuardiaService.timbrar(getContext(), "Así suena un pedido", "Es una prueba. Suena aunque el celular esté en silencio");
        call.resolve();
    }
}
