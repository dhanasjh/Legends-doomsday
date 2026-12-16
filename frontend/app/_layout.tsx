import { QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { Stack, useRouter, useSegments } from "expo-router";
import * as ScreenOrientation from "expo-screen-orientation";
import { StatusBar } from "expo-status-bar";
import { NavigationBar } from "expo-navigation-bar";
import { useEffect } from "react";
import { AppState, LogBox, Platform, StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";

import { warmUpServer } from "@/src/api";
import { AuthProvider, useAuth } from "@/src/auth";
import { initAds } from "@/src/monetization/ads";
import { initStore } from "@/src/monetization/iap";
import { ErrorBoundary } from "@/src/components/error-boundary";
import { queryClient } from "@/src/query-client";
import { colors } from "@/src/theme";

LogBox.ignoreAllLogs(true);

function AuthGate() {
  const { user, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  // Once signed in: ad consent + SDK init, and finish any purchase left unverified last session.
  const signedIn = !!user;
  useEffect(() => {
    if (!signedIn || Platform.OS === "web") return;
    void initAds();
    void initStore();
  }, [signedIn]);
  useEffect(() => {
    const first = segments[0] as string | undefined;
    if (!loading && !user && first && first !== "login") router.replace("/login");
  }, [user, loading, segments, router]);
  return null;
}

export default function RootLayout() {
  const [loaded] = useFonts({
    Rajdhani: require("../assets/fonts/Rajdhani-Bold.ttf"),
    "Rajdhani-SemiBold": require("../assets/fonts/Rajdhani-SemiBold.ttf"),
    Chivo: require("../assets/fonts/Chivo.ttf"),
  });

  useEffect(() => {
    warmUpServer();
    if (Platform.OS !== "web") ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
    if (Platform.OS !== "android") return;
    // Full-screen game: keep the system navigation bar hidden (a swipe from the edge shows it briefly),
    // and hide it again whenever the app comes back to the foreground.
    NavigationBar.setHidden(true);
    const sub = AppState.addEventListener("change", (st) => {
      if (st === "active") { NavigationBar.setHidden(true); warmUpServer(); }
    });
    return () => sub.remove();
  }, []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <KeyboardProvider>
            <AuthProvider>
              <StatusBar style="light" hidden />
              {Platform.OS === "android" && <NavigationBar hidden style="light" />}
              {loaded && <AuthGate />}
              {loaded ? (
                <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface }, animation: "fade" }} />
              ) : (
                <View style={styles.root} />
              )}
            </AuthProvider>
          </KeyboardProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: colors.surface } });
