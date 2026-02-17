import { ConvexReactClient } from "convex/react";
import { Stack } from "expo-router";
import { ConvexBetterAuthProvider } from "@convex-dev/better-auth/react";
import { authClient } from "@/lib/auth-client";
import { StatusBar } from "expo-status-bar";
import { Colors } from "@/lib/theme";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar as RNStatusBar, Platform } from "react-native";

const convex = new ConvexReactClient(process.env.EXPO_PUBLIC_CONVEX_URL!, {
    unsavedChangesWarning: false,
});

export default function RootLayout() {
    return (
        <SafeAreaProvider style={{ flex: 1, backgroundColor: Colors.bg }}>
            <ConvexBetterAuthProvider client={convex} authClient={authClient}>
                <>
                    <StatusBar style="light" translucent backgroundColor="transparent" />
                    {Platform.OS === "android" && (
                        <RNStatusBar
                            barStyle="light-content"
                            translucent
                            backgroundColor="transparent"
                        />
                    )}
                    <Stack
                        screenOptions={{
                            headerStyle: {
                                backgroundColor: Colors.bg,
                            },
                            headerTintColor: Colors.text,
                            headerTitleStyle: {
                                fontWeight: "bold",
                            },
                            headerShown: false,
                            headerBackTitle: "",
                            contentStyle: {
                                backgroundColor: Colors.bg,
                            },
                            animation: "fade",
                        }}
                    >
                        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
                        <Stack.Screen name="stream/[id]" options={{ headerShown: false }} />
                        <Stack.Screen name="creator/go-live" options={{ headerShown: false }} />
                        <Stack.Screen name="creator/sponsorships" options={{ headerShown: false }} />
                        <Stack.Screen name="creator/sponsor-request-detail" options={{ headerShown: false }} />
                        <Stack.Screen name="creator/earnings" options={{ headerShown: false }} />
                        <Stack.Screen name="creator/onboarding" options={{ headerShown: false }} />
                        <Stack.Screen name="creator/brand-eligibility" options={{ headerShown: false }} />
                        <Stack.Screen name="edit-profile" options={{ headerShown: false }} />
                        <Stack.Screen name="user/[id]" options={{ headerShown: false }} />
                        <Stack.Screen name="admin/dashboard" options={{ headerShown: false }} />
                        <Stack.Screen name="brand/dashboard" options={{ headerShown: false }} />
                        <Stack.Screen name="brand/browse" options={{ headerShown: false }} />
                        <Stack.Screen name="brand/discover" options={{ headerShown: false }} />
                        <Stack.Screen name="brand/promote/[id]" options={{ headerShown: false }} />
                        <Stack.Screen name="clip/[id]" options={{ headerShown: false }} />
                        <Stack.Screen name="legal/terms" options={{ headerShown: false }} />
                        <Stack.Screen name="legal/privacy" options={{ headerShown: false }} />
                        <Stack.Screen name="legal/community-guidelines" options={{ headerShown: false }} />
                    </Stack>
                </>
            </ConvexBetterAuthProvider>
        </SafeAreaProvider>
    );
}
