import { Image } from "expo-image";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { ActivityIndicator, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api";
import { useAuth } from "@/src/auth";
import { CoinBadge, Icon, NeonButton, TopBar } from "@/src/components/ui";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

type Mission = {
  title: string; completed: boolean; best_wave: number;
  stages: { stage: number; name: string; unlocked: boolean; cleared: boolean; stars: number; par_seconds: number; par_hits: number }[];
};
const BLURB = ["Learn to move, jump and fight. Repel the first wave.", "Gunners, armored brutes, fire and falling debris.", "Face Commander Vexar, the alien strike leader.", "Destroy The Ravager, the alien command war machine."];

export default function Missions() {
  const s = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const cardW = Math.max(160, (width - insets.left - insets.right - spacing.xl * 2 - spacing.md * 4) / 5);
  const q = useQuery({ queryKey: ["missions", user?.unlocked_stage, user?.mission_completed], queryFn: () => api<Mission>("/missions") });

  return (
    <View style={s.root}>
      <Image source={require("../assets/images/bg_boss.jpg")} style={s.bg} contentFit="cover" />
      <View style={[s.bg, s.dim]} />
      <View style={[s.content, { paddingTop: insets.top + spacing.sm, paddingLeft: insets.left + spacing.xl, paddingRight: insets.right + spacing.xl, paddingBottom: insets.bottom + spacing.lg }]}>
        <TopBar title="MISSION 01 · THE FIRST INVASION" right={user ? <CoinBadge coins={user.coins} testID="missions-coin-balance" /> : null} />
        {q.isLoading ? (
          <ActivityIndicator color={colors.brandPrimary} style={s.flex} />
        ) : q.isError ? (
          <View style={s.center}>
            <Text style={s.err} testID="missions-error-text">Unable to fetch mission status.</Text>
            <NeonButton testID="missions-retry-button" label="RETRY" onPress={() => q.refetch()} />
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
            {q.data!.stages.map((st, i) => (
              <Animated.View key={st.stage} entering={FadeInDown.delay(i * 90).duration(400)}>
                <Pressable
                  testID={`mission-stage-${st.stage}-card`}
                  disabled={!st.unlocked}
                  onPress={() => router.push({ pathname: "/game", params: { stage: String(st.stage) } })}
                  style={({ pressed }) => [s.card, { width: cardW }, st.unlocked ? s.cardOpen : s.cardLocked, pressed && s.pressed]}
                >
                  <Text style={s.num}>0{st.stage}</Text>
                  <Text style={s.name} numberOfLines={1} adjustsFontSizeToFit>{st.name.toUpperCase()}</Text>
                  <Text style={s.blurb} numberOfLines={3}>{BLURB[i]}</Text>
                  <View style={s.stars} testID={`mission-stage-${st.stage}-stars`}>
                    {[0, 1, 2].map((k) => <Icon key={k} name={k < st.stars ? "star" : "star-outline"} size={20} color={k < st.stars ? colors.gold : colors.muted} />)}
                  </View>
                  <Text style={s.par} numberOfLines={1} adjustsFontSizeToFit>★ clear · ★ under {Math.floor(st.par_seconds / 60)}:{String(st.par_seconds % 60).padStart(2, "0")} · ★ ≤{st.par_hits} hits</Text>
                  <View style={s.status}>
                    <Icon name={st.cleared ? "check-circle" : st.unlocked ? "play-circle" : "lock"} size={20} color={st.cleared ? colors.gold : st.unlocked ? colors.brandPrimary : colors.error} />
                    <Text testID={`mission-stage-${st.stage}-status`} style={s.statusText} numberOfLines={1}>{st.cleared ? "CLEARED" : st.unlocked ? "PLAY" : "LOCKED"}</Text>
                  </View>
                </Pressable>
              </Animated.View>
            ))}
            <Animated.View entering={FadeInDown.delay(400).duration(400)}>
              <Pressable
                testID="mission-arena-card"
                disabled={!q.data!.stages[1].unlocked}
                onPress={() => router.push({ pathname: "/game", params: { mode: "arena" } })}
                style={({ pressed }) => [s.card, s.arena, { width: cardW }, !q.data!.stages[1].unlocked && s.cardLocked, pressed && s.pressed]}
              >
                <Text style={[s.num, { color: colors.brand }]}>∞</Text>
                <Text style={s.name} numberOfLines={1} adjustsFontSizeToFit>SURVIVAL ARENA</Text>
                <Text style={s.blurb} numberOfLines={4}>Endless escalating waves. Vexar returns every 5th wave. How long can you hold?</Text>
                <View style={s.status}>
                  <Icon name={q.data!.stages[1].unlocked ? "shield-sword" : "lock"} size={20} color={q.data!.stages[1].unlocked ? colors.brand : colors.error} />
                  <Text testID="mission-arena-status" style={s.statusText}>{q.data!.stages[1].unlocked ? `BEST: WAVE ${q.data!.best_wave}` : "CLEAR STAGE 1"}</Text>
                </View>
              </Pressable>
            </Animated.View>
          </ScrollView>
        )}
        <Text style={s.note}>Coins: invader 5 · elite 15 · Vexar 50 · Ravager 100 · first full clear +50. Daily gameplay coins are capped to keep things fair.</Text>
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  bg: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  dim: { backgroundColor: c.scrim },
  content: { flex: 1, gap: spacing.md },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md },
  err: { color: c.error, fontFamily: fonts.text, fontSize: 14 },
  row: { gap: spacing.lg, alignItems: "stretch" },
  card: { width: 200, flex: 1, minHeight: 180, borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.xs + 2, backgroundColor: c.glass, borderWidth: 1.5 },
  cardOpen: { borderColor: c.brandPrimary },
  cardLocked: { borderColor: c.border, opacity: 0.55 },
  pressed: { transform: [{ scale: 0.97 }] },
  num: { fontFamily: fonts.display, fontSize: 30, lineHeight: 32, color: c.gold },
  arena: { borderColor: c.brand },
  stars: { flexDirection: "row", gap: 2 },
  par: { fontFamily: fonts.text, fontSize: 10, color: c.muted },
  name: { fontFamily: fonts.display, fontSize: 19, color: c.onSurface, letterSpacing: 1 },
  blurb: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary, lineHeight: 16, flexShrink: 1, flexGrow: 1, overflow: "hidden" },
  status: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  statusText: { fontFamily: fonts.display, fontSize: 16, color: c.onSurface, letterSpacing: 1.5 },
  note: { fontFamily: fonts.text, fontSize: 12, color: c.muted },
}));
