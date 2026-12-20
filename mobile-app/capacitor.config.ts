import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.trendythreads.store',
  appName: 'Trendy Threads',
  webDir: 'www',
  server: {
    // The API runs on a PC in the home network over plain http, so the app is served as http://localhost
    // (no mixed-content blocking) and cleartext traffic is allowed. Switch both off once the API has HTTPS.
    androidScheme: 'http',
    cleartext: true,
  },
};

export default config;
