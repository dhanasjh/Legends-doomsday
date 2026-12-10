import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api";
import { useAuth } from "@/src/auth";
import { Icon, NeonButton, Panel, TopBar } from "@/src/components/ui";
import { BoolSetting, Difficulty, useDifficulty, useSetting } from "@/src/settings";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

type IconName = "volume-high" | "music" | "vibrate" | "hand-back-left" | "eye-off";
const DIFFS: { id: Difficulty; label: string; hint: string }[] = [
  { id: "easy", label: "EASY", hint: "Take 40% less damage" },
  { id: "normal", label: "NORMAL", hint: "The intended challenge" },
  { id: "hard", label: "HARD", hint: "Take 40% more damage" },
];

function ToggleRow({ k, icon, label, hint }: { k: BoolSetting; icon: IconName; label: string; hint?: string }) {
  const s = useStyles();
  const { colors } = useTheme();
  const [value, set] = useSetting(k);
  return (
    <View style={s.row}>
      <Icon name={icon} size={22} color={colors.brandPrimary} />
      <View style={s.flex}>
        <Text style={s.rowText}>{label}</Text>
        {!!hint && <Text style={s.hint}>{hint}</Text>}
      </View>
      <Switch testID={`settings-${k}-switch`} value={value} onValueChange={set} trackColor={{ true: colors.brandPrimary, false: colors.surfaceTertiary }} thumbColor={colors.onSurface} />
    </View>
  );
}

export default function Settings() {
  const s = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [difficulty, setDifficulty] = useDifficulty();
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const deleteAccount = async () => {
    setErr(""); setBusy(true);
    try {
      await api("/auth/delete", { method: "POST", body: { password } });
      await logout();
      router.replace("/login");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not delete the account");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[s.root, { paddingTop: insets.top + spacing.sm, paddingLeft: insets.left + spacing.xl, paddingRight: insets.right + spacing.xl }]}>
      <TopBar title="SETTINGS" />
      <ScrollView contentContainerStyle={[s.body, { paddingBottom: insets.bottom + spacing.lg }]}>
        <Panel style={s.col}>
          <Text style={s.label}>AUDIO & FEEL</Text>
          <ToggleRow k="set_sound" icon="volume-high" label="Sound effects" />
          <ToggleRow k="set_music" icon="music" label="Music" hint="Original synthwave score" />
          <ToggleRow k="set_haptics" icon="vibrate" label="Vibration" />
          <Text style={[s.label, s.gap]}>ACCESSIBILITY</Text>
          <ToggleRow k="set_lefthand" icon="hand-back-left" label="Left-handed controls" hint="Buttons on the left, movement on the right" />
          <ToggleRow k="set_reducefx" icon="eye-off" label="Reduce screen effects" hint="No screen shake, flashes or slow-motion" />
        </Panel>
        <Panel style={s.col}>
          <Text style={s.label}>DIFFICULTY</Text>
          <View style={s.diffRow}>
            {DIFFS.map((d) => (
              <Pressable key={d.id} testID={`settings-difficulty-${d.id}`} onPress={() => setDifficulty(d.id)} style={[s.diff, difficulty === d.id && s.diffOn]}>
                <Text style={[s.diffText, difficulty === d.id && s.diffTextOn]}>{d.label}</Text>
                <Text style={s.hint}>{d.hint}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={s.hint}>Difficulty never changes rewards — play the way you enjoy.</Text>

          <Text style={[s.label, s.gap]}>ACCOUNT</Text>
          <Text testID="settings-account-name" style={s.rowText}>{user?.name}</Text>
          <Text testID="settings-account-email" style={s.hint}>{user?.email}</Text>
          <View style={s.btnRow}>
            <NeonButton testID="settings-logout-button" label="LOG OUT" variant="ghost" icon="logout" onPress={async () => { await logout(); router.replace("/login"); }} />
            <NeonButton testID="settings-privacy-button" label="PRIVACY" variant="ghost" icon="shield-account" onPress={() => router.push("/privacy")} />
          </View>
          {!deleting ? (
            <Pressable testID="settings-delete-open" onPress={() => setDeleting(true)} style={s.danger}>
              <Text style={s.dangerText}>Delete my account…</Text>
            </Pressable>
          ) : (
            <View style={s.deleteBox}>
              <Text style={s.dangerText}>This permanently deletes your hero, coins, suits and history. It cannot be undone.</Text>
              <TextInput testID="settings-delete-password" style={s.input} placeholder="Confirm with your password" placeholderTextColor={colors.muted} secureTextEntry value={password} onChangeText={setPassword} />
              {!!err && <Text style={s.dangerText}>{err}</Text>}
              <View style={s.btnRow}>
                <NeonButton testID="settings-delete-cancel" label="CANCEL" variant="ghost" onPress={() => { setDeleting(false); setPassword(""); setErr(""); }} />
                <NeonButton testID="settings-delete-confirm" label="DELETE FOREVER" variant="magenta" disabled={!password} loading={busy} onPress={deleteAccount} />
              </View>
            </View>
          )}
          <Text style={s.hint}>LEGENDS: DOOMSDAY v1.1.0 · Mission 01 + Survival Arena</Text>
        </Panel>
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  body: { flexDirection: "row", gap: spacing.xl, paddingTop: spacing.sm, flexWrap: "wrap" },
  col: { flex: 1, minWidth: 300, gap: spacing.sm },
  flex: { flex: 1 },
  label: { fontFamily: fonts.text, fontSize: 12, color: c.muted, letterSpacing: 2 },
  gap: { marginTop: spacing.md },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 48 },
  rowText: { fontFamily: fonts.displaySemi, fontSize: 18, color: c.onSurface },
  hint: { fontFamily: fonts.text, fontSize: 11, color: c.onSurfaceTertiary },
  diffRow: { flexDirection: "row", gap: spacing.sm },
  diff: { flex: 1, padding: spacing.sm, minHeight: 56, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary, gap: 2 },
  diffOn: { borderColor: c.brandPrimary, borderWidth: 2, backgroundColor: c.surfaceTertiary },
  diffText: { fontFamily: fonts.display, fontSize: 17, color: c.onSurfaceTertiary, letterSpacing: 1 },
  diffTextOn: { color: c.brandPrimary },
  btnRow: { flexDirection: "row", gap: spacing.md, flexWrap: "wrap", marginTop: spacing.xs },
  danger: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  dangerText: { fontFamily: fonts.text, fontSize: 13, color: c.error },
  deleteBox: { gap: spacing.sm, borderWidth: 1, borderColor: c.error, borderRadius: radius.sm, padding: spacing.md },
  input: { height: 44, borderRadius: radius.sm, backgroundColor: c.surfaceTertiary, color: c.onSurface, paddingHorizontal: spacing.md, fontFamily: fonts.text, borderWidth: 1, borderColor: c.border },
}));
