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

type Mission = { title: string; completed: boolean; stages: { stage: number; name: string; unlocked: boolean; cleared: boolean }[] };
const BLURB = ["Learn to move, jump and fight. Repel the first wave.", "Gunners, armored brutes, fire and falling debris.", "Face Commander Vexar, the alien strike leader.", "Destroy The Ravager, the alien command war machine."];

export default function Missions() {
  const s = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const cardW = Math.max(170, (width - insets.left - insets.right - spacing.xl * 2 - spacing.lg * 3) / 4);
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
                  <Text style={s.name}>{st.name.toUpperCase()}</Text>
                  <Text style={s.blurb}>{BLURB[i]}</Text>
                  <View style={s.status}>
                    <Icon name={st.cleared ? "check-circle" : st.unlocked ? "play-circle" : "lock"} size={20} color={st.cleared ? colors.gold : st.unlocked ? colors.brandPrimary : colors.error} />
                    <Text testID={`mission-stage-${st.stage}-status`} style={s.statusText}>{st.cleared ? "CLEARED" : st.unlocked ? "PLAY" : "LOCKED"}</Text>
                  </View>
                </Pressable>
              </Animated.View>
            ))}
          </ScrollView>
        )}
        <Text style={s.note}>Rewards: Normal 5 · Elite 15 · Mini-boss 50 · Boss 100 · First mission clear +50 coins</Text>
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
  card: { width: 200, flex: 1, minHeight: 200, borderRadius: radius.md, padding: spacing.lg, gap: spacing.sm, backgroundColor: c.glass, borderWidth: 1.5 },
  cardOpen: { borderColor: c.brandPrimary },
  cardLocked: { borderColor: c.border, opacity: 0.55 },
  pressed: { transform: [{ scale: 0.97 }] },
  num: { fontFamily: fonts.display, fontSize: 34, color: c.gold },
  name: { fontFamily: fonts.display, fontSize: 19, color: c.onSurface, letterSpacing: 1 },
  blurb: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary, lineHeight: 17, flex: 1 },
  status: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  statusText: { fontFamily: fonts.display, fontSize: 16, color: c.onSurface, letterSpacing: 1.5 },
  note: { fontFamily: fonts.text, fontSize: 12, color: c.muted },
}));
