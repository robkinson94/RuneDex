// Bundles functions with the workspace packages inlined. Cloud Build cannot install npm
// workspace packages, so @runedex/* stay devDependencies and are bundled here instead.
import { build } from 'esbuild';

await build({
  entryPoints: ['src/index.ts'],
  outfile: 'lib/index.js',
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  sourcemap: true,
  external: ['firebase-admin', 'firebase-functions'],
  logLevel: 'info',
});
