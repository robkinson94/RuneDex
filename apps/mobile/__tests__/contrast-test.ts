import { darkTheme } from '@/theme';

/** WCAG 2.x relative luminance and contrast ratio. */
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  ) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const c = darkTheme.colours;

// Every text colour on every surface it is used on: AA needs 4.5:1 for body text.
const PAIRS: ReadonlyArray<readonly [string, string, string]> = [
  ['textPrimary on background', c.textPrimary, c.background],
  ['textPrimary on surface', c.textPrimary, c.surface],
  ['textPrimary on surfaceRaised', c.textPrimary, c.surfaceRaised],
  ['textSecondary on background', c.textSecondary, c.background],
  ['textSecondary on surface', c.textSecondary, c.surface],
  ['textSecondary on surfaceRaised', c.textSecondary, c.surfaceRaised],
  ['accent on background', c.accent, c.background],
  ['accent on surface', c.accent, c.surface],
  ['accent on surfaceRaised', c.accent, c.surfaceRaised],
  ['onAccent on accent', c.onAccent, c.accent],
  ['onAccent on goldDark (gradient end)', c.onAccent, c.goldDark],
  ['onParchment on parchment', c.onParchment, c.parchment],
  ['onParchmentMuted on parchment', c.onParchmentMuted, c.parchment],
  ['success on surface', c.success, c.surface],
  ['warning on surface', c.warning, c.surface],
  ['danger on surface', c.danger, c.surface],
];

describe('theme contrast (WCAG 2.2 AA)', () => {
  it.each(PAIRS)('%s is at least 4.5:1', (_label, foreground, background) => {
    expect(contrast(foreground, background)).toBeGreaterThanOrEqual(4.5);
  });
});
