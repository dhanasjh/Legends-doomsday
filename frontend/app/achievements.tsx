import MaterialDesignIcons from "@react-native-vector-icons/material-design-icons";
import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, FlatList, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Achievement, api, totalStars } from "@/src/api";
import { useAuth } from "@/src/auth";
import { Bar, Icon, NeonButton, TopBar } from "@/src/components/ui";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

type IconName = React.ComponentProps<typeof MaterialDesignIcons>["name"];

export default function Achievements() {
  const s = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const q = useQuery({ queryKey: ["achievements", user?.achievements?.length], queryFn: () => api<{ achievements: Achievement[] }>("/achievements") });
  const list = q.data?.achievements ?? [];
  const earned = list.filter((a) => a.earned).length;

  return (
    <View style={[s.root, { paddingTop: insets.top + spacing.sm, paddingLeft: insets.left + spacing.xl, paddingRight: insets.right + spacing.xl }]}>
      <TopBar title="TROPHIES" right={<Text testID="achievements-count" style={s.count}>{earned}/{list.length || 12}</Text>} />
      <View style={s.stats}>
        <Stat icon="star" label="STARS" value={`${totalStars(user)}/12`} />
        <Stat icon="skull-crossbones" label="INVADERS DEFEATED" value={`${user?.kills_total ?? 0}`} />
        <Stat icon="shield-sword" label="BEST ARENA WAVE" value={`${user?.best_wave ?? 0}`} />
        <Stat icon="controller-classic" label="MISSIONS PLAYED" value={`${user?.runs_played ?? 0}`} />
      </View>
      {list.length > 0 && <View style={s.progress}><Bar value={earned / list.length} color={colors.gold} height={6} /></View>}
      {q.isLoading ? <ActivityIndicator color={colors.brandPrimary} /> : q.isError ? (
        <View style={s.center}><Text style={s.err}>Unable to load trophies.</Text><NeonButton testID="achievements-retry-button" label="RETRY" onPress={() => q.refetch()} /></View>
      ) : (
        <FlatList
          data={list}
          numColumns={2}
          keyExtractor={(a) => a.id}
          columnWrapperStyle={s.colWrap}
          contentContainerStyle={{ gap: spacing.sm, paddingBottom: insets.bottom + spacing.lg }}
          renderItem={({ item }) => (
            <View style={[s.item, item.earned ? s.itemOn : s.itemOff]} testID={`achievement-${item.id}`}>
              <View style={[s.icon, item.earned && { backgroundColor: colors.gold }]}>
                <Icon name={(item.earned ? item.icon : "lock") as IconName} size={22} color={item.earned ? colors.onBrandSecondary : colors.muted} />
              </View>
              <View style={s.flex}>
                <Text style={s.name}>{item.name}</Text>
                <Text style={s.desc} numberOfLines={2}>{item.desc}</Text>
              </View>
              <Text style={[s.reward, item.earned && { color: colors.success }]}>{item.earned ? "✓" : `+${item.coins}`}</Text>
            </View>
          )}
        />
      )}
    </View>
  );
}

function Stat({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  const s = useStyles();
  const { colors } = useTheme();
  return (
    <View style={s.stat}>
      <Icon name={icon} size={20} color={colors.brandPrimary} />
      <View>
        <Text style={s.statValue}>{value}</Text>
        <Text style={s.statLabel}>{label}</Text>
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  flex: { flex: 1 },
  center: { alignItems: "center", gap: spacing.md, paddingTop: spacing.xl },
  err: { color: c.error, fontFamily: fonts.text },
  count: { fontFamily: fonts.display, fontSize: 22, color: c.gold },
  stats: { flexDirection: "row", gap: spacing.md, flexWrap: "wrap" },
  stat: { flex: 1, minWidth: 150, flexDirection: "row", alignItems: "center", gap: spacing.sm, backgroundColor: c.glass, borderRadius: radius.sm, padding: spacing.sm, borderWidth: 1, borderColor: c.border },
  statValue: { fontFamily: fonts.display, fontSize: 20, color: c.onSurface },
  statLabel: { fontFamily: fonts.text, fontSize: 10, color: c.muted, letterSpacing: 1 },
  progress: { marginVertical: spacing.sm, flexDirection: "row" },
  colWrap: { gap: spacing.sm },
  item: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.md, borderRadius: radius.sm, padding: spacing.md, borderWidth: 1 },
  itemOn: { backgroundColor: c.surfaceTertiary, borderColor: c.gold },
  itemOff: { backgroundColor: c.surfaceSecondary, borderColor: c.border },
  icon: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center" },
  name: { fontFamily: fonts.display, fontSize: 17, color: c.onSurface },
  desc: { fontFamily: fonts.text, fontSize: 11, color: c.onSurfaceTertiary, lineHeight: 15 },
  reward: { fontFamily: fonts.display, fontSize: 18, color: c.gold },
}));
