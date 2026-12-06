import { forwardRef, useImperativeHandle, useRef } from "react";
import { StyleSheet } from "react-native";
import { WebView } from "react-native-webview";

import { colors } from "@/src/theme";

export type GameMsg = { type: string; [k: string]: any };
export type GameHandle = { post: (m: GameMsg) => void; reload: () => void };
type Props = { uri: string; onMessage: (m: GameMsg) => void; onLoadError: (e: string) => void };

/** Native host: Phaser game inside a WebView. Messages go in via injectJavaScript, out via postMessage. */
export const GameView = forwardRef<GameHandle, Props>(function GameView({ uri, onMessage, onLoadError }, ref) {
  const wv = useRef<WebView<unknown>>(null);
  useImperativeHandle(ref, () => ({
    post: (m) => wv.current?.injectJavaScript(`window.__ldRecv && window.__ldRecv(${JSON.stringify({ ...m, __ld: 1 })});true;`),
    reload: () => wv.current?.reload(),
  }));
  return (
    <WebView<unknown>
      ref={wv}
      testID="game-webview"
      source={{ uri }}
      style={styles.wv}
      originWhitelist={["*"]}
      javaScriptEnabled
      domStorageEnabled
      scrollEnabled={false}
      bounces={false}
      overScrollMode="never"
      setBuiltInZoomControls={false}
      setDisplayZoomControls={false}
      mediaPlaybackRequiresUserAction={false}
      allowsInlineMediaPlayback
      androidLayerType="hardware"
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}
      onMessage={(e) => { try { const d = JSON.parse(e.nativeEvent.data); if (d?.__ld) onMessage(d); } catch { /* ignore non-game messages */ } }}
      onError={(e) => onLoadError(e.nativeEvent.description || "Failed to load game")}
      onHttpError={(e) => onLoadError(`Game server error ${e.nativeEvent.statusCode}`)}
      onRenderProcessGone={() => wv.current?.reload()}
    />
  );
});

const styles = StyleSheet.create({ wv: { flex: 1, backgroundColor: colors.surface } });
