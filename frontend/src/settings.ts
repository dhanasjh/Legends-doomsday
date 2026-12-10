import { useCallback, useEffect, useState } from "react";

import { storage } from "@/src/utils/storage";

export type BoolSetting = "set_sound" | "set_music" | "set_haptics" | "set_lefthand" | "set_reducefx";
export type Difficulty = "easy" | "normal" | "hard";

const DEFAULTS: Record<BoolSetting, boolean> = {
  set_sound: true, set_music: true, set_haptics: true, set_lefthand: false, set_reducefx: false,
};

export function useSetting(key: BoolSetting, fallback = DEFAULTS[key]) {
  const [value, setValue] = useState(fallback);
  useEffect(() => { storage.getItem(key, fallback).then((v) => setValue(typeof v === "boolean" ? v : fallback)); }, [key, fallback]);
  const update = useCallback((v: boolean) => { setValue(v); storage.setItem(key, v); }, [key]);
  return [value, update] as const;
}

export function useDifficulty() {
  const [value, setValue] = useState<Difficulty>("normal");
  useEffect(() => {
    storage.getItem<string>("set_difficulty", "normal").then((v) => {
      if (v === "easy" || v === "normal" || v === "hard") setValue(v);
    });
  }, []);
  const update = useCallback((v: Difficulty) => { setValue(v); storage.setItem("set_difficulty", v); }, []);
  return [value, update] as const;
}
