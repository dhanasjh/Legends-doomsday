import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Panel, TopBar } from "@/src/components/ui";
import { fonts, makeStyles, spacing } from "@/src/theme";

const SECTIONS: [string, string][] = [
  ["What we collect", "Your hero name, email address and a securely hashed password (we never store your password itself). We also store game progress: coins, XP, stars, suits, trophies and arena records."],
  ["Why", "Only to run your account and save your progress across devices. We do not sell data, show ads, use third-party trackers or share your data with advertisers."],
  ["No purchases, no chat", "LEGENDS: DOOMSDAY has no real-money purchases, loot boxes, chat or public profiles. Coins are in-game only, earned by playing, and cannot be bought or transferred."],
  ["Fair play", "Daily supply drops never punish missed days, and there are no countdown timers designed to pressure you into playing."],
  ["Your control", "You can delete your account at any time in Settings → Delete my account. Deletion immediately and permanently removes your profile, progress and history from our servers."],
  ["Parents & guardians", "The game contains non-graphic, cartoon sci-fi combat. If you believe a child has created an account without permission, you can delete it from Settings or contact the developer through the store listing."],
];

export default function Privacy() {
  const s = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.root, { paddingTop: insets.top + spacing.sm, paddingLeft: insets.left + spacing.xl, paddingRight: insets.right + spacing.xl }]}>
      <TopBar title="PRIVACY & FAIR PLAY" />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl }}>
        <Panel style={s.panel} testID="privacy-panel">
          {SECTIONS.map(([h, b]) => (
            <View key={h} style={s.section}>
              <Text style={s.h}>{h.toUpperCase()}</Text>
              <Text style={s.b}>{b}</Text>
            </View>
          ))}
        </Panel>
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  panel: { gap: spacing.lg },
  section: { gap: spacing.xs },
  h: { fontFamily: fonts.display, fontSize: 18, color: c.brandPrimary, letterSpacing: 1.5 },
  b: { fontFamily: fonts.text, fontSize: 14, color: c.onSurfaceSecondary, lineHeight: 21 },
}));
