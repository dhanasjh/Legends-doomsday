import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import Animated, { FadeInLeft, FadeInRight, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, ChallengeBoard, DailyState, Rewards, totalStars } from "@/src/api";
import { useAuth } from "@/src/auth";
import { Bar, CoinBadge, Icon, NeonButton, Panel } from "@/src/components/ui";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

const STAGES = ["City Defense", "Alien Attack", "Mini-Boss", "Final Boss"];

export default function Home() {
  const s = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, loading, refresh, setUser } = useAuth();
  const [daily, setDaily] = useState<DailyState | null>(null);
  const [claim, setClaim] = useState<{ coins: number; day: number; extra: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [dailyError, setDailyError] = useState("");

  const board = useQuery({ queryKey: ["challenges"], queryFn: () => api<ChallengeBoard>("/challenges"), enabled: !!user });
  const refetchBoard = board.refetch;
  useFocusEffect(useCallback(() => { void refresh(); if (user) void refetchBoard(); }, [refresh, refetchBoard, user]));

  if (!loading && !user) return <Redirect href="/login" />;
  if (!user) return <View style={s.root} />;

  const cleared = user.mission_completed ? 4 : user.unlocked_stage - 1;
  const stars = totalStars(user);
  const arenaOpen = user.unlocked_stage >= 2 || user.mission_completed;
  const nav = [
    { id: "missions", label: "MISSIONS", icon: "sword-cross" as const, to: "/missions" as const },
    { id: "challenges", label: "CHALLENGES", icon: "target" as const, to: "/challenges" as const, badge: board.data?.claimable ? String(board.data.claimable) : "" },
    { id: "spin", label: "LUCKY SPIN", icon: "ferris-wheel" as const, to: "/spin" as const, badge: user.spin_available ? "FREE" : "" },
    { id: "store", label: "STORE", icon: "cart" as const, to: "/store" as const },
    { id: "armory", label: "ARMORY", icon: "tshirt-crew" as const, to: "/armory" as const },
    { id: "achievements", label: "TROPHIES", icon: "trophy" as const, to: "/achievements" as const },
    { id: "wallet", label: "WALLET", icon: "wallet" as const, to: "/wallet" as const },
    { id: "settings", label: "SETTINGS", icon: "cog" as const, to: "/settings" as const },
  ];

  const openDaily = async () => {
    setDailyError("");
    try { setDaily(await api<DailyState>("/daily")); } catch (e) { setDailyError(e instanceof Error ? e.message : "Unavailable"); setDaily({ available: false, day: 1, reward: 0, ladder: [], claims: 0 }); }
  };
  const claimDaily = async () => {
    setBusy(true);
    try {
      const r = await api<Rewards & { coins_earned: number; day: number }>("/daily/claim", { method: "POST" });
      setUser(r.profile);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      const extra = [
        ...r.level_ups.map((l) => `Level ${l} reached!`),
        ...r.new_achievements.map((a) => `Trophy: ${a.name} (+${a.coins})`),
      ].join("\n");
      setClaim({ coins: r.coins_earned, day: r.day, extra });
      setDaily(null);
    } catch (e) {
      setDailyError(e instanceof Error ? e.message : "Could not claim");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={s.root} testID="home-dashboard">
      <Image source={require("../assets/images/menu_hero.jpg")} style={s.bg} contentFit="cover" />
      <LinearGradient colors={[colors.surface, colors.scrim, colors.scrimClear]} start={{ x: 0, y: 0 }} end={{ x: 0.9, y: 0 }} style={s.bg} />
      <View style={[s.content, { paddingTop: insets.top + spacing.md, paddingLeft: insets.left + spacing.xl, paddingRight: insets.right + spacing.xl, paddingBottom: insets.bottom + spacing.md }]}>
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
          <Pressable testID="home-daily-button" onPress={openDaily} style={({ pressed }) => [s.daily, user.daily_available && s.dailyHot, pressed && s.navPressed]}>
            <Icon name="gift" size={20} color={user.daily_available ? colors.onBrandSecondary : colors.gold} />
            <Text style={[s.dailyText, user.daily_available && { color: colors.onBrandSecondary }]}>{user.daily_available ? "SUPPLY DROP!" : "SUPPLY DROP"}</Text>
          </Pressable>
          <View style={s.res}>
            <Icon name="star" size={18} color={colors.gold} />
            <Text testID="home-stars-text" style={[s.resText, { color: colors.gold }]}>{stars}/12</Text>
          </View>
          <CoinBadge coins={user.coins} testID="home-coin-balance" />
        </View>

        <View style={s.main}>
          <Animated.View entering={FadeInLeft.duration(500)} style={s.rail}>
            <ScrollView contentContainerStyle={s.railInner} showsVerticalScrollIndicator={false}>
              {nav.map((n) => (
                <Pressable key={n.id} testID={`home-nav-${n.id}`} onPress={() => router.push(n.to)} style={({ pressed }) => [s.navItem, pressed && s.navPressed]}>
                  <Icon name={n.icon} size={20} color={colors.brandPrimary} />
                  <Text style={s.navText} numberOfLines={1}>{n.label}</Text>
                  {"badge" in n && !!n.badge && <View testID={`home-nav-${n.id}-badge`} style={s.badge}><Text style={s.badgeText}>{n.badge}</Text></View>}
                </Pressable>
              ))}
              <View style={s.heroTag}>
                <Text style={s.heroLabel}>TITAN PRIME · SUIT</Text>
                <Text testID="home-hero-name" style={s.heroName} numberOfLines={1}>{(user.suit_name ?? "Titan Prime").toUpperCase()}</Text>
              </View>
            </ScrollView>
          </Animated.View>

          <Animated.View entering={FadeInRight.delay(150).duration(500)} style={s.cards}>
            <Panel style={[s.card, s.mainCard]} testID="home-campaign-card">
              <Text style={s.chapter}>CHAPTER 1 · MISSION 01</Text>
              <Text style={s.mission}>THE FIRST INVASION</Text>
              <Text style={s.desc} numberOfLines={3}>An alien war machine has landed in Metro City. Rescue civilians, crush the invaders and unleash the TITAN NOVA.</Text>
              <View style={s.stages}>
                {STAGES.map((st, i) => (
                  <View key={st} style={[s.stageDot, i < cleared ? s.stageDone : i < user.unlocked_stage ? s.stageOpen : null]} />
                ))}
                <Text testID="home-campaign-progress" style={s.small}>{cleared}/4 cleared</Text>
              </View>
              <View style={s.ctaRow}>
                {user.unlocked_stage > 1 && !user.mission_completed && (
                  <NeonButton testID="home-continue-button" label={`STAGE ${user.unlocked_stage}`} variant="gold" icon="play-circle" onPress={() => router.push({ pathname: "/game", params: { stage: String(user.unlocked_stage) } })} />
                )}
                <NeonButton testID="home-play-button" big label="PLAY" icon="play" onPress={() => router.push({ pathname: "/game", params: { stage: "1" } })} />
              </View>
            </Panel>
            <Pressable
              testID="home-arena-card"
              disabled={!arenaOpen}
              onPress={() => router.push({ pathname: "/game", params: { mode: "arena" } })}
              style={({ pressed }) => [s.arena, !arenaOpen && s.locked, pressed && s.navPressed]}
            >
              <Icon name={arenaOpen ? "shield-sword" : "lock"} size={30} color={arenaOpen ? colors.brand : colors.muted} />
              <Text style={s.arenaTitle}>SURVIVAL ARENA</Text>
              <Text style={s.small}>{arenaOpen ? `Endless waves · boss every 5th\nBest: wave ${user.best_wave ?? 0}` : "Clear Stage 1 to unlock"}</Text>
            </Pressable>
          </Animated.View>
        </View>
      </View>

      <Modal visible={!!daily || !!claim} transparent animationType="fade" onRequestClose={() => { setDaily(null); setClaim(null); }} supportedOrientations={["landscape"]}>
        <View style={s.modalBg}>
          <Animated.View entering={ZoomIn.duration(250)}>
            <Panel style={s.modal} testID="daily-modal">
              {claim ? (
                <>
                  <Icon name="gift-open" size={54} color={colors.gold} />
                  <Text style={s.modalTitle}>SUPPLY DROP SECURED!</Text>
                  <Text testID="daily-claimed-text" style={s.modalBig}>+{claim.coins} COINS</Text>
                  {!!claim.extra && <Text style={s.modalSub}>{claim.extra}</Text>}
                  <Text style={s.modalSub}>Come back tomorrow for day {(claim.day % 7) + 1}. Missing a day never resets your progress.</Text>
                  <NeonButton testID="daily-close-button" label="AWESOME" onPress={() => setClaim(null)} />
                </>
              ) : daily ? (
                <>
                  <Text style={s.modalTitle}>DAILY SUPPLY DROP</Text>
                  <View style={s.ladder}>
                    {daily.ladder.map((c, i) => {
                      const done = i < daily.day - 1;
                      const today = daily.available && i === daily.day - 1;
                      return (
                        <View key={i} style={[s.ladderCell, done && s.ladderDone, today && s.ladderToday]}>
                          <Text style={s.small}>DAY {i + 1}</Text>
                          <Icon name={done ? "check-bold" : i === 6 ? "treasure-chest" : "circle-multiple"} size={20} color={done ? colors.success : colors.gold} />
                          <Text style={s.ladderCoins}>{c}</Text>
                        </View>
                      );
                    })}
                  </View>
                  {!!dailyError && <Text style={s.err}>{dailyError}</Text>}
                  <View style={s.ctaRow}>
                    <NeonButton testID="daily-later-button" label="LATER" variant="ghost" onPress={() => setDaily(null)} />
                    <NeonButton testID="daily-claim-button" label={daily.available ? `CLAIM ${daily.reward}` : "CLAIMED TODAY"} variant="gold" icon="gift" disabled={!daily.available} loading={busy} onPress={claimDaily} />
                  </View>
                </>
              ) : null}
            </Panel>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  bg: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  content: { flex: 1, gap: spacing.md },
  topBar: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  profile: { flexDirection: "row", alignItems: "center", gap: spacing.md, flex: 1, maxWidth: 300 },
  levelBadge: { width: 44, height: 44, borderRadius: radius.pill, borderWidth: 2, borderColor: c.gold, backgroundColor: c.glassStrong, alignItems: "center", justifyContent: "center" },
  levelText: { fontFamily: fonts.display, fontSize: 20, color: c.gold },
  profileText: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.display, fontSize: 20, color: c.onSurface },
  xpRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  small: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary },
  daily: { flexDirection: "row", alignItems: "center", gap: spacing.xs, borderRadius: radius.pill, paddingHorizontal: spacing.md, height: 36, borderWidth: 1, borderColor: c.gold, backgroundColor: c.glassStrong, marginLeft: "auto" },
  dailyHot: { backgroundColor: c.gold },
  dailyText: { fontFamily: fonts.display, fontSize: 16, color: c.gold, letterSpacing: 1 },
  res: { flexDirection: "row", alignItems: "center", gap: spacing.xs, backgroundColor: c.glassStrong, borderRadius: radius.pill, paddingHorizontal: spacing.md, height: 36, borderWidth: 1, borderColor: c.border },
  resText: { fontFamily: fonts.display, fontSize: 18, color: c.energy },
  main: { flex: 1, flexDirection: "row", gap: spacing.xl, alignItems: "stretch" },
  rail: { width: 196 },
  railInner: { gap: spacing.sm, paddingBottom: spacing.sm, justifyContent: "flex-end", flexGrow: 1 },
  navItem: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 44, paddingHorizontal: spacing.lg, backgroundColor: c.glass, borderLeftWidth: 3, borderLeftColor: c.brandPrimary, borderRadius: radius.sm },
  navPressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  navText: { fontFamily: fonts.display, fontSize: 17, color: c.onSurface, letterSpacing: 1.5 },
  badge: { position: "absolute", top: -6, right: -6, minWidth: 22, height: 20, paddingHorizontal: 6, borderRadius: radius.pill, backgroundColor: c.brand, alignItems: "center", justifyContent: "center" },
  badgeText: { fontFamily: fonts.display, fontSize: 12, color: c.onBrand, letterSpacing: 0.5 },
  heroTag: { marginTop: spacing.xs, paddingLeft: spacing.sm },
  heroLabel: { fontFamily: fonts.text, fontSize: 10, color: c.muted, letterSpacing: 2 },
  heroName: { fontFamily: fonts.display, fontSize: 20, color: c.gold, letterSpacing: 1.5 },
  cards: { flex: 1, flexDirection: "row", gap: spacing.md, alignItems: "flex-end", justifyContent: "flex-end" },
  card: { gap: spacing.xs, borderColor: c.brand },
  mainCard: { flex: 1, maxWidth: 420 },
  chapter: { fontFamily: fonts.text, fontSize: 12, color: c.brandPrimary, letterSpacing: 2 },
  mission: { fontFamily: fonts.display, fontSize: 28, color: c.onSurface, letterSpacing: 1 },
  desc: { fontFamily: fonts.text, fontSize: 13, color: c.onSurfaceSecondary, lineHeight: 18 },
  stages: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginVertical: spacing.xs },
  stageDot: { width: 28, height: 6, borderRadius: 3, backgroundColor: c.surfaceTertiary },
  stageOpen: { backgroundColor: c.brandPrimary },
  stageDone: { backgroundColor: c.gold },
  ctaRow: { flexDirection: "row", gap: spacing.md, justifyContent: "flex-end", flexWrap: "wrap", marginTop: spacing.xs },
  arena: { width: 170, gap: spacing.xs, padding: spacing.lg, borderRadius: radius.md, borderWidth: 1.5, borderColor: c.brand, backgroundColor: c.glass },
  arenaTitle: { fontFamily: fonts.display, fontSize: 20, color: c.onSurface, letterSpacing: 1 },
  locked: { opacity: 0.55, borderColor: c.border },
  modalBg: { flex: 1, backgroundColor: "rgba(5,2,10,0.78)", alignItems: "center", justifyContent: "center" },
  modal: { alignItems: "center", gap: spacing.md, borderColor: c.gold, minWidth: 420, maxWidth: 620 },
  modalTitle: { fontFamily: fonts.display, fontSize: 28, color: c.gold, letterSpacing: 2 },
  modalBig: { fontFamily: fonts.display, fontSize: 40, color: c.onSurface },
  modalSub: { fontFamily: fonts.text, fontSize: 13, color: c.onSurfaceTertiary, textAlign: "center" },
  ladder: { flexDirection: "row", gap: spacing.sm },
  ladderCell: { width: 66, alignItems: "center", gap: 2, paddingVertical: spacing.sm, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary },
  ladderDone: { opacity: 0.55 },
  ladderToday: { borderColor: c.gold, borderWidth: 2, backgroundColor: c.surfaceTertiary },
  ladderCoins: { fontFamily: fonts.display, fontSize: 16, color: c.gold },
  err: { color: c.error, fontFamily: fonts.text, fontSize: 13 },
}));
