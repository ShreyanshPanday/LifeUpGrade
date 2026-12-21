import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.lifeupgrade.app',
  appName: 'LifeUpGrade',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_lifeupgrade',
      iconColor: '#4d7c68',
    },
  },
};

export default config;
