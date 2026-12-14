/**
 * RuneDex design tokens: "Parchment & gold". Dark warm-brown surfaces, bevelled gold frames and
 * parchment highlights give an old-school fantasy feel; spacing and type stay modern.
 * All original styling (no Jagex artwork). Every text/background pair used meets WCAG 2.2 AA
 * (checked in __tests__/contrast-test.ts).
 */
export interface ThemeColours {
  background: string;
  surface: string;
  surfaceRaised: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  accent: string;
  accentMuted: string;
  onAccent: string;
  /** Gold gradient stops for frames and primary buttons. */
  goldLight: string;
  goldDark: string;
  /** Light parchment card for highlights, with its own text colours. */
  parchment: string;
  parchmentEdge: string;
  /** Inner bevel highlight and shadow lines inside frames. */
  bevelHighlight: string;
  bevelShadow: string;
  onParchment: string;
  onParchmentMuted: string;
  success: string;
  warning: string;
  danger: string;
}

export interface ThemeSpacing {
  xxs: number;
  xs: number;
  sm: number;
  md: number;
  lg: number;
  xl: number;
  xxl: number;
}

/** Custom fonts carry their weight in the family name, so no fontWeight (avoids faux bold). */
export interface TypeStyle {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing?: number;
  fontVariant?: 'tabular-nums'[];
}

export interface ThemeTypography {
  display: TypeStyle;
  title: TypeStyle;
  subtitle: TypeStyle;
  body: TypeStyle;
  bodyStrong: TypeStyle;
  label: TypeStyle;
  caption: TypeStyle;
  micro: TypeStyle;
  /** Levels, XP and other figures: tabular so numbers do not jump as they change. */
  number: TypeStyle;
}

export interface ThemeRadius {
  sm: number;
  md: number;
  lg: number;
  pill: number;
}

export interface Theme {
  colours: ThemeColours;
  spacing: ThemeSpacing;
  typography: ThemeTypography;
  radius: ThemeRadius;
  /** Minimum touch target in points. */
  minTouchTarget: number;
}

/** Font family names registered in app/_layout.tsx (all SIL OFL 1.1). */
export const FONTS = {
  headingBold: 'Cinzel_700Bold',
  heading: 'Cinzel_600SemiBold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemiBold: 'Inter_600SemiBold',
} as const;

// Roughly a 1.25 scale from a 16pt base; ~1.5 line-height for body text.
const typography: ThemeTypography = {
  display: { fontFamily: FONTS.headingBold, fontSize: 30, lineHeight: 38, letterSpacing: 0.5 },
  title: { fontFamily: FONTS.heading, fontSize: 24, lineHeight: 32, letterSpacing: 0.3 },
  subtitle: { fontFamily: FONTS.heading, fontSize: 19, lineHeight: 26, letterSpacing: 0.3 },
  body: { fontFamily: FONTS.body, fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: FONTS.bodySemiBold, fontSize: 16, lineHeight: 24 },
  label: { fontFamily: FONTS.bodySemiBold, fontSize: 16, lineHeight: 20, letterSpacing: 0.2 },
  caption: { fontFamily: FONTS.bodyMedium, fontSize: 13, lineHeight: 20, letterSpacing: 0.1 },
  micro: { fontFamily: FONTS.bodyMedium, fontSize: 11, lineHeight: 13 },
  number: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 16,
    lineHeight: 20,
    fontVariant: ['tabular-nums'],
  },
};

// 4/8pt spacing system.
const spacing: ThemeSpacing = { xxs: 4, xs: 8, sm: 12, md: 16, lg: 24, xl: 32, xxl: 48 };

const radius: ThemeRadius = { sm: 6, md: 10, lg: 16, pill: 999 };

export const darkTheme: Theme = {
  colours: {
    background: '#14100C',
    surface: '#211A13',
    surfaceRaised: '#2E251B',
    border: '#4A3B27',
    textPrimary: '#F3E8D2',
    textSecondary: '#BBAA8B',
    accent: '#E2B654',
    accentMuted: '#8A6A2C',
    onAccent: '#1B1307',
    goldLight: '#F4D98F',
    goldDark: '#A87C2C',
    parchment: '#EADCBE',
    parchmentEdge: '#C9AE7A',
    bevelHighlight: 'rgba(255, 236, 190, 0.10)',
    bevelShadow: 'rgba(0, 0, 0, 0.35)',
    onParchment: '#2A1E10',
    onParchmentMuted: '#5C4A30',
    success: '#7FCB93',
    warning: '#F0B45A',
    danger: '#EC7F72',
  },
  spacing,
  typography,
  radius,
  minTouchTarget: 44,
};
