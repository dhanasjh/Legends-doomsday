import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { Text, View } from "react-native";
import Animated, { FadeIn, FadeInDown, ZoomIn } from "react-native-reanimated";

import { useAuth } from "@/src/auth";
import { fonts, makeStyles, spacing, useTheme } from "@/src/theme";

export default function Splash() {
  const s = useStyles();
  const { colors } = useTheme();
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const t = setTimeout(() => router.replace(user ? "/home" : "/login"), 2200);
    return () => clearTimeout(t);
  }, [loading, user, router]);

  return (
    <View style={s.root} testID="splash-screen">
      <Image source={require("../assets/images/bg_boss.jpg")} style={s.bg} contentFit="cover" />
      <LinearGradient colors={[colors.scrim, colors.surface]} style={s.bg} />
      <View style={s.center}>
        <Animated.Text entering={ZoomIn.duration(700)} style={s.title}>LEGENDS: DOOMSDAY</Animated.Text>
        <Animated.Text entering={FadeInDown.delay(400).duration(600)} style={s.sub}>THE LAST ALLIANCE</Animated.Text>
        <Animated.View entering={FadeIn.delay(900).duration(700)}>
          <Text style={s.tag}>Mission 01: The First Invasion · Survival Arena</Text>
        </Animated.View>
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  bg: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.sm },
  title: { fontFamily: fonts.display, fontSize: 54, color: c.gold, letterSpacing: 4, textShadowColor: c.brand, textShadowRadius: 18, textAlign: "center" },
  sub: { fontFamily: fonts.display, fontSize: 24, color: c.brandPrimary, letterSpacing: 8 },
  tag: { fontFamily: fonts.text, fontSize: 14, color: c.onSurfaceTertiary, marginTop: spacing.md },
}));
