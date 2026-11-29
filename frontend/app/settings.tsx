import { useRouter } from "expo-router";
import { ScrollView, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/src/auth";
import { Icon, NeonButton, Panel, TopBar } from "@/src/components/ui";
import { useSetting } from "@/src/settings";
import { fonts, makeStyles, spacing, useTheme } from "@/src/theme";

export default function Settings() {
  const s = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [sound, setSound] = useSetting("set_sound");
  const [haptics, setHaptics] = useSetting("set_haptics");

  const row = (icon: "volume-high" | "vibrate", label: string, value: boolean, set: (v: boolean) => void, id: string) => (
    <View style={s.row}>
      <Icon name={icon} size={22} color={colors.brandPrimary} />
      <Text style={s.rowText}>{label}</Text>
      <Switch testID={id} value={value} onValueChange={set} trackColor={{ true: colors.brandPrimary, false: colors.surfaceTertiary }} thumbColor={colors.onSurface} />
    </View>
  );

  return (
    <View style={[s.root, { paddingTop: insets.top + spacing.sm, paddingLeft: insets.left + spacing.xl, paddingRight: insets.right + spacing.xl }]}>
      <TopBar title="SETTINGS" />
      <ScrollView contentContainerStyle={[s.body, { paddingBottom: insets.bottom + spacing.lg }]}>
        <Panel style={s.col}>
          <Text style={s.label}>GAMEPLAY</Text>
          {row("volume-high", "Sound effects", sound, setSound, "settings-sound-switch")}
          {row("vibrate", "Vibration", haptics, setHaptics, "settings-haptics-switch")}
        </Panel>
        <Panel style={s.col}>
          <Text style={s.label}>ACCOUNT</Text>
          <Text testID="settings-account-name" style={s.rowText}>{user?.name}</Text>
          <Text testID="settings-account-email" style={s.hint}>{user?.email}</Text>
          <NeonButton testID="settings-logout-button" label="LOG OUT" variant="ghost" icon="logout" onPress={async () => { await logout(); router.replace("/login"); }} style={s.logout} />
          <Text style={s.hint}>LEGENDS: DOOMSDAY v1.0.0 · Mission 01 MVP</Text>
        </Panel>
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  body: { flexDirection: "row", gap: spacing.xl, paddingTop: spacing.sm, flexWrap: "wrap" },
  col: { flex: 1, minWidth: 260, gap: spacing.md },
  label: { fontFamily: fonts.text, fontSize: 12, color: c.muted, letterSpacing: 2 },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 48 },
  rowText: { fontFamily: fonts.displaySemi, fontSize: 18, color: c.onSurface, flex: 1 },
  hint: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary },
  logout: { alignSelf: "flex-start", marginTop: spacing.sm },
}));
