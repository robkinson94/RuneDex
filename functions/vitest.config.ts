import { defineConfig } from 'vitest/config';

// Emulator tests run from the repo root via `npm run test:emulators`.
export default defineConfig({
  test: {
    exclude: ['**/node_modules/**', '**/lib/**', '**/*.emulator.test.ts'],
  },
});
