import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/src/auth";
import { NeonButton } from "@/src/components/ui";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

export default function Login() {
  const s = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { login, register } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [slow, setSlow] = useState(false);

  const submit = async () => {
    setError("");
    if (!email.trim() || !password || (mode === "register" && name.trim().length < 2)) { setError("Please fill in all fields."); return; }
    setBusy(true);
    const slowTimer = setTimeout(() => setSlow(true), 4000);
    try {
      if (mode === "login") await login(email.trim(), password);
      else await register(name.trim(), email.trim(), password);
      router.replace("/home");
    } catch (e: any) {
      setError(e.message ?? "Something went wrong");
    } finally {
      clearTimeout(slowTimer);
      setSlow(false);
      setBusy(false);
    }
  };

  return (
    <View style={s.root}>
      <Image source={require("../assets/images/menu_hero.jpg")} style={s.bg} contentFit="cover" contentPosition="right" />
      <LinearGradient colors={[colors.surface, colors.scrim, colors.scrimClear]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.bg} />
      <KeyboardAwareScrollView
        bottomOffset={16}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[s.scroll, { paddingLeft: insets.left + spacing.xl, paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom + spacing.sm }]}
      >
        <View style={s.form} testID="auth-form">
          <Text style={s.brand}>LEGENDS: DOOMSDAY</Text>
          <Text style={s.heading} numberOfLines={1} adjustsFontSizeToFit>{mode === "login" ? "WELCOME BACK, HERO" : "JOIN THE LAST ALLIANCE"}</Text>
          {mode === "register" && (
            <TextInput testID="auth-name-input" style={s.input} placeholder="Hero name" placeholderTextColor={colors.muted} value={name} onChangeText={setName} maxLength={24} />
          )}
          <TextInput testID="auth-email-input" style={s.input} placeholder="Email" placeholderTextColor={colors.muted} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
          <TextInput testID="auth-password-input" style={s.input} placeholder="Password (min 6 characters)" placeholderTextColor={colors.muted} value={password} onChangeText={setPassword} secureTextEntry onSubmitEditing={submit} />
          {!!error && <Text testID="auth-error-text" style={s.error}>{error}</Text>}
          {busy && slow && <Text testID="auth-waking-text" style={s.waking}>Waking up the server, this can take up to a minute…</Text>}
          <NeonButton testID="auth-submit-button" label={mode === "login" ? "LOG IN" : "CREATE ACCOUNT"} onPress={submit} loading={busy} icon="shield-star" />
          <Pressable testID="auth-toggle-mode-button" onPress={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }} style={s.toggle}>
            <Text style={s.toggleText}>{mode === "login" ? "New here? Create an account" : "Already a hero? Log in"}</Text>
          </Pressable>
        </View>
      </KeyboardAwareScrollView>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  bg: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  scroll: { flexGrow: 1, justifyContent: "center" },
  form: { width: 420, maxWidth: "56%", backgroundColor: c.glass, borderWidth: 1, borderColor: c.border, borderRadius: radius.md, paddingHorizontal: spacing.xl, paddingVertical: spacing.lg, gap: spacing.sm },
  brand: { fontFamily: fonts.display, fontSize: 14, color: c.gold, letterSpacing: 3 },
  heading: { fontFamily: fonts.display, fontSize: 24, color: c.onSurface, letterSpacing: 1, marginBottom: spacing.xs },
  input: { height: 44, borderRadius: radius.sm, backgroundColor: c.surfaceTertiary, color: c.onSurface, paddingHorizontal: spacing.lg, fontFamily: fonts.text, fontSize: 15, borderWidth: 1, borderColor: c.border },
  error: { color: c.error, fontFamily: fonts.text, fontSize: 13 },
  waking: { color: c.onSurfaceSecondary, fontFamily: fonts.text, fontSize: 13 },
  toggle: { alignSelf: "center", paddingVertical: spacing.xs, minHeight: 36, justifyContent: "center" },
  toggleText: { color: c.brandPrimary, fontFamily: fonts.text, fontSize: 14 },
}));
