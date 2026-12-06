import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, FlatList, RefreshControl, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api";
import { Icon, NeonButton, Panel, TopBar } from "@/src/components/ui";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

type Tx = { id: string; amount: number; reason: string; created_at: string };

export default function Wallet() {
  const s = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const q = useQuery({ queryKey: ["wallet"], queryFn: () => api<{ coins: number; transactions: Tx[] }>("/wallet") });

  return (
    <View style={[s.root, { paddingTop: insets.top + spacing.sm, paddingLeft: insets.left + spacing.xl, paddingRight: insets.right + spacing.xl }]}>
      <TopBar title="COIN WALLET" />
      <View style={s.body}>
        <Panel style={s.balance}>
          <Icon name="circle-multiple" size={56} color={colors.gold} />
          <Text style={s.label}>BALANCE</Text>
          <Text testID="wallet-balance-text" style={s.big}>{q.data ? q.data.coins.toLocaleString() : "—"}</Text>
          <Text style={s.hint}>Coins are earned in missions and verified by the game server. They are non-transferable in-game currency.</Text>
        </Panel>
        <View style={s.list}>
          <Text style={s.label}>TRANSACTION HISTORY</Text>
          {q.isLoading ? <ActivityIndicator color={colors.brandPrimary} /> : q.isError ? (
            <View style={s.empty}>
              <Text style={s.err}>Unable to load wallet data.</Text>
              <NeonButton testID="wallet-retry-button" label="RETRY" onPress={() => q.refetch()} />
            </View>
          ) : (
            <FlatList
              testID="wallet-transaction-list"
              data={q.data!.transactions}
              keyExtractor={(t) => t.id}
              contentContainerStyle={{ paddingBottom: insets.bottom + spacing.lg, gap: spacing.sm }}
              refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { void q.refetch(); }} tintColor={colors.brandPrimary} />}
              ListEmptyComponent={<View style={s.empty}><Icon name="safe" size={42} color={colors.muted} /><Text style={s.hint}>No transactions yet. Play Mission 01 to earn coins.</Text></View>}
              renderItem={({ item }) => (
                <View style={s.tx} testID={`wallet-tx-${item.id}`}>
                  <View style={s.txIcon}><Icon name="sword-cross" size={18} color={colors.brandPrimary} /></View>
                  <View style={s.flex}>
                    <Text style={s.txReason} numberOfLines={1}>{item.reason}</Text>
                    <Text style={s.hint}>{new Date(item.created_at).toLocaleString()}</Text>
                  </View>
                  <Text style={s.txAmt}>+{item.amount}</Text>
                </View>
              )}
            />
          )}
        </View>
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  body: { flex: 1, flexDirection: "row", gap: spacing.xl, paddingTop: spacing.sm },
  balance: { width: 260, alignItems: "flex-start", gap: spacing.xs, alignSelf: "flex-start", borderColor: c.gold },
  label: { fontFamily: fonts.text, fontSize: 12, color: c.muted, letterSpacing: 2, marginBottom: spacing.xs },
  big: { fontFamily: fonts.display, fontSize: 48, color: c.gold },
  hint: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary, lineHeight: 17 },
  list: { flex: 1 },
  empty: { alignItems: "center", gap: spacing.md, paddingTop: spacing.xl },
  err: { color: c.error, fontFamily: fonts.text },
  tx: { flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: c.surfaceSecondary, borderRadius: radius.sm, padding: spacing.md, borderWidth: 1, borderColor: c.border },
  txIcon: { width: 36, height: 36, borderRadius: radius.pill, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center" },
  flex: { flex: 1 },
  txReason: { fontFamily: fonts.displaySemi, fontSize: 16, color: c.onSurface },
  txAmt: { fontFamily: fonts.display, fontSize: 20, color: c.success },
}));
