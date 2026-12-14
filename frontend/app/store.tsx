import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, StoreProduct, StoreState } from "@/src/api";
import { useAuth } from "@/src/auth";
import { CoinBadge, Icon, NeonButton, Panel, TopBar } from "@/src/components/ui";
import { adsAvailable } from "@/src/monetization/ads";
import { buy, loadPrices, onStoreProfile, restore, storeAvailable } from "@/src/monetization/iap";
import { watchForReward } from "@/src/monetization/rewards";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

const ICON = {
  coins_small: "circle-multiple", coins_medium: "treasure-chest", coins_large: "safe-square",
  starter_pack: "rocket-launch", suit_nebula: "star-four-points", remove_ads: "cancel",
} as const;

export default function Store() {
  const s = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, setUser } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["store"], queryFn: () => api<StoreState>("/store") });
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; good: boolean } | null>(null);
  const canBuy = storeAvailable();

  const ids = q.data?.products.map((p) => p.id).join(",");
  useEffect(() => {
    if (!ids || !canBuy) return;
    let live = true;
    loadPrices(ids.split(",")).then((p) => { if (live) setPrices(p); }).catch(() => undefined);
    return () => { live = false; };
  }, [ids, canBuy]);
  // purchases finished in the background (e.g. a pending payment that completed) refresh the screen too
  useEffect(() => onStoreProfile((p) => { setUser(p); void qc.invalidateQueries({ queryKey: ["store"] }); }), [setUser, qc]);

  const done = (text: string, good: boolean) => { setMsg({ text, good }); void qc.invalidateQueries(); };

  const purchase = async (p: StoreProduct) => {
    if (!q.data) return;
    setBusy(p.id); setMsg(null);
    const r = await buy(p.id, q.data.store_account);
    setBusy(null);
    if (r.status === "ok") {
      setUser(r.profile);
      done(r.coins ? `+${r.coins.toLocaleString()} coins added. Thank you!` : `${p.name} unlocked. Thank you!`, true);
    } else if (r.status !== "cancelled") done(r.message, false);
  };

  const freeCoins = async () => {
    setBusy("ad"); setMsg(null);
    const r = await watchForReward("coins");
    setBusy(null);
    if (r.ok) { setUser(r.profile); done(`+${r.coins} coins from the bonus video`, true); }
    else done(r.message, false);
  };

  const doRestore = async () => {
    setBusy("restore"); setMsg(null);
    try {
      const n = await restore();
      done(n ? `Restored ${n} purchase${n > 1 ? "s" : ""}` : "No purchases to restore", true);
    } catch (e) {
      done(e instanceof Error ? e.message : "Restore failed", false);
    } finally {
      setBusy(null);
    }
  };

  const ads = q.data?.ads;
  return (
    <View style={[s.root, { paddingTop: insets.top + spacing.sm, paddingLeft: insets.left + spacing.xl, paddingRight: insets.right + spacing.xl }]}>
      <TopBar title="STORE" right={<CoinBadge testID="store-coins" coins={user?.coins ?? 0} />} />
      {q.isLoading ? <ActivityIndicator color={colors.brandPrimary} style={s.flex} /> : q.isError || !q.data ? (
        <View style={s.center}>
          <Text style={s.err}>Unable to load the store.</Text>
          <NeonButton testID="store-retry-button" label="RETRY" onPress={() => q.refetch()} />
        </View>
      ) : (
        <View style={s.body}>
          <ScrollView style={s.sideCol} contentContainerStyle={[s.side, { paddingBottom: insets.bottom + spacing.md }]} showsVerticalScrollIndicator={false}>
            <Panel style={s.freeCard} testID="store-free-coins">
              <Icon name="play-box" size={40} color={colors.brandPrimary} />
              <Text style={s.cardTitle}>FREE COINS</Text>
              <Text style={s.hint}>Watch a short video for +{ads?.free_coins} coins. {ads?.free_left} left today.</Text>
              <NeonButton testID="store-watch-ad-button" label="WATCH" icon="play" loading={busy === "ad"}
                disabled={!adsAvailable() || !ads?.free_left || !!busy} onPress={freeCoins} />
            </Panel>
            {msg && <Text testID="store-message" style={[s.msg, { color: msg.good ? colors.success : colors.error }]}>{msg.text}</Text>}
            {canBuy && <NeonButton testID="store-restore-button" variant="ghost" label="RESTORE PURCHASES" loading={busy === "restore"} disabled={!!busy} onPress={doRestore} />}
            <Text style={s.fine}>
              {canBuy
                ? "Payments are handled by Google Play. Coins are a virtual in-game currency with no cash value. Remove Ads hides ads between missions; bonus videos stay optional."
                : "Purchases are available in the Android app."}
            </Text>
          </ScrollView>
          <ScrollView style={s.flex} contentContainerStyle={[s.grid, { paddingBottom: insets.bottom + spacing.xl }]}>
            {q.data.products.map((p, i) => {
              const owned = p.owned || (p.no_ads && q.data.no_ads);
              const price = prices[p.id];
              return (
                <Animated.View key={p.id} entering={FadeInDown.delay(i * 60)} style={s.cell}>
                  <Panel style={[s.card, p.badge === "BEST VALUE" && { borderColor: colors.gold }]} testID={`store-product-${p.id}`}>
                    {p.badge ? <View style={s.badge}><Text style={s.badgeText}>{p.badge}</Text></View> : null}
                    <Icon name={ICON[p.id as keyof typeof ICON] ?? "gift"} size={42} color={p.suit_palette?.glow ?? colors.gold} />
                    <Text style={s.cardTitle} numberOfLines={1}>{p.name.toUpperCase()}</Text>
                    {p.coins ? <Text style={s.coins}>{p.coins.toLocaleString()} coins</Text> : null}
                    <Text style={s.hint} numberOfLines={3}>{p.desc}</Text>
                    <View style={s.flex} />
                    {owned ? (
                      <View style={s.owned}><Icon name="check-circle" size={18} color={colors.success} /><Text style={s.ownedText}>OWNED</Text></View>
                    ) : (
                      <NeonButton testID={`store-buy-${p.id}`} variant="gold" label={canBuy ? price ?? "…" : "ANDROID"}
                        loading={busy === p.id} disabled={!canBuy || !price || !!busy} onPress={() => purchase(p)} />
                    )}
                  </Panel>
                </Animated.View>
              );
            })}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md },
  body: { flex: 1, flexDirection: "row", gap: spacing.xl, paddingTop: spacing.sm },
  sideCol: { width: 240, flexGrow: 0 },
  side: { gap: spacing.md },
  freeCard: { gap: spacing.xs, alignItems: "flex-start", borderColor: c.brandPrimary },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  cell: { width: 200 },
  card: { minHeight: 236, gap: spacing.xs, alignItems: "flex-start" },
  cardTitle: { fontFamily: fonts.display, fontSize: 18, color: c.onSurface, letterSpacing: 1.2 },
  coins: { fontFamily: fonts.displaySemi, fontSize: 16, color: c.gold },
  hint: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary, lineHeight: 17 },
  fine: { fontFamily: fonts.text, fontSize: 11, color: c.muted, lineHeight: 15 },
  msg: { fontFamily: fonts.displaySemi, fontSize: 14 },
  err: { color: c.error, fontFamily: fonts.text },
  badge: { position: "absolute", top: spacing.sm, right: spacing.sm, backgroundColor: c.gold, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  badgeText: { fontFamily: fonts.display, fontSize: 11, color: c.surface, letterSpacing: 1 },
  owned: { flexDirection: "row", alignItems: "center", gap: spacing.xs, minHeight: 44 },
  ownedText: { fontFamily: fonts.display, fontSize: 16, color: c.success, letterSpacing: 1 },
}));
