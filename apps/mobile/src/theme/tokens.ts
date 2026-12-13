/**
 * RuneDex design tokens. Dark-first: charcoal surfaces with warm gold accents (SPEC §11).
 * All colour, spacing and type values in components come from here via useTheme().
 * Contrast pairs used for text meet WCAG 2.2 AA on their intended surfaces.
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

export interface TypeStyle {
  fontSize: number;
  lineHeight: number;
  fontWeight: '400' | '500' | '600' | '700';
  letterSpacing?: number;
}

export interface ThemeTypography {
  display: TypeStyle;
  title: TypeStyle;
  subtitle: TypeStyle;
  body: TypeStyle;
  caption: TypeStyle;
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

// 1.25 modular scale from a 16pt base, ~1.5 line-height for body text.
const typography: ThemeTypography = {
  display: { fontSize: 31, lineHeight: 38, fontWeight: '700', letterSpacing: -0.3 },
  title: { fontSize: 25, lineHeight: 32, fontWeight: '600', letterSpacing: -0.2 },
  subtitle: { fontSize: 20, lineHeight: 28, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  caption: { fontSize: 13, lineHeight: 20, fontWeight: '500', letterSpacing: 0.2 },
};

// 4/8pt spacing system.
const spacing: ThemeSpacing = { xxs: 4, xs: 8, sm: 12, md: 16, lg: 24, xl: 32, xxl: 48 };

const radius: ThemeRadius = { sm: 6, md: 12, lg: 20, pill: 999 };

export const darkTheme: Theme = {
  colours: {
    background: '#121212',
    surface: '#1C1B19',
    surfaceRaised: '#262420',
    border: '#3A372F',
    textPrimary: '#F3EEE4',
    textSecondary: '#B3AB9C',
    accent: '#D9AE4E',
    accentMuted: '#7A6330',
    onAccent: '#1A1608',
    success: '#6FCF8E',
    warning: '#F2B65A',
    danger: '#F07A6E',
  },
  spacing,
  typography,
  radius,
  minTouchTarget: 44,
};
