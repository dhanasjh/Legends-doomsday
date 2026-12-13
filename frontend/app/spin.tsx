import * as Haptics from "expo-haptics";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Text, useWindowDimensions, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, Profile, Rewards, SpinState } from "@/src/api";
import { useAuth } from "@/src/auth";
import { CoinBadge, Icon, NeonButton, Panel, TopBar } from "@/src/components/ui";
import { adsAvailable } from "@/src/monetization/ads";
import { watchForReward } from "@/src/monetization/rewards";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

const SPIN_MS = 4200;
const SEG_COLORS = ["#3A1D54", "#5E1EA8", "#261338", "#9D00FF", "#3A1D54", "#5E1EA8", "#261338", "#E6007A"];

type FreeSpin = Rewards & { index: number; coins_earned: number; profile: Profile };

export default function Spin() {
  const s = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { user, setUser } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["spin"], queryFn: () => api<SpinState>("/spin") });
  const [spinning, setSpinning] = useState<"free" | "ad" | null>(null);
  const [won, setWon] = useState<{ coins: number; extra: string } | null>(null);
  const [err, setErr] = useState("");
  const rot = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const size = Math.max(200, Math.min(440, height - insets.top - insets.bottom - 110));
  const wheelStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${rot.value}deg` }] }));
  const segs = q.data?.wheel ?? [];
  const step = segs.length ? 360 / segs.length : 45;

  /** Turn the wheel so `index` stops under the pointer, then reveal the prize. */
  const land = (index: number, coins: number, profile: Profile, extra: string) => {
    const current = rot.value;
    const want = (((-index * step) % 360) + 360) % 360;
    const now = ((current % 360) + 360) % 360;
    const target = current + 360 * 6 + ((want - now + 360) % 360);
    rot.value = withTiming(target, { duration: SPIN_MS, easing: Easing.out(Easing.cubic) });
    timer.current = setTimeout(() => {
      setSpinning(null);
      setUser(profile);
      setWon({ coins, extra });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      void qc.invalidateQueries({ queryKey: ["spin"] });
      void qc.invalidateQueries({ queryKey: ["challenges"] });
    }, SPIN_MS + 150);
  };

  const spinFree = async () => {
    setErr(""); setWon(null); setSpinning("free");
    try {
      const r = await api<FreeSpin>("/spin", { method: "POST" });
      const extra = [...r.level_ups.map((l) => `Level ${l} reached!`), ...r.new_achievements.map((a) => `Trophy: ${a.name}`)].join("\n");
      land(r.index, r.coins_earned, r.profile, extra);
    } catch (e) {
      setSpinning(null);
      setErr(e instanceof Error ? e.message : "Spin failed");
      void q.refetch();
    }
  };

  const spinAd = async () => {
    setErr(""); setWon(null); setSpinning("ad");
    const r = await watchForReward("spin");
    if (r.ok && typeof r.segment === "number") {
      land(r.segment, r.coins, r.profile, "");
    } else {
      setSpinning(null);
      if (r.ok) { setUser(r.profile); setWon({ coins: r.coins, extra: "" }); } else setErr(r.message);
      void q.refetch();
    }
  };

  const st = q.data;
  return (
    <View style={[s.root, { paddingTop: insets.top + spacing.sm, paddingLeft: insets.left + spacing.xl, paddingRight: insets.right + spacing.xl }]}>
      <TopBar title="LUCKY SPIN" right={<CoinBadge testID="spin-coins" coins={user?.coins ?? 0} />} />
      {q.isLoading ? <ActivityIndicator color={colors.brandPrimary} style={s.flex} /> : q.isError || !st ? (
        <View style={s.center}>
          <Text style={s.err}>Unable to load the wheel.</Text>
          <NeonButton testID="spin-retry-button" label="RETRY" onPress={() => q.refetch()} />
        </View>
      ) : (
        <View style={[s.body, { paddingBottom: insets.bottom + spacing.md }]}>
          <View style={[s.wheelWrap, { width: size + 24, height: size + 24 }]}>
            <View style={[s.rim, { width: size + 24, height: size + 24, borderRadius: (size + 24) / 2 }]} />
            <Animated.View testID="spin-wheel" style={[{ width: size, height: size, borderRadius: size / 2 }, s.wheel, wheelStyle]}>
              {segs.map((seg, i) => (
                <View key={i} style={[s.slot, { width: size, height: size, transform: [{ rotate: `${i * step}deg` }] }]}>
                  <View style={{
                    position: "absolute", top: 0, left: size / 2 - (size / 2) * Math.tan((step / 2) * Math.PI / 180),
                    width: 0, height: 0, borderTopWidth: size / 2, borderTopColor: seg.label === "JACKPOT" ? colors.brand : SEG_COLORS[i % SEG_COLORS.length],
                    borderLeftWidth: (size / 2) * Math.tan((step / 2) * Math.PI / 180), borderRightWidth: (size / 2) * Math.tan((step / 2) * Math.PI / 180),
                    borderLeftColor: "transparent", borderRightColor: "transparent",
                  }} />
                  <View style={[s.label, { top: size * 0.07 }]}>
                    <Icon name={seg.label === "JACKPOT" ? "crown" : "circle-multiple"} size={size > 260 ? 16 : 13} color={colors.gold} />
                    <Text style={[s.labelText, { fontSize: size > 260 ? 16 : 13 }, seg.label === "JACKPOT" && { color: colors.gold }]}>
                      {seg.label === "JACKPOT" ? "1000" : seg.label}
                    </Text>
                  </View>
                </View>
              ))}
            </Animated.View>
            <View style={s.hub}><Icon name="star-four-points" size={26} color={colors.gold} /></View>
            <View style={s.pointer}><Icon name="menu-down" size={54} color={colors.gold} /></View>
          </View>

          <View style={s.side}>
            {won ? (
              <Animated.View entering={ZoomIn.duration(300)}>
                <Panel style={s.won} testID="spin-result">
                  <Icon name="party-popper" size={40} color={colors.gold} />
                  <Text style={s.wonTitle}>YOU WON</Text>
                  <Text testID="spin-result-coins" style={s.wonBig}>+{won.coins} COINS</Text>
                  {!!won.extra && <Text style={s.hint}>{won.extra}</Text>}
                </Panel>
              </Animated.View>
            ) : (
              <Panel style={s.info}>
                <Text style={s.title}>SPIN TO WIN</Text>
                <Text style={s.hint}>One free spin every day. Win up to a 1,000-coin JACKPOT!</Text>
              </Panel>
            )}
            {!!err && <Text testID="spin-error" style={s.err}>{err}</Text>}
            <NeonButton testID="spin-free-button" big variant="gold" icon="ferris-wheel"
              label={st.free_available ? "FREE SPIN" : "BACK TOMORROW"}
              disabled={!st.free_available || !!spinning} loading={spinning === "free"} onPress={spinFree} />
            <NeonButton testID="spin-ad-button" variant="magenta" icon="play-box"
              label={`BONUS SPIN · ${st.ad_spins_left}/${st.ad_spins_daily}`}
              disabled={!adsAvailable() || !st.ad_spins_left || !!spinning} loading={spinning === "ad"} onPress={spinAd} />
            <Text style={s.fine}>Bonus spins: watch a short video. Prizes are picked fairly by the server.</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md },
  err: { color: c.error, fontFamily: fonts.text, fontSize: 13 },
  body: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.xxl },
  wheelWrap: { alignItems: "center", justifyContent: "center" },
  rim: { position: "absolute", borderWidth: 6, borderColor: c.gold, backgroundColor: c.surfaceSecondary },
  wheel: { overflow: "hidden", backgroundColor: c.surfaceTertiary },
  slot: { position: "absolute", top: 0, left: 0 },
  label: { position: "absolute", left: 0, right: 0, alignItems: "center", gap: 2 },
  labelText: { fontFamily: fonts.display, color: c.onSurface, letterSpacing: 1 },
  hub: { position: "absolute", width: 54, height: 54, borderRadius: radius.pill, backgroundColor: c.surface, borderWidth: 3, borderColor: c.gold, alignItems: "center", justifyContent: "center" },
  pointer: { position: "absolute", top: -26 },
  side: { width: 290, gap: spacing.md },
  info: { gap: spacing.xs, borderColor: c.brand },
  title: { fontFamily: fonts.display, fontSize: 26, color: c.gold, letterSpacing: 2 },
  hint: { fontFamily: fonts.text, fontSize: 13, color: c.onSurfaceTertiary, lineHeight: 18 },
  fine: { fontFamily: fonts.text, fontSize: 11, color: c.muted },
  won: { alignItems: "center", gap: spacing.xs, borderColor: c.gold, borderWidth: 2 },
  wonTitle: { fontFamily: fonts.display, fontSize: 20, color: c.onSurfaceSecondary, letterSpacing: 2 },
  wonBig: { fontFamily: fonts.display, fontSize: 34, color: c.gold },
}));
