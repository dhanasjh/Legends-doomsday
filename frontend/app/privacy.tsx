import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Panel, TopBar } from "@/src/components/ui";
import { fonts, makeStyles, spacing } from "@/src/theme";

const SECTIONS: [string, string][] = [
  ["What we collect", "Your hero name, email address and a securely hashed password (we never store your password itself). We also store game progress (coins, XP, stars, suits, trophies, arena records), Google Play purchase records so we can deliver what you buy, and rewarded-video completions."],
  ["Ads", "The game shows Google AdMob ads: optional rewarded videos and occasional ads between missions. AdMob may use your device's advertising ID; where required we ask for consent first. Buying Remove Ads turns off the between-mission ads."],
  ["Purchases", "Optional in-app purchases (coin packs, suits, Remove Ads) are paid through Google Play. We never see your card details. Coins cannot be transferred or cashed out."],
  ["Why", "Only to run your account, save your progress across devices, deliver purchases and rewards, and prevent cheating. We do not sell your personal data."],
  ["Your control", "You can delete your account at any time in Settings → Delete my account. Deletion immediately and permanently removes your profile, progress, purchase and reward records from our servers."],
  ["Parents & guardians", "The game contains non-graphic, cartoon sci-fi combat and is not directed at children under 13. If you believe a child has created an account, you can delete it from Settings or contact the developer through the store listing."],
  ["Full policy", "legends-doomsday-api.onrender.com/legal/privacy.html"],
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
