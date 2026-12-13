import MaterialDesignIcons from "@react-native-vector-icons/material-design-icons";
import * as Haptics from "expo-haptics";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, ChallengeBoard, ChallengeItem, Profile, Rewards } from "@/src/api";
import { useAuth } from "@/src/auth";
import { Bar, CoinBadge, Icon, NeonButton, Panel, TopBar } from "@/src/components/ui";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

type IconName = React.ComponentProps<typeof MaterialDesignIcons>["name"];
type ClaimResult = Rewards & { coins_earned: number; xp_earned: number; board: ChallengeBoard; profile: Profile };

function resetsIn(seconds: number): string {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function Challenges() {
  const s = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, setUser } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["challenges"], queryFn: () => api<ChallengeBoard>("/challenges") });
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; good: boolean } | null>(null);

  const claim = async (id: string) => {
    setBusy(id); setMsg(null);
    try {
      const r = await api<ClaimResult>(`/challenges/${id}/claim`, { method: "POST" });
      setUser(r.profile);
      qc.setQueryData(["challenges"], r.board);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      const extra = [...r.level_ups.map((l) => `Level ${l}!`), ...r.new_achievements.map((a) => `Trophy: ${a.name}`)];
      setMsg({ text: [`+${r.coins_earned} coins · +${r.xp_earned} XP`, ...extra].join("  ·  "), good: true });
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : "Could not claim", good: false });
      void q.refetch();
    } finally {
      setBusy(null);
    }
  };

  const b = q.data;
  return (
    <View style={[s.root, { paddingTop: insets.top + spacing.sm, paddingLeft: insets.left + spacing.xl, paddingRight: insets.right + spacing.xl }]}>
      <TopBar title="CHALLENGES" right={
        <>
          {msg && <Text testID="challenges-message" numberOfLines={1} style={[s.msg, { color: msg.good ? colors.success : colors.error }]}>{msg.text}</Text>}
          <CoinBadge testID="challenges-coins" coins={user?.coins ?? 0} />
        </>
      } />
      {q.isLoading ? <ActivityIndicator color={colors.brandPrimary} style={s.flex} /> : q.isError || !b ? (
        <View style={s.center}>
          <Text style={s.err}>Unable to load challenges.</Text>
          <NeonButton testID="challenges-retry-button" label="RETRY" onPress={() => q.refetch()} />
        </View>
      ) : (
        <View style={s.cols}>
          <View style={s.col} testID="challenges-daily">
            <View style={s.head}>
              <Text style={s.headTitle}>DAILY</Text>
              <Text style={s.reset}>New in {resetsIn(b.daily.resets_in)}</Text>
            </View>
            <ScrollView contentContainerStyle={[s.list, { paddingBottom: insets.bottom + spacing.lg }]} showsVerticalScrollIndicator={false}>
              {b.daily.items.map((it, i) => <Row key={it.id} item={it} index={i} busy={busy} onClaim={claim} />)}
              <Animated.View entering={FadeInDown.delay(240)}>
                <Panel style={[s.sweep, b.daily.sweep.complete && !b.daily.sweep.claimed && s.hot]} testID="challenge-sweep">
                  <Icon name={b.daily.sweep.claimed ? "treasure-chest" : "treasure-chest-outline"} size={34} color={colors.gold} />
                  <View style={s.flex}>
                    <Text style={s.name}>BONUS CHEST</Text>
                    <Text style={s.desc}>Claim all of today&apos;s challenges · +{b.daily.sweep.coins} coins</Text>
                  </View>
                  {b.daily.sweep.claimed ? <Done /> : (
                    <NeonButton testID="challenge-claim-sweep" variant="gold" label="OPEN" icon="gift"
                      disabled={!b.daily.sweep.complete || !!busy} loading={busy === "sweep"} onPress={() => claim("sweep")} />
                  )}
                </Panel>
              </Animated.View>
            </ScrollView>
          </View>
          <View style={s.col} testID="challenges-weekly">
            <View style={s.head}>
              <Text style={[s.headTitle, { color: colors.brand }]}>WEEKLY</Text>
              <Text style={s.reset}>New in {resetsIn(b.weekly.resets_in)}</Text>
            </View>
            <ScrollView contentContainerStyle={[s.list, { paddingBottom: insets.bottom + spacing.lg }]} showsVerticalScrollIndicator={false}>
              {b.weekly.items.map((it, i) => <Row key={it.id} item={it} index={i} busy={busy} onClaim={claim} weekly />)}
            </ScrollView>
          </View>
        </View>
      )}
    </View>
  );
}

