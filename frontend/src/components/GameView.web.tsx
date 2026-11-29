import { createElement, forwardRef, useEffect, useImperativeHandle, useRef } from "react";

import type { GameHandle, GameMsg } from "./GameView";

type Props = { uri: string; onMessage: (m: GameMsg) => void; onLoadError: (e: string) => void };

/** Web preview host: same game module inside an iframe. */
export const GameView = forwardRef<GameHandle, Props>(function GameView({ uri, onMessage, onLoadError }, ref) {
  const frame = useRef<any>(null);
  const cb = useRef(onMessage);
  cb.current = onMessage;
  useImperativeHandle(ref, () => ({
    post: (m) => frame.current?.contentWindow?.postMessage(JSON.stringify({ ...m, __ld: 1 }), "*"),
    reload: () => { if (frame.current) frame.current.src = uri; },
  }));
  useEffect(() => {
    const h = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      try { const d = typeof e.data === "string" ? JSON.parse(e.data) : e.data; if (d?.__ld) cb.current(d); } catch { /* ignore */ }
    };
    window.addEventListener("message", h);
    return () => window.removeEventListener("message", h);
  }, []);
  return createElement("iframe", {
    ref: frame, src: uri, "data-testid": "game-webview", allow: "autoplay; fullscreen",
    onError: () => onLoadError("Failed to load game"),
    style: { border: 0, width: "100%", height: "100%", display: "block", background: "#0D0614" },
  });
});

export type { GameHandle, GameMsg };
