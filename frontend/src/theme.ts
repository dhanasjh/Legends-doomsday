// Design tokens for LEGENDS: DOOMSDAY. Dark theme only (values from /app/design_guidelines.json).
import { useMemo } from "react";
import { Appearance, StyleSheet, useColorScheme } from "react-native";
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

export function makeStyles<T extends NamedStyles<T>>(
  factory: (colors: ThemeColors) => T,
): () => T {
  return function useStyles(): T {
    const { colors } = useTheme();
    return useMemo(() => StyleSheet.create(factory(colors)), [colors]);
  };
}
