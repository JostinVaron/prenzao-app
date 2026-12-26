package co.prenzao.app;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Cierra con una llave que vive en el chip del teléfono y no se puede sacar de él.
 * Copiar los archivos de la app a otro equipo no sirve de nada: allá no abren.
 */
final class Boveda {
    private static final String LLAVE = "prenzao", MARCA = "b1:";

    private Boveda() {}

    private static SecretKey llave() throws Exception {
        KeyStore k = KeyStore.getInstance("AndroidKeyStore");
        k.load(null);
        if (k.containsAlias(LLAVE)) return ((KeyStore.SecretKeyEntry) k.getEntry(LLAVE, null)).getSecretKey();
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(LLAVE, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
        return g.generateKey();
    }

    static synchronized String cerrar(String t) throws Exception {
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, llave());
        byte[] iv = c.getIV(), d = c.doFinal(t.getBytes(StandardCharsets.UTF_8)), o = new byte[1 + iv.length + d.length];
        o[0] = (byte) iv.length;
        System.arraycopy(iv, 0, o, 1, iv.length);
        System.arraycopy(d, 0, o, 1 + iv.length, d.length);
        return MARCA + Base64.encodeToString(o, Base64.NO_WRAP);
    }

    /** Lo que no está cerrado se devuelve igual: así abre lo que guardó una versión anterior. */
    static synchronized String abrir(String t) throws Exception {
        if (t == null || !t.startsWith(MARCA)) return t;
        byte[] o = Base64.decode(t.substring(MARCA.length()), Base64.NO_WRAP);
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE, llave(), new GCMParameterSpec(128, o, 1, o[0]));
        return new String(c.doFinal(o, 1 + o[0], o.length - 1 - o[0]), StandardCharsets.UTF_8);
    }
}
