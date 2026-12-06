import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, BackHandler, Text, View } from "react-native";

import { api, ApiError, GAME_URL, Profile } from "@/src/api";
import { useAuth } from "@/src/auth";
import { GameHandle, GameMsg, GameView } from "@/src/components/GameView";
import { NeonButton } from "@/src/components/ui";
import { useSetting } from "@/src/settings";
import { fonts, makeStyles, spacing } from "@/src/theme";

type ReportRes = { coins_earned: number; xp_earned: number; profile: Profile };

export default function Game() {
  const s = useStyles();
  const router = useRouter();
  const { stage } = useLocalSearchParams<{ stage?: string }>();
  const { user, setUser, refresh } = useAuth();
  const [sound] = useSetting("set_sound");
  const [haptics] = useSetting("set_haptics");
  const game = useRef<GameHandle>(null);
  const [error, setError] = useState("");
  const startStage = Math.max(1, Math.min(4, Number(stage) || 1));

  const startRun = useCallback(async (st: number) => {
    try {
      const r = await api<{ run_id: string }>("/runs/start", { method: "POST", body: { stage: st } });
      game.current?.post({ type: "init", runId: r.run_id, stage: st, balance: user?.coins ?? 0, sound });
    } catch (e: any) {
      setError(e.message ?? "Could not start mission");
    }
  }, [user, sound]);

  const exit = useCallback(() => {
    void refresh();
    if (router.canGoBack()) router.back();
    else router.replace("/home");
  }, [refresh, router]);

  const onMessage = useCallback(async (m: GameMsg) => {
    switch (m.type) {
      case "ready": startRun(startStage); break;
      case "replay": startRun(1); break;
      case "exit": exit(); break;
      case "error": setError(String(m.message)); break;
      case "haptic":
        if (!haptics) return;
        if (m.kind === "success") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        else if (m.kind === "damage") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        else Haptics.impactAsync(m.kind === "heavy" || m.kind === "special" ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light);
        break;
      case "report":
        try {
          const data = await api<ReportRes>(`/runs/${m.runId}/report`, { method: "POST", body: { stage: m.stage, result: m.result, defeated: m.defeated } });
          setUser(data.profile);
          game.current?.post({ type: "result", reqId: m.reqId, ok: true, data });
        } catch (e: any) {
          game.current?.post({ type: "result", reqId: m.reqId, ok: false, status: e instanceof ApiError ? e.status : 0, error: e.message });
        }
        break;
    }
  }, [startRun, startStage, exit, haptics, setUser]);

  useEffect(() => {
    const back = BackHandler.addEventListener("hardwareBackPress", () => { game.current?.post({ type: "back" }); return true; });
    const app = AppState.addEventListener("change", (st) => { if (st !== "active") game.current?.post({ type: "pause" }); });
    return () => { back.remove(); app.remove(); };
  }, []);

  return (
    <View style={s.root} testID="game-screen">
      {error ? (
        <View style={s.err} testID="game-error-overlay">
          <Text style={s.errTitle}>MISSION INTERRUPTED</Text>
          <Text style={s.errText} testID="game-error-text">{error}</Text>
          <View style={s.row}>
            <NeonButton testID="game-error-retry-button" label="RETRY" onPress={() => { setError(""); game.current?.reload(); }} />
            <NeonButton testID="game-error-back-button" label="MAIN MENU" variant="ghost" onPress={exit} />
          </View>
        </View>
      ) : (
        <GameView ref={game} uri={`${GAME_URL}?v=1`} onMessage={onMessage} onLoadError={setError} />
      )}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  err: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md, padding: spacing.xl },
  errTitle: { fontFamily: fonts.display, fontSize: 32, color: c.error, letterSpacing: 2 },
  errText: { fontFamily: fonts.text, fontSize: 14, color: c.onSurfaceSecondary, textAlign: "center" },
  row: { flexDirection: "row", gap: spacing.md },
}));
