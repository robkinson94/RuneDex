import { defineConfig } from 'vitest/config';

// Run via `npm run test:emulators`, which starts the Firestore emulator first.
export default defineConfig({
  test: {
    include: ['firebase/tests/**/*.test.ts', 'functions/src/**/*.emulator.test.ts'],
    testTimeout: 15_000,
    fileParallelism: false,
  },
});
