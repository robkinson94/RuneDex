// Builds a self-contained deploy directory (functions/deploy) for Cloud Build:
//  - index.js: functions bundled with the @runedex/* workspace packages inlined
//  - package.json: runtime dependencies only, pinned to the versions installed locally
//  - .env files: Firebase reads params from the deployed source directory
// Cloud Build installs devDependencies too and cannot resolve npm workspace packages,
// so deploying functions/ itself fails.
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';

const outDir = 'deploy';
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const runtimeDependencies = Object.keys(pkg.dependencies ?? {});

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

await build({
  entryPoints: ['src/index.ts'],
  outfile: `${outDir}/index.js`,
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  sourcemap: true,
  external: runtimeDependencies,
  logLevel: 'info',
});

// Pin to the exact versions in the committed lockfile so deploys match what was tested.
const lock = JSON.parse(readFileSync('../package-lock.json', 'utf8'));
const pinned = Object.fromEntries(
  runtimeDependencies.map((name) => {
    const version = lock.packages[`node_modules/${name}`]?.version;
    if (!version) throw new Error(`${name} is not in package-lock.json`);
    return [name, version];
  }),
);

writeFileSync(
  `${outDir}/package.json`,
  `${JSON.stringify(
    {
      name: pkg.name.replace('@runedex/', 'runedex-'),
      private: true,
      main: 'index.js',
      engines: pkg.engines,
      dependencies: pinned,
    },
    null,
    2,
  )}\n`,
);

for (const file of readdirSync('.')) {
  const isEnv = file.startsWith('.env') && file !== '.env.example';
  // .secret.local supplies secrets to the emulator only; it is never deployed to Cloud Functions.
  if (isEnv || file === '.secret.local') copyFileSync(file, `${outDir}/${file}`);
}
