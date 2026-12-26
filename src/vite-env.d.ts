/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the Deilar API, e.g. https://example.com/api/v1 */
  readonly VITE_API_URL?: string;
}

/** Android `versionCode` of this build, injected by vite.config.ts (0 when unknown, e.g. plain web). */
declare const __APP_VERSION_CODE__: number;
/** True only in the App Store bundle (`vite build --mode ios`). */
declare const __IOS_BUILD__: boolean;
/** False = left out of this build (`ios.features.json`). */
declare const __WITHDRAWALS__: boolean;
declare const __TRANSFERS__: boolean;
