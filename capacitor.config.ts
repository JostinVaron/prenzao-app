import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'co.prenzao.app',
  appName: 'Prenzao',
  webDir: 'dist',
  android: {
    backgroundColor: '#E65404',
    webContentsDebuggingEnabled: process.env.VITE_PRUEBA === '1', // solo el emulador de pruebas puede mirar por dentro
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 300,
      backgroundColor: '#E65404',
      showSpinner: false,
    },
    SystemBars: { insetsHandling: 'css' }, // la app pinta debajo de las barras y deja el espacio con sus propias medidas
    LocalNotifications: {
      smallIcon: 'ic_stat_prenzao',
      iconColor: '#E65404',
    },
  },
};

export default config;