function Done() {
  const s = useStyles();
  const { colors } = useTheme();
  return <View style={s.done}><Icon name="check-circle" size={18} color={colors.success} /><Text style={s.doneText}>DONE</Text></View>;
}

function Row({ item, index, busy, onClaim, weekly }: { item: ChallengeItem; index: number; busy: string | null; onClaim: (id: string) => void; weekly?: boolean }) {
  const s = useStyles();
  const { colors } = useTheme();
  const accent = weekly ? colors.brand : colors.brandPrimary;
  return (
    <Animated.View entering={FadeInDown.delay(index * 60)}>
      <Panel style={[s.row, item.complete && !item.claimed && s.hot, item.claimed && s.claimed]} testID={`challenge-${item.id}`}>
        <Icon name={item.icon as IconName} size={30} color={item.claimed ? colors.muted : accent} />
        <View style={s.flex}>
          <Text style={s.name} numberOfLines={1}>{item.name.toUpperCase()}</Text>
          <Text style={s.desc} numberOfLines={1}>{item.desc}</Text>
          <View style={s.progRow}>
            <Bar value={item.progress / item.target} color={item.complete ? colors.success : accent} height={6} />
            <Text style={s.prog}>{item.progress}/{item.target}</Text>
          </View>
        </View>
        <View style={s.reward}>
          <Text style={s.coins}>+{item.coins}</Text>
          {item.claimed ? <Done /> : (
            <NeonButton testID={`challenge-claim-${item.id}`} variant={item.complete ? "gold" : "ghost"} label="CLAIM"
              disabled={!item.complete || !!busy} loading={busy === item.id} onPress={() => onClaim(item.id)} />
          )}
        </View>
      </Panel>
    </Animated.View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md },
  err: { color: c.error, fontFamily: fonts.text },
  msg: { fontFamily: fonts.displaySemi, fontSize: 14, maxWidth: 360 },
  cols: { flex: 1, flexDirection: "row", gap: spacing.xl },
  col: { flex: 1, gap: spacing.sm },
  head: { flexDirection: "row", alignItems: "baseline", gap: spacing.md },
  headTitle: { fontFamily: fonts.display, fontSize: 20, color: c.brandPrimary, letterSpacing: 2 },
  reset: { fontFamily: fonts.text, fontSize: 12, color: c.muted },
  list: { gap: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm },
  hot: { borderColor: c.gold, borderWidth: 1.5 },
  claimed: { opacity: 0.6 },
  sweep: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm, borderStyle: "dashed", borderColor: c.gold },
  name: { fontFamily: fonts.display, fontSize: 16, color: c.onSurface, letterSpacing: 1 },
  desc: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary },
  progRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: 4 },
  prog: { fontFamily: fonts.displaySemi, fontSize: 12, color: c.onSurfaceSecondary, minWidth: 48, textAlign: "right" },
  reward: { alignItems: "flex-end", gap: 2 },
  coins: { fontFamily: fonts.display, fontSize: 15, color: c.gold },
  done: { flexDirection: "row", alignItems: "center", gap: spacing.xs, minHeight: 48, paddingHorizontal: spacing.sm, borderRadius: radius.sm },
  doneText: { fontFamily: fonts.display, fontSize: 15, color: c.success, letterSpacing: 1 },
}));
