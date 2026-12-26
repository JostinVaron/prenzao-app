package co.prenzao.app;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** La app le entrega la llave del negocio para guardarla cerrada, y se la pide al arrancar. */
@CapacitorPlugin(name = "Boveda")
public class BovedaPlugin extends Plugin {
    @PluginMethod
    public void cerrar(PluginCall call) {
        try { call.resolve(new JSObject().put("v", Boveda.cerrar(call.getString("v", "")))); } catch (Exception e) { call.reject("No se pudo cerrar"); }
    }

    @PluginMethod
    public void abrir(PluginCall call) {
        try { call.resolve(new JSObject().put("v", Boveda.abrir(call.getString("v", "")))); } catch (Exception e) { call.reject("No se pudo abrir"); }
    }
}
