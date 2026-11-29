import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { useCallback } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { FadeInLeft, FadeInRight } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/src/auth";
import { Bar, CoinBadge, Icon, NeonButton, Panel } from "@/src/components/ui";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

const STAGES = ["City Defense", "Alien Attack", "Mini-Boss", "Final Boss"];

export default function Home() {
  const s = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, loading, refresh } = useAuth();

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  if (!loading && !user) return <Redirect href="/login" />;
  if (!user) return <View style={s.root} />;

  const cleared = user.mission_completed ? 4 : user.unlocked_stage - 1;
  const nav = [
    { id: "missions", label: "MISSIONS", icon: "sword-cross" as const, to: "/missions" as const },
    { id: "wallet", label: "WALLET", icon: "wallet" as const, to: "/wallet" as const },
    { id: "settings", label: "SETTINGS", icon: "cog" as const, to: "/settings" as const },
  ];

  return (
    <View style={s.root} testID="home-dashboard">
      <Image source={require("../assets/images/menu_hero.jpg")} style={s.bg} contentFit="cover" />
      <LinearGradient colors={[colors.surface, colors.scrim, colors.scrimClear]} start={{ x: 0, y: 0 }} end={{ x: 0.9, y: 0 }} style={s.bg} />
      <View style={[s.content, { paddingTop: insets.top + spacing.md, paddingLeft: insets.left + spacing.xl, paddingRight: insets.right + spacing.xl, paddingBottom: insets.bottom + spacing.lg }]}>
        {/* resource bar */}
        <View style={s.topBar}>
          <View style={s.profile}>
            <View style={s.levelBadge}><Text testID="home-level-text" style={s.levelText}>{user.level}</Text></View>
            <View style={s.profileText}>
              <Text testID="home-player-name" style={s.name} numberOfLines={1}>{user.name}</Text>
              <View style={s.xpRow}>
                <Bar value={user.xp_in_level / user.xp_per_level} color={colors.brandTertiary} />
                <Text testID="home-xp-text" style={s.small}>{user.xp_in_level}/{user.xp_per_level} XP</Text>
              </View>
            </View>
          </View>
          <View style={s.res}>
            <Icon name="lightning-bolt" size={18} color={colors.energy} />
            <Text testID="home-energy-text" style={s.resText}>{user.hero.energy}</Text>
          </View>
          <CoinBadge coins={user.coins} testID="home-coin-balance" />
        </View>

        <View style={s.main}>
          <Animated.View entering={FadeInLeft.duration(500)} style={s.rail}>
            {nav.map((n) => (
              <Pressable key={n.id} testID={`home-nav-${n.id}`} onPress={() => router.push(n.to)} style={({ pressed }) => [s.navItem, pressed && s.navPressed]}>
                <Icon name={n.icon} size={22} color={colors.brandPrimary} />
                <Text style={s.navText}>{n.label}</Text>
              </Pressable>
            ))}
            <View style={s.heroTag}>
              <Text style={s.heroLabel}>SELECTED HERO</Text>
              <Text testID="home-hero-name" style={s.heroName}>TITAN PRIME</Text>
              <Text style={s.small}>Power {user.hero.power} · Energy {user.hero.energy}</Text>
            </View>
          </Animated.View>

          <Animated.View entering={FadeInRight.delay(150).duration(500)} style={s.cardWrap}>
            <Panel style={s.card} testID="home-campaign-card">
              <Text style={s.chapter}>CHAPTER 1 · MISSION 01</Text>
              <Text style={s.mission}>THE FIRST INVASION</Text>
              <Text style={s.desc}>An alien command vehicle has landed in Metro City. Defend civilians, crush the invaders and destroy the war machine.</Text>
              <View style={s.stages}>
                {STAGES.map((st, i) => (
                  <View key={st} style={[s.stageDot, i < cleared ? s.stageDone : i < user.unlocked_stage ? s.stageOpen : null]} />
                ))}
                <Text testID="home-campaign-progress" style={s.small}>{cleared}/4 stages cleared</Text>
              </View>
              <View style={s.ctaRow}>
                {user.unlocked_stage > 1 && !user.mission_completed && (
                  <NeonButton testID="home-continue-button" label={`CONTINUE · STAGE ${user.unlocked_stage}`} variant="gold" icon="play-circle" onPress={() => router.push({ pathname: "/game", params: { stage: String(user.unlocked_stage) } })} />
                )}
                <NeonButton testID="home-play-button" big label="PLAY" icon="play" onPress={() => router.push({ pathname: "/game", params: { stage: "1" } })} />
              </View>
            </Panel>
          </Animated.View>
        </View>
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  bg: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  content: { flex: 1, gap: spacing.md },
  topBar: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  profile: { flexDirection: "row", alignItems: "center", gap: spacing.md, flex: 1, maxWidth: 340 },
  levelBadge: { width: 44, height: 44, borderRadius: radius.pill, borderWidth: 2, borderColor: c.gold, backgroundColor: c.glassStrong, alignItems: "center", justifyContent: "center" },
  levelText: { fontFamily: fonts.display, fontSize: 20, color: c.gold },
  profileText: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.display, fontSize: 20, color: c.onSurface },
  xpRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  small: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary },
  res: { flexDirection: "row", alignItems: "center", gap: spacing.xs, backgroundColor: c.glassStrong, borderRadius: radius.pill, paddingHorizontal: spacing.md, height: 36, borderWidth: 1, borderColor: c.border, marginLeft: "auto" },
  resText: { fontFamily: fonts.display, fontSize: 18, color: c.energy },
  main: { flex: 1, flexDirection: "row", gap: spacing.xl, alignItems: "flex-end" },
  rail: { width: 190, gap: spacing.sm },
  navItem: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 48, paddingHorizontal: spacing.lg, backgroundColor: c.glass, borderLeftWidth: 3, borderLeftColor: c.brandPrimary, borderRadius: radius.sm },
  navPressed: { backgroundColor: c.surfaceTertiary },
  navText: { fontFamily: fonts.display, fontSize: 18, color: c.onSurface, letterSpacing: 1.5 },
  heroTag: { marginTop: spacing.sm, paddingLeft: spacing.sm },
  heroLabel: { fontFamily: fonts.text, fontSize: 11, color: c.muted, letterSpacing: 2 },
  heroName: { fontFamily: fonts.display, fontSize: 24, color: c.gold, letterSpacing: 2 },
  cardWrap: { flex: 1, maxWidth: 460 },
  card: { gap: spacing.sm, borderColor: c.brand },
  chapter: { fontFamily: fonts.text, fontSize: 12, color: c.brandPrimary, letterSpacing: 2 },
  mission: { fontFamily: fonts.display, fontSize: 30, color: c.onSurface, letterSpacing: 1 },
  desc: { fontFamily: fonts.text, fontSize: 13, color: c.onSurfaceSecondary, lineHeight: 19 },
  stages: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginVertical: spacing.xs },
  stageDot: { width: 28, height: 6, borderRadius: 3, backgroundColor: c.surfaceTertiary },
  stageOpen: { backgroundColor: c.brandPrimary },
  stageDone: { backgroundColor: c.gold },
  ctaRow: { flexDirection: "row", gap: spacing.md, justifyContent: "flex-end", flexWrap: "wrap", marginTop: spacing.xs },
}));
