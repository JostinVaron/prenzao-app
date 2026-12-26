package co.prenzao.app;

import androidx.annotation.NonNull;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Huella o rostro del propio Android. La app solo recibe «sí» o «no». */
@CapacitorPlugin(name = "Huella")
public class HuellaPlugin extends Plugin {
    private static final int FUERTE = BiometricManager.Authenticators.BIOMETRIC_STRONG;

    @PluginMethod
    public void disponible(PluginCall call) {
        JSObject r = new JSObject();
        r.put("ok", BiometricManager.from(getContext()).canAuthenticate(FUERTE) == BiometricManager.BIOMETRIC_SUCCESS);
        call.resolve(r);
    }

    @PluginMethod
    public void pedir(PluginCall call) {
        final String titulo = call.getString("titulo", "Prenzao");
        getActivity().runOnUiThread(() -> {
            BiometricPrompt p = new BiometricPrompt(getActivity(), ContextCompat.getMainExecutor(getContext()), new BiometricPrompt.AuthenticationCallback() {
                @Override
                public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult r) { call.resolve(); }

                @Override
                public void onAuthenticationError(int codigo, @NonNull CharSequence m) { call.reject(m.toString()); }
            });
            p.authenticate(new BiometricPrompt.PromptInfo.Builder().setTitle(titulo).setNegativeButtonText("Usar el PIN").setAllowedAuthenticators(FUERTE).build());
        });
    }
}
