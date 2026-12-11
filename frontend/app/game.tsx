import * as Haptics from "expo-haptics";
import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, BackHandler, Text, View } from "react-native";

import { api, ApiError, getGameUrl, Profile } from "@/src/api";
import { useAuth } from "@/src/auth";
import { GameHandle, GameMsg, GameView } from "@/src/components/GameView";
import { NeonButton } from "@/src/components/ui";
import { adsAvailable, maybeShowInterstitial, showRewarded } from "@/src/monetization/ads";
import { watchForReward } from "@/src/monetization/rewards";
import { useDifficulty, useSetting } from "@/src/settings";
import { fonts, makeStyles, spacing } from "@/src/theme";

type Mode = "mission" | "arena";
type WithProfile = { profile: Profile };

const errorText = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

export default function Game() {
  const s = useStyles();
  const router = useRouter();
  const qc = useQueryClient();
  const params = useLocalSearchParams<{ stage?: string; mode?: string }>();
  const { user, setUser, refresh } = useAuth();
  const [sound] = useSetting("set_sound");
  const [music] = useSetting("set_music");
  const [haptics] = useSetting("set_haptics");
  const [leftHanded] = useSetting("set_lefthand");
  const [reduceFx] = useSetting("set_reducefx");
  const [difficulty] = useDifficulty();
  const game = useRef<GameHandle>(null);
  const [error, setError] = useState("");
  const gameConfig = useMemo(() => {
    try {
      return { url: getGameUrl(), error: "" };
    } catch (e) {
      return { url: null, error: errorText(e, "Backend URL configuration is invalid.") };
    }
  }, []);
  const displayError = error || gameConfig.error;
  const mode: Mode = params.mode === "arena" ? "arena" : "mission";
  const startStage = Math.max(1, Math.min(4, Number(params.stage) || 1));

  // Latest user/settings for the message handler without re-creating it on every render.
  const live = useRef({ user, sound, music, leftHanded, reduceFx, difficulty });
  useEffect(() => { live.current = { user, sound, music, leftHanded, reduceFx, difficulty }; }, [user, sound, music, leftHanded, reduceFx, difficulty]);

  const startRun = useCallback(async (runMode: Mode, st: number) => {
    const L = live.current;
    try {
      let runId: string;
      let stage = st;
      let bestWave = L.user?.best_wave ?? 0;
      if (runMode === "arena") {
        const r = await api<{ run_id: string; best_wave: number }>("/arena/start", { method: "POST" });
        runId = r.run_id; bestWave = r.best_wave;
      } else {
        try {
          runId = (await api<{ run_id: string }>("/runs/start", { method: "POST", body: { stage } })).run_id;
        } catch (e) {
          // a retry at a stage the server never unlocked (e.g. an unsaved checkpoint) falls back to the last unlocked stage
          if (!(e instanceof ApiError) || e.status !== 403) throw e;
          stage = Math.max(1, Math.min(stage, L.user?.unlocked_stage ?? 1));
          runId = (await api<{ run_id: string }>("/runs/start", { method: "POST", body: { stage } })).run_id;
        }
      }
      game.current?.post({
        type: "init", runId, mode: runMode, stage, balance: L.user?.coins ?? 0, bestWave,
        sound: L.sound, music: L.music, leftHanded: L.leftHanded, reduceFx: L.reduceFx, difficulty: L.difficulty,
        suit: L.user?.suit_palette ?? null, ads: adsAvailable(),
      });
    } catch (e) {
      setError(errorText(e, "Could not start the mission"));
    }
  }, []);

  const leaving = useRef(false);
  const exit = useCallback(async () => {
    if (leaving.current) return;
    leaving.current = true;
    await maybeShowInterstitial(!!live.current.user?.no_ads).catch(() => undefined);
    void refresh();
    void qc.invalidateQueries();
    if (router.canGoBack()) router.back();
    else router.replace("/home");
  }, [refresh, qc, router]);

  const relay = useCallback(async (m: GameMsg, path: string, body: unknown) => {
    try {
      const data = await api<WithProfile>(path, { method: "POST", body });
      setUser(data.profile);
      game.current?.post({ type: "result", reqId: m.reqId, ok: true, data });
    } catch (e) {
      game.current?.post({ type: "result", reqId: m.reqId, ok: false, status: e instanceof ApiError ? e.status : 0, error: errorText(e, "Request failed") });
    }
  }, [setUser]);

  const onMessage = useCallback(async (m: GameMsg) => {
    switch (m.type) {
      case "ready": void startRun(mode, startStage); break;
      case "replay": void startRun(m.mode === "arena" ? "arena" : "mission", Number(m.stage) || 1); break;
      case "exit": void exit(); break;
      case "ad": {
        const reply = (ok: boolean, data: unknown, error?: string) => game.current?.post({ type: "result", reqId: m.reqId, ok, data, error });
        if (m.placement === "revive") {
          const r = await showRewarded({ userId: live.current.user?.id ?? "", customData: "revive" });
          reply(true, { rewarded: r === "earned", reason: r });
        } else if (m.placement === "double") {
          const r = await watchForReward("double", String(m.runId ?? ""));
          if (r.ok) { setUser(r.profile); reply(true, { coins: r.coins, profile: r.profile }); }
          else reply(false, null, r.message);
        } else reply(false, null, "Unknown ad placement");
        break;
      }
      case "error": setError(String(m.message)); break;
      case "haptic":
        if (!haptics) return;
        if (m.kind === "success") void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        else if (m.kind === "damage") void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        else void Haptics.impactAsync(m.kind === "heavy" || m.kind === "special" ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light);
        break;
      case "report":
        await relay(m, `/runs/${m.runId}/report`, { stage: m.stage, result: m.result, defeated: m.defeated, stats: m.stats ?? {} });
        break;
      case "arena_finish":
        await relay(m, `/arena/${m.runId}/finish`, { waves: m.waves, kills: m.kills });
        break;
    }
  }, [startRun, mode, startStage, exit, haptics, relay, setUser]);

  useEffect(() => {
    const back = BackHandler.addEventListener("hardwareBackPress", () => { game.current?.post({ type: "back" }); return true; });
    const app = AppState.addEventListener("change", (st) => { if (st !== "active") game.current?.post({ type: "pause" }); });
    return () => { back.remove(); app.remove(); };
  }, []);

  return (
    <View style={s.root} testID="game-screen">
      {displayError ? (
        <View style={s.err} testID="game-error-overlay">
          <Text style={s.errTitle}>MISSION INTERRUPTED</Text>
          <Text style={s.errText} testID="game-error-text">{displayError}</Text>
          <View style={s.row}>
            <NeonButton testID="game-error-retry-button" label="RETRY" onPress={() => { setError(""); game.current?.reload(); }} />
            <NeonButton testID="game-error-back-button" label="MAIN MENU" variant="ghost" onPress={() => { void exit(); }} />
          </View>
        </View>
      ) : gameConfig.url ? (
        <GameView ref={game} uri={`${gameConfig.url}?v=3`} onMessage={onMessage} onLoadError={setError} />
      ) : null}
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
