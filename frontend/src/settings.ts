import { useCallback, useEffect, useState } from "react";

import { storage } from "@/src/utils/storage";

export function useSetting(key: "set_sound" | "set_haptics", fallback = true) {
  const [value, setValue] = useState(fallback);
  useEffect(() => { storage.getItem(key, fallback).then((v) => setValue(v !== false)); }, [key, fallback]);
  const update = useCallback((v: boolean) => { setValue(v); storage.setItem(key, v); }, [key]);
  return [value, update] as const;
}
