import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {loadEnv} from 'vite';
import {defineConfig} from 'vitest/config';
import iosFeatures from './ios.features.json';

/** The Android build number baked into this bundle — `versionCode` in build.gradle is the single source of truth. */
function appVersionCode(): number {
  try {
    const gradle = fs.readFileSync(path.resolve(__dirname, 'android/app/build.gradle'), 'utf8');
    return Number(/versionCode\s+(\d+)/.exec(gradle)?.[1] ?? 0);
  } catch {
    return 0;
  }
}

export default defineConfig(({mode}) => {
  // `--mode ios` is the App Store bundle. It is still a production build, so it keeps the production API address.
  const ios = mode === 'ios';
  const apiUrl = ios ? loadEnv('production', __dirname, 'VITE_').VITE_API_URL : undefined;

  return {
    define: {
      __APP_VERSION_CODE__: JSON.stringify(appVersionCode()),
      __IOS_BUILD__: JSON.stringify(ios),
      // Build-time switches (`ios.features.json`): a feature left out of an iOS build stays out whatever the server says.
      __WITHDRAWALS__: JSON.stringify(!ios || iosFeatures.withdrawals),
      __TRANSFERS__: JSON.stringify(!ios || iosFeatures.transfers),
      ...(apiUrl ? {'import.meta.env.VITE_API_URL': JSON.stringify(apiUrl)} : {}),
    },
    plugins: [react(), tailwindcss()],
    // Android 9 phones ship an old WebView (Chrome ~70-90): keep CSS output in syntax it understands.
    build: {cssTarget: 'chrome69'},
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
