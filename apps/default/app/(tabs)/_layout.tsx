import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useConvexAuth } from "convex/react";
import { View, StyleSheet, Platform } from "react-native";
import { Colors } from "@/lib/theme";

export default function TabsLayout() {
  const { isAuthenticated } = useConvexAuth();
  const user = useQuery(api.users.getMe, isAuthenticated ? {} : "skip");
  const unreadCount = useQuery(api.notifications.getUnreadCount, isAuthenticated ? {} : "skip");

  const isAdmin = user?.role === "admin";

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: {
          backgroundColor: Colors.bg,
        },
        tabBarStyle: {
          backgroundColor: Colors.bg + "F2",
          borderTopColor: Colors.borderHolo,
          borderTopWidth: 1,
          height: Platform.OS === "ios" ? 88 : 68,
          paddingBottom: Platform.OS === "ios" ? 30 : 10,
          paddingTop: 10,
          ...(Platform.OS === "web"
            ? { backdropFilter: "blur(24px)" as unknown as string }
            : {}),
        },
        tabBarActiveTintColor: Colors.cyan,
        tabBarInactiveTintColor: Colors.textDim,
        tabBarLabelStyle: {
          fontSize: 9,
          fontWeight: "800",
          letterSpacing: 1,
          marginTop: 3,
        },
        tabBarIconStyle: {
          marginBottom: -2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "HOME",
          tabBarIcon: ({ color, focused }) => (
            <View style={styles.iconContainer}>
              {focused && <View style={styles.activeGlow} />}
              <Ionicons name={focused ? "home" : "home-outline"} size={21} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="browse"
        options={{
          title: "BROWSE",
          tabBarIcon: ({ color, focused }) => (
            <View style={styles.iconContainer}>
              {focused && <View style={styles.activeGlow} />}
              <Ionicons name={focused ? "compass" : "compass-outline"} size={21} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="brands"
        options={{
          title: "BRANDS",
          tabBarIcon: ({ color, focused }) => (
            <View style={styles.iconContainer}>
              {focused && <View style={[styles.activeGlow, { backgroundColor: "rgba(255,183,3,0.08)", borderColor: "rgba(255,183,3,0.12)" }]} />}
              <Ionicons name={focused ? "briefcase" : "briefcase-outline"} size={21} color={focused ? Colors.accent : color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          title: "ALERTS",
          tabBarBadge: unreadCount && unreadCount > 0 ? unreadCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: Colors.primary,
            color: "#fff",
            fontSize: 8,
            fontWeight: "900",
            minWidth: 16,
            height: 16,
            lineHeight: 16,
            borderRadius: 8,
          },
          tabBarIcon: ({ color, focused }) => (
            <View style={styles.iconContainer}>
              {focused && <View style={styles.activeGlow} />}
              <Ionicons
                name={focused ? "notifications" : "notifications-outline"}
                size={21}
                color={color}
              />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "PROFILE",
          tabBarIcon: ({ color, focused }) => (
            <View style={styles.iconContainer}>
              {focused && <View style={styles.activeGlow} />}
              <Ionicons name={focused ? "person" : "person-outline"} size={21} color={color} />
            </View>
          ),
        }}
      />
      {/* Hidden tabs */}
      <Tabs.Screen
        name="search"
        options={{ href: null }}
      />
      <Tabs.Screen
        name="admin"
        options={{
          href: isAdmin ? "/(tabs)/admin" : null,
          title: "ADMIN",
          tabBarIcon: ({ color, focused }) => (
            <View style={styles.iconContainer}>
              {focused && <View style={styles.activeGlow} />}
              <Ionicons name={focused ? "shield" : "shield-outline"} size={21} color={color} />
            </View>
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconContainer: {
    alignItems: "center",
    justifyContent: "center",
    width: 44,
    height: 28,
    position: "relative",
  },
  activeGlow: {
    position: "absolute",
    width: 44,
    height: 28,
    borderRadius: 6,
    backgroundColor: "rgba(0, 229, 255, 0.06)",
    borderWidth: 1,
    borderColor: "rgba(0, 229, 255, 0.08)",
  },
});
