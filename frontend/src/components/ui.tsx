import MaterialDesignIcons from "@react-native-vector-icons/material-design-icons";
import { useRouter } from "expo-router";
import { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleProp, Text, View, ViewStyle } from "react-native";

import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

export const Icon = MaterialDesignIcons;
type IconName = React.ComponentProps<typeof MaterialDesignIcons>["name"];

type BtnProps = {
  label: string; onPress: () => void; testID: string; icon?: IconName;
  variant?: "primary" | "gold" | "ghost" | "magenta"; loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; big?: boolean;
};

export function NeonButton({ label, onPress, testID, icon, variant = "primary", loading, disabled, style, big }: BtnProps) {
  const s = useStyles();
  const { colors } = useTheme();
  const bg = { primary: colors.brandPrimary, gold: colors.brandSecondary, magenta: colors.brand, ghost: colors.glass }[variant];
  const fg = { primary: colors.onBrandPrimary, gold: colors.onBrandSecondary, magenta: colors.onBrand, ghost: colors.onSurface }[variant];
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [s.btn, big && s.btnBig, { backgroundColor: bg, opacity: disabled ? 0.45 : 1, transform: [{ skewX: "-12deg" }, { scale: pressed ? 0.96 : 1 }] },
        variant === "ghost" && s.btnGhost, style]}
    >
      <View style={s.btnInner}>
        {loading ? <ActivityIndicator color={fg} /> : (
          <>
            {icon && <Icon name={icon} size={big ? 22 : 18} color={fg} />}
            <Text style={[s.btnText, big && s.btnTextBig, { color: fg }]}>{label}</Text>
          </>
        )}
      </View>
    </Pressable>
  );
}

export function Panel({ children, style, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  const s = useStyles();
  return <View testID={testID} style={[s.panel, style]}>{children}</View>;
}

export function CoinBadge({ coins, testID }: { coins: number; testID: string }) {
  const s = useStyles();
  const { colors } = useTheme();
  return (
    <View style={s.coin}>
      <Icon name="circle-multiple" size={18} color={colors.gold} />
      <Text testID={testID} style={s.coinText}>{coins.toLocaleString()}</Text>
    </View>
  );
}

export function TopBar({ title, right }: { title: string; right?: ReactNode }) {
  const s = useStyles();
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <View style={s.top}>
      <Pressable testID="topbar-back-button" hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace("/home"))} style={s.back}>
        <Icon name="arrow-left" size={22} color={colors.onSurface} />
      </Pressable>
      <Text style={s.title}>{title}</Text>
      <View style={s.topRight}>{right}</View>
    </View>
  );
}

export function Bar({ value, color, height = 8 }: { value: number; color: string; height?: number }) {
  const s = useStyles();
  return (
    <View style={[s.barBg, { height, borderRadius: height }]}>
      <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height, borderRadius: height, backgroundColor: color }} />
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  btn: { minHeight: 48, paddingHorizontal: spacing.xl, borderRadius: radius.sm, justifyContent: "center", alignItems: "center" },
  btnBig: { minHeight: 56, paddingHorizontal: spacing.xxl },
  btnGhost: { borderWidth: 1.5, borderColor: c.borderStrong },
  btnInner: { flexDirection: "row", alignItems: "center", gap: spacing.sm, transform: [{ skewX: "12deg" }] },
  btnText: { fontFamily: fonts.display, fontSize: 18, letterSpacing: 1.5 },
  btnTextBig: { fontSize: 22 },
  panel: { backgroundColor: c.glass, borderWidth: 1, borderColor: c.border, borderRadius: radius.md, padding: spacing.lg },
  coin: { flexDirection: "row", alignItems: "center", gap: spacing.xs, backgroundColor: c.glassStrong, borderColor: c.gold, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.md, height: 36 },
  coinText: { fontFamily: fonts.display, fontSize: 18, color: c.gold },
  top: { flexDirection: "row", alignItems: "center", gap: spacing.md, height: 56 },
  back: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: c.glass, borderWidth: 1, borderColor: c.border, alignItems: "center", justifyContent: "center" },
  title: { fontFamily: fonts.display, fontSize: 26, color: c.onSurface, letterSpacing: 2, flex: 1 },
  topRight: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  barBg: { backgroundColor: c.surfaceTertiary, overflow: "hidden", flex: 1 },
}));
