import type { Persistence, ReactNativeAsyncStorage } from 'firebase/auth';

/**
 * `@firebase/auth` lists its `types` export condition before `react-native`, so TypeScript
 * always resolves the browser typings even though Metro bundles the React Native build.
 * This mirrors the signature in @firebase/auth/dist/rn/index.rn.d.ts (verified with
 * firebase 13.5.0 / @firebase/auth 1.13.12). Remove once the published typings expose it.
 */
declare module 'firebase/auth' {
  export function getReactNativePersistence(storage: ReactNativeAsyncStorage): Persistence;
}
