import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, Rewards, Suit, SuitPalette } from "@/src/api";
import { useAuth } from "@/src/auth";
import { CoinBadge, Icon, NeonButton, Panel, TopBar } from "@/src/components/ui";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

/** A small code-drawn armour swatch so every suit is previewable without image assets. */
function SuitPreview({ p, size = 84 }: { p: SuitPalette; size?: number }) {
  const u = size / 84;
  const box = (x: number, y: number, w: number, h: number, bg: string, r = 4) => (
    <View style={{ position: "absolute", left: x * u, top: y * u, width: w * u, height: h * u, backgroundColor: bg, borderRadius: r * u, borderWidth: 1.5, borderColor: "#0a0d26" }} />
  );
  return (
    <View style={{ width: size, height: size * 1.25 }}>
      {box(12, 22, 60, 66, p.cape, 10)}
      {box(28, 4, 28, 26, p.armor, 12)}
      {box(32, 13, 20, 7, p.visor, 3)}
      {box(22, 30, 40, 40, p.armor, 8)}
      {box(36, 40, 12, 12, p.glow, 6)}
      {box(22, 66, 40, 6, p.trim, 2)}
      {box(10, 32, 12, 34, p.dark, 6)}
      {box(62, 32, 12, 34, p.dark, 6)}
      {box(26, 72, 13, 30, p.dark, 5)}
      {box(45, 72, 13, 30, p.dark, 5)}
      {box(24, 96, 17, 7, p.trim, 3)}
      {box(43, 96, 17, 7, p.trim, 3)}
    </View>
  );
}

export default function Armory() {
  const s = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, setUser } = useAuth();
  const qc = useQueryClient();
  const router = useRouter();
  const [msg, setMsg] = useState("");
  // Preview area shrinks on short screens so the whole card (and its button) stays visible.
  const { height } = useWindowDimensions();
  const stageH = Math.round(Math.max(64, Math.min(118, height - 240)));
  const q = useQuery({ queryKey: ["suits"], queryFn: () => api<{ equipped: string; suits: Suit[] }>("/suits") });

  const act = useMutation({
    mutationFn: ({ id, kind }: { id: string; kind: "buy" | "equip" }) => api<Partial<Rewards> & { profile: Rewards["profile"] }>(`/suits/${id}/${kind}`, { method: "POST" }),
    onSuccess: (r, v) => {
      setUser(r.profile);
      const ach = (r.new_achievements ?? []).map((a) => ` · Trophy: ${a.name} +${a.coins}`).join("");
      setMsg(v.kind === "buy" ? `Suit unlocked and equipped!${ach}` : "Suit equipped. Looking heroic!");
      void qc.invalidateQueries({ queryKey: ["suits"] });
      void qc.invalidateQueries({ queryKey: ["wallet"] });
    },
    onError: (e) => setMsg(e instanceof Error ? e.message : "Something went wrong"),
  });

  return (
    <View style={[s.root, { paddingTop: insets.top + spacing.sm, paddingLeft: insets.left + spacing.xl, paddingRight: insets.right + spacing.xl }]}>
      <TopBar title="ARMORY" right={user ? <CoinBadge coins={user.coins} testID="armory-coin-balance" /> : null} />
      <Text style={s.hint}>Suits are cosmetic only — every hero fights with the same power. Earn coins in missions, the arena and daily drops.</Text>
      {q.isLoading ? <ActivityIndicator color={colors.brandPrimary} style={s.flex} /> : q.isError ? (
        <View style={s.center}><Text style={s.err}>Unable to load the armory.</Text><NeonButton testID="armory-retry-button" label="RETRY" onPress={() => q.refetch()} /></View>
      ) : (
        <ScrollView horizontal style={s.flex} showsHorizontalScrollIndicator={false} contentContainerStyle={[s.row, { paddingBottom: insets.bottom + spacing.md }]}>
          {q.data!.suits.map((suit, i) => {
            const equipped = q.data!.equipped === suit.id;
            const affordable = (user?.coins ?? 0) >= suit.price;
            return (
              <Animated.View key={suit.id} entering={FadeInDown.delay(i * 70).duration(350)}>
                <Panel style={[s.card, equipped && s.equipped]} testID={`armory-suit-${suit.id}`}>
                  <View style={[s.stage, { height: stageH, backgroundColor: suit.palette.capeIn }]}><SuitPreview p={suit.palette} size={Math.min(84, (stageH - 6) / 1.25)} /></View>
                  <Text style={s.name} numberOfLines={1}>{suit.name.toUpperCase()}</Text>
                  <Text style={s.tag} numberOfLines={2}>{suit.tagline}</Text>
                  {equipped ? (
                    <View style={s.badge}><Icon name="check-circle" size={18} color={colors.success} /><Text style={s.badgeText}>EQUIPPED</Text></View>
                  ) : suit.owned ? (
                    <NeonButton testID={`armory-equip-${suit.id}`} label="EQUIP" onPress={() => act.mutate({ id: suit.id, kind: "equip" })} loading={act.isPending && act.variables?.id === suit.id} />
                  ) : suit.price === -2 ? (
                    <NeonButton testID={`armory-store-${suit.id}`} variant="gold" icon="cart" label="STORE" onPress={() => router.push("/store")} />
                  ) : suit.price < 0 ? (
                    <View style={s.badge}><Icon name="trophy" size={18} color={colors.gold} /><Text style={s.lockText} numberOfLines={2}>Trophy: {suit.unlock_name}</Text></View>
                  ) : (
                    <NeonButton testID={`armory-buy-${suit.id}`} variant="gold" icon="circle-multiple" label={`${suit.price}`} disabled={!affordable} onPress={() => act.mutate({ id: suit.id, kind: "buy" })} loading={act.isPending && act.variables?.id === suit.id} />
                  )}
                </Panel>
              </Animated.View>
            );
          })}
        </ScrollView>
      )}
      {!!msg && (
        <Pressable onPress={() => setMsg("")} style={[s.toast, { bottom: insets.bottom + spacing.md }]} testID="armory-message">
          <Text style={s.toastText}>{msg}</Text>
        </Pressable>
      )}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md },
  hint: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary, marginBottom: spacing.xs },
  err: { color: c.error, fontFamily: fonts.text },
  row: { gap: spacing.md, alignItems: "stretch" },
  card: { width: 176, gap: spacing.xs, alignItems: "center", flex: 1 },
  equipped: { borderColor: c.success, borderWidth: 2 },
  stage: { width: 140, height: 118, borderRadius: radius.md, alignItems: "center", justifyContent: "flex-end", overflow: "hidden", paddingBottom: 2 },
  name: { fontFamily: fonts.display, fontSize: 17, color: c.onSurface, letterSpacing: 1 },
  tag: { fontFamily: fonts.text, fontSize: 11, color: c.onSurfaceTertiary, textAlign: "center", lineHeight: 15, flex: 1 },
  badge: { flexDirection: "row", alignItems: "center", gap: spacing.xs, minHeight: 48 },
  badgeText: { fontFamily: fonts.display, fontSize: 16, color: c.success, letterSpacing: 1 },
  lockText: { fontFamily: fonts.text, fontSize: 11, color: c.gold, maxWidth: 130 },
  toast: { position: "absolute", alignSelf: "center", backgroundColor: c.glassStrong, borderColor: c.brandPrimary, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.xl, paddingVertical: spacing.sm },
  toastText: { fontFamily: fonts.displaySemi, fontSize: 15, color: c.onSurface },
}));
