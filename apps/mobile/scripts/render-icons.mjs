// Renders the RuneDex app icon set from original SVG artwork (no third-party or game art).
// Usage (from apps/mobile): node scripts/render-icons.mjs
// Requires Google Chrome (headless rendering) and macOS `sips` (resizing).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const ASSETS = resolve('assets');
const SOURCE = join(ASSETS, 'source');

const palette = {
  bgInner: '#3A2E20',
  bgOuter: '#14100C',
  goldLight: '#F4D98F',
  gold: '#E2B654',
  goldDark: '#A87C2C',
  bronze: '#8A6A2C',
  parchment: '#F3E8D2',
  parchmentShade: '#D9C49A',
  ink: '#B39B6E',
};

/** The emblem: bevelled gold diamond, open book, gold spark. Drawn on a 1024 grid. */
function emblem({ mono = false } = {}) {
  const fill = (colour) => (mono ? '#FFFFFF' : colour);
  const diamond = (r) => `M512 ${512 - r} L${512 + r} 512 L512 ${512 + r} L${512 - r} 512 Z`;
  const pageLeft = 'M512 448 C468 422 402 416 345 433 L345 612 C402 596 468 600 512 632 Z';
  const pageRight = 'M512 448 C556 422 622 416 679 433 L679 612 C622 596 556 600 512 632 Z';
  const coverLeft = 'M512 470 C462 440 390 434 330 452 L330 632 C390 616 462 620 512 656 Z';
  const coverRight = 'M512 470 C562 440 634 434 694 452 L694 632 C634 616 562 620 512 656 Z';
  const lines = [0, 38, 76]
    .flatMap((dy) => [
      `M378 ${470 + dy} C420 ${460 + dy} 462 ${463 + dy} 494 ${478 + dy}`,
      `M646 ${470 + dy} C604 ${460 + dy} 562 ${463 + dy} 530 ${478 + dy}`,
    ])
    .map(
      (d) =>
        `<path d="${d}" fill="none" stroke="${mono ? '#000000' : palette.ink}" stroke-width="7" stroke-linecap="round" ${mono ? 'opacity="0"' : ''}/>`,
    )
    .join('');
  const spark = 'M512 292 L526 331 L565 345 L526 359 L512 398 L498 359 L459 345 L498 331 Z';

  return `
    <path d="${diamond(378)}" fill="none" stroke="${fill(palette.bronze)}" stroke-width="6" ${mono ? '' : 'opacity="0.8"'}/>
    <path d="${diamond(330)}" fill="none" stroke="${mono ? '#FFFFFF' : 'url(#gold)'}" stroke-width="44" stroke-linejoin="miter"/>
    ${mono ? '' : `<path d="${diamond(352)}" fill="none" stroke="${palette.goldLight}" stroke-width="3" opacity="0.6"/>`}
    <path d="${diamond(290)}" fill="none" stroke="${fill(palette.bronze)}" stroke-width="6"/>
    <path d="${coverLeft}" fill="${fill(palette.bronze)}"/>
    <path d="${coverRight}" fill="${fill(palette.bronze)}"/>
    <path d="${pageLeft}" fill="${mono ? '#FFFFFF' : 'url(#page)'}"/>
    <path d="${pageRight}" fill="${mono ? '#FFFFFF' : 'url(#page)'}"/>
    ${lines}
    <path d="M512 448 L512 632" stroke="${mono ? '#000000' : palette.bronze}" stroke-width="6" ${mono ? 'opacity="0"' : ''}/>
    <path d="${spark}" fill="${mono ? '#FFFFFF' : 'url(#gold)'}"/>`;
}

const defs = `
  <defs>
    <radialGradient id="bg" cx="50%" cy="42%" r="70%">
      <stop offset="0" stop-color="${palette.bgInner}"/>
      <stop offset="1" stop-color="${palette.bgOuter}"/>
    </radialGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${palette.goldLight}"/>
      <stop offset="0.5" stop-color="${palette.gold}"/>
      <stop offset="1" stop-color="${palette.goldDark}"/>
    </linearGradient>
    <linearGradient id="page" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${palette.parchment}"/>
      <stop offset="1" stop-color="${palette.parchmentShade}"/>
    </linearGradient>
  </defs>`;

const svg = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">${defs}${body}</svg>`;
/** Scale the emblem about the centre (adaptive icons must sit inside the circular safe zone). */
const scaled = (body, scale) =>
  `<g transform="translate(512 512) scale(${scale}) translate(-512 -512)">${body}</g>`;

const variants = {
  // iOS / store icon: full bleed, opaque.
  icon: svg(`<rect width="1024" height="1024" fill="url(#bg)"/>${emblem()}`),
  // Android adaptive layers.
  'android-icon-background': svg('<rect width="1024" height="1024" fill="url(#bg)"/>'),
  'android-icon-foreground': svg(scaled(emblem(), 0.82)),
  'android-icon-monochrome': svg(scaled(emblem({ mono: true }), 0.82)),
  // Splash mark on transparent background (splash background colour is set in app.json).
  'splash-icon': svg(emblem()),
};

const sizes = {
  icon: 1024,
  'android-icon-background': 512,
  'android-icon-foreground': 512,
  'android-icon-monochrome': 432,
  'splash-icon': 1024,
};

const work = mkdtempSync(join(tmpdir(), 'runedex-icons-'));
try {
  for (const [name, markup] of Object.entries(variants)) {
    writeFileSync(join(SOURCE, `${name}.svg`), `${markup}\n`);
    const html = join(work, `${name}.html`);
    writeFileSync(
      html,
      `<!doctype html><html><body style="margin:0;background:transparent">${markup}</body></html>`,
    );
    const png = join(ASSETS, `${name}.png`);
    execFileSync(
      CHROME,
      [
        '--headless=new',
        '--disable-gpu',
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        '--default-background-color=00000000',
        '--window-size=1024,1024',
        `--screenshot=${png}`,
        `file://${html}`,
      ],
      { stdio: 'ignore' },
    );
    if (sizes[name] !== 1024) {
      execFileSync('sips', ['-z', String(sizes[name]), String(sizes[name]), png], {
        stdio: 'ignore',
      });
    }
  }

  // The store icon must not contain an alpha channel: flatten via JPEG and back.
  const icon = join(ASSETS, 'icon.png');
  const flat = join(work, 'icon.jpg');
  execFileSync(
    'sips',
    ['-s', 'format', 'jpeg', '-s', 'formatOptions', '100', icon, '--out', flat],
    { stdio: 'ignore' },
  );
  execFileSync('sips', ['-s', 'format', 'png', flat, '--out', icon], { stdio: 'ignore' });

  // Favicon from the store icon.
  execFileSync('sips', ['-z', '48', '48', icon, '--out', join(ASSETS, 'favicon.png')], {
    stdio: 'ignore',
  });
  console.log('Rendered:', [...Object.keys(variants), 'favicon'].join(', '));
} finally {
  rmSync(work, { recursive: true, force: true });
}
