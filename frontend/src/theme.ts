// Design tokens for LEGENDS: DOOMSDAY. Dark theme only (values from /app/design_guidelines.json).
import { useMemo } from "react";
import { Appearance, StyleSheet, useColorScheme, useWindowDimensions } from "react-native";
import type { ImageStyle, TextStyle, ViewStyle } from "react-native";

export type ColorScheme = "light" | "dark";

const dark = {
  surface: "#0D0614",
  onSurface: "#FFFFFF",
  surfaceSecondary: "#1A0D26",
  onSurfaceSecondary: "#E6E1EE",
  surfaceTertiary: "#261338",
  onSurfaceTertiary: "#DBCDEB",
  surfaceInverse: "#EAE4F2",
  onSurfaceInverse: "#0D0614",
  muted: "#8D7B9E",

  brand: "#E6007A",
  onBrand: "#FFFFFF",
  brandPrimary: "#00F0FF",
  onBrandPrimary: "#001A1C",
  brandSecondary: "#FFB700",
  onBrandSecondary: "#332400",
  brandTertiary: "#9D00FF",
  onBrandTertiary: "#FFFFFF",

  success: "#00FF66",
  onSuccess: "#00260F",
  warning: "#FFB700",
  onWarning: "#332400",
  error: "#FF003C",
  onError: "#33000C",
  info: "#00F0FF",
  onInfo: "#001A1C",

  border: "#3A1D54",
  borderStrong: "#00F0FF",
  divider: "#261338",

  // extra tokens
  glass: "rgba(26,13,38,0.78)",
  glassStrong: "rgba(13,6,20,0.88)",
  scrim: "rgba(13,6,20,0.55)",
  scrimClear: "rgba(13,6,20,0)",
  gold: "#FFB700",
  energy: "#00F0FF",
};

export type ThemeColors = typeof dark;

export const defaultScheme = "dark" satisfies ColorScheme;

export const themes: { light?: ThemeColors; dark: ThemeColors } = { dark };

export function setColorScheme(scheme: ColorScheme | null) {
  Appearance.setColorScheme?.(scheme ?? "unspecified");
}

setColorScheme?.(defaultScheme);

export const colors = dark;

export function useTheme(): { scheme: ColorScheme; colors: ThemeColors } {
  useColorScheme();
  return { scheme: "dark", colors: dark };
}

export const fonts = { display: "Rajdhani", displaySemi: "Rajdhani-SemiBold", text: "Chivo" };
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 };
export const radius = { sm: 6, md: 12, lg: 20, pill: 999 };

type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

// ---- Fit-to-screen --------------------------------------------------------------------------
// Layouts are designed for a landscape phone whose short side is DESIGN_SHORT_SIDE dp. On smaller
// screens every size below is scaled down proportionally (never below MIN_SCALE), and the user's
// system font size is honoured only up to MAX_FONT_SCALE so large accessibility fonts cannot
// push buttons off-screen in a fixed landscape game UI.
const DESIGN_SHORT_SIDE = 360;
const MIN_SCALE = 0.8;
const MAX_FONT_SCALE = 1.1;
const SIZE_KEYS = new Set([
  "height", "minHeight", "maxHeight", "width", "minWidth",
  "padding", "paddingVertical", "paddingHorizontal", "paddingTop", "paddingBottom", "paddingLeft", "paddingRight",
  "margin", "marginVertical", "marginHorizontal", "marginTop", "marginBottom", "marginLeft", "marginRight",
  "gap", "rowGap", "columnGap", "top", "bottom", "left", "right", "borderRadius", "letterSpacing",
]);
const FONT_KEYS = new Set(["fontSize", "lineHeight"]);

export type Fit = { scale: number; font: number };

/** Layout scale (0.8–1) for the current window, and the factor that caps system font scaling. */
export function useFit(): Fit {
  const { width, height, fontScale } = useWindowDimensions();
  const short = Math.min(width, height) || DESIGN_SHORT_SIDE;
  const scale = Math.max(MIN_SCALE, Math.min(1, short / DESIGN_SHORT_SIDE));
  const font = fontScale > MAX_FONT_SCALE ? MAX_FONT_SCALE / fontScale : 1;
  return { scale: Math.round(scale * 100) / 100, font: Math.round(font * 100) / 100 };
}

function fitStyles<T>(styles: T, { scale, font }: Fit): T {
  if (scale === 1 && font === 1) return styles;
  const out: any = {};
  for (const [name, style] of Object.entries(styles as any)) {
    const s: any = { ...(style as any) };
    for (const [k, v] of Object.entries(s)) {
      if (typeof v !== "number") continue;
      if (FONT_KEYS.has(k)) s[k] = Math.round(v * scale * font * 2) / 2;
      else if (SIZE_KEYS.has(k)) s[k] = Math.round(v * scale);
    }
    out[name] = s;
  }
  return out;
}

export function makeStyles<T extends NamedStyles<T>>(
  factory: (colors: ThemeColors) => T,
): () => T {
  return function useStyles(): T {
    const { colors } = useTheme();
    const { scale, font } = useFit();
    return useMemo(() => StyleSheet.create(fitStyles(factory(colors), { scale, font })), [colors, scale, font]);
  };
}
