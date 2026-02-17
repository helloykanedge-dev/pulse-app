import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { authClient } from "@/lib/auth-client";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Colors } from "@/lib/theme";
import { ScreenHeader } from "@/components/ScreenHeader";

type Tab = "all" | "pending" | "active" | "countered";

const STATUS_CONFIG: Record<string, { color: string; bg: string; label: string; icon: string }> = {
  pending: { color: Colors.accent, bg: "rgba(255,183,3,0.12)", label: "Pending", icon: "time-outline" },
  approved: { color: Colors.green, bg: "rgba(52,199,89,0.12)", label: "Approved", icon: "checkmark-circle" },
  active: { color: Colors.green, bg: "rgba(52,199,89,0.2)", label: "Live on Stream", icon: "radio" },
  countered: { color: Colors.blue, bg: "rgba(0,122,255,0.12)", label: "Counter Offer", icon: "swap-horizontal" },
  declined: { color: Colors.red, bg: "rgba(255,59,48,0.12)", label: "Declined", icon: "close-circle" },
  completed: { color: "#888", bg: "rgba(255,255,255,0.06)", label: "Completed", icon: "checkmark-done" },
};

const PLACEMENT_LABELS: Record<string, string> = {
  overlay_label: "On-Screen Overlay",
  overlay: "On-Screen Overlay",
  pinned_chat: "Pinned Chat",
  pinned: "Pinned Chat",
  shoutout: "Shoutout",
};

export default function BrandDashboard() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<Tab>("all");
  const sponsorships = useQuery(api.sponsorships.listForBrand) ?? [];
  const acceptCounter = useMutation(api.sponsorships.brandAcceptCounter);

  const handleSignOut = async () => {
    try {
      await authClient.signOut();
      router.replace("/(auth)/sign-in");
    } catch (error) {
      console.error("Sign out error:", error);
    }
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const filtered = sponsorships.filter((s: any) => {
    if (activeTab === "all") return true;
    if (activeTab === "pending") return s.status === "pending";
    if (activeTab === "active") return s.status === "approved" || s.status === "active" || s.status === "completed";
    if (activeTab === "countered") return s.status === "countered";
    return true;
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleAcceptCounter = async (id: any) => {
    try {
      await acceptCounter({ sponsorshipId: id });
    } catch (e) {
      console.error("Accept counter error:", e);
    }
  };

  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: "all", label: "All", count: sponsorships.length },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    { key: "pending", label: "Pending", count: sponsorships.filter((s: any) => s.status === "pending").length },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    { key: "countered", label: "Countered", count: sponsorships.filter((s: any) => s.status === "countered").length },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    { key: "active", label: "Active", count: sponsorships.filter((s: any) => ["approved", "active", "completed"].includes(s.status)).length },
  ];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const renderItem = ({ item }: { item: any }) => {
    const statusCfg = STATUS_CONFIG[item.status] ?? STATUS_CONFIG.pending;
    const isCountered = item.status === "countered";

    return (
      <View style={styles.card}>
        {/* Status strip */}
        <View style={[styles.statusStrip, { backgroundColor: statusCfg.bg }]}>
          <Ionicons name={statusCfg.icon as keyof typeof Ionicons.glyphMap} size={14} color={statusCfg.color} />
          <Text style={[styles.statusLabel, { color: statusCfg.color }]}>{statusCfg.label}</Text>
          {(item.status === "approved" || item.status === "active") && (
            <View style={styles.liveIndicator}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>Will show on next stream</Text>
            </View>
          )}
        </View>

        {/* Creator + offer */}
        <View style={styles.cardBody}>
          <View style={styles.creatorRow}>
            <View style={styles.avatarPlaceholder}>
              <Ionicons name="person" size={18} color={Colors.muted} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.creatorName}>Creator</Text>
              <Text style={styles.placementType}>
                {PLACEMENT_LABELS[item.promotionType] ?? item.promotionType ?? "—"}
              </Text>
            </View>
            <View style={styles.amountBadge}>
              <Text style={styles.amountText}>
                ${((item.offerAmount ?? 0) / 100).toFixed(0)}
              </Text>
            </View>
          </View>

          {/* Promo message */}
          {item.promotionMessage ? (
            <Text style={styles.promoMessage} numberOfLines={2}>
              {item.promotionMessage}
            </Text>
          ) : null}

          {/* Link */}
          {item.link ? (
            <View style={styles.linkRow}>
              <Ionicons name="link-outline" size={14} color={Colors.blue} />
              <Text style={styles.linkText} numberOfLines={1}>{item.link}</Text>
            </View>
          ) : null}

          {/* Duration */}
          {item.durationMinutes ? (
            <View style={styles.detailChip}>
              <Ionicons name="timer-outline" size={13} color={Colors.muted} />
              <Text style={styles.detailChipText}>{item.durationMinutes} min</Text>
            </View>
          ) : null}

          {/* Counter offer details */}
          {isCountered && (
            <View style={styles.counterBox}>
              <Text style={styles.counterTitle}>Creator's Counter Offer</Text>
              {item.counterOfferAmount != null && (
                <Text style={styles.counterDetail}>
                  💰 Amount: ${((item.counterOfferAmount ?? 0) / 100).toFixed(0)}
                </Text>
              )}
              {item.counterOfferDuration != null && (
                <Text style={styles.counterDetail}>
                  ⏱ Duration: {item.counterOfferDuration} min
                </Text>
              )}
              {item.counterOfferMessage && (
                <Text style={styles.counterMessage}>"{item.counterOfferMessage}"</Text>
              )}

              <View style={styles.counterActions}>
                <TouchableOpacity
                  style={styles.acceptCounterBtn}
                  onPress={() => handleAcceptCounter(item._id)}
                  activeOpacity={0.7}
                >
                  <Ionicons name="checkmark" size={16} color="#fff" />
                  <Text style={styles.acceptCounterText}>Accept Counter</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.declineCounterBtn}
                  activeOpacity={0.7}
                >
                  <Ionicons name="close" size={16} color="#fff" />
                  <Text style={styles.declineCounterText}>Decline</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Active/Approved — info text */}
          {(item.status === "approved" || item.status === "active") && (
            <View style={styles.activeBanner}>
              <Ionicons name="checkmark-circle" size={16} color={Colors.green} />
              <Text style={styles.activeBannerText}>
                Your promotion is approved and will display automatically when the creator goes live.
              </Text>
            </View>
          )}
        </View>

        {/* Date */}
        <View style={styles.cardFooter}>
          <Text style={styles.dateText}>
            {item._creationTime ? new Date(item._creationTime).toLocaleDateString() : ""}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <ScreenHeader
        title="Brand Dashboard"
        onBack={() => router.back()}
        actions={[
          {
            icon: "log-out-outline",
            color: Colors.primary,
            onPress: handleSignOut,
          },
        ]}
      />

      {/* Tabs */}
      <View style={styles.tabRow}>
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.tab, isActive && styles.tabActive]}
              onPress={() => setActiveTab(tab.key)}
              activeOpacity={0.7}
            >
              <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>
                {tab.label}
              </Text>
              {tab.count > 0 && (
                <View style={[styles.tabBadge, isActive && styles.tabBadgeActive]}>
                  <Text style={styles.tabBadgeText}>{tab.count}</Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* List */}
      {sponsorships === undefined ? (
        <View style={styles.centerEmpty}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.centerEmpty}>
          <Ionicons name="megaphone-outline" size={48} color={Colors.muted} />
          <Text style={styles.emptyTitle}>No Promotions Yet</Text>
          <Text style={styles.emptySubtext}>
            Find creators and submit your first promotion request.
          </Text>
          <TouchableOpacity
            style={styles.findCreatorsBtn}
            onPress={() => router.push("/brand/browse")}
            activeOpacity={0.7}
          >
            <Ionicons name="search" size={18} color="#fff" />
            <Text style={styles.findCreatorsBtnText}>Find Creators</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={filtered}
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          keyExtractor={(item: any) => item._id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#1a1a1e",
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 17, fontWeight: "700", color: Colors.text },
  signOutBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },

  // Tabs
  tabRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  tab: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.04)",
    gap: 6,
  },
  tabActive: {
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  tabLabel: { fontSize: 13, color: Colors.muted, fontWeight: "500" },
  tabLabelActive: { color: Colors.text, fontWeight: "600" },
  tabBadge: {
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 1,
    minWidth: 18,
    alignItems: "center",
  },
  tabBadgeActive: { backgroundColor: Colors.primary },
  tabBadgeText: { color: "#fff", fontSize: 11, fontWeight: "700" },

  // List
  listContent: { paddingHorizontal: 16, paddingBottom: 40, gap: 12 },

  // Card
  card: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  statusStrip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 6,
  },
  statusLabel: { fontSize: 12, fontWeight: "700" },
  liveIndicator: {
    flexDirection: "row",
    alignItems: "center",
    marginLeft: "auto",
    gap: 4,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.green,
  },
  liveText: { fontSize: 10, color: Colors.green, fontWeight: "600" },

  cardBody: { padding: 14, gap: 10 },

  creatorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  avatarPlaceholder: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  creatorName: { fontSize: 15, fontWeight: "700", color: Colors.text },
  placementType: { fontSize: 12, color: Colors.muted, marginTop: 1 },
  amountBadge: {
    backgroundColor: "rgba(255,183,3,0.12)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  amountText: { fontSize: 16, fontWeight: "800", color: Colors.accent },

  promoMessage: { fontSize: 13, color: "#aaa", lineHeight: 18 },

  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  linkText: { fontSize: 12, color: Colors.blue, flex: 1 },

  detailChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
    backgroundColor: "rgba(255,255,255,0.04)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  detailChipText: { fontSize: 12, color: Colors.muted },

  // Counter offer
  counterBox: {
    backgroundColor: "rgba(0,122,255,0.08)",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(0,122,255,0.15)",
    gap: 6,
  },
  counterTitle: { fontSize: 13, fontWeight: "700", color: Colors.blue },
  counterDetail: { fontSize: 13, color: Colors.text },
  counterMessage: { fontSize: 13, color: "#aaa", fontStyle: "italic" },
  counterActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 8,
  },
  acceptCounterBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.green,
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  acceptCounterText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  declineCounterBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,59,48,0.8)",
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  declineCounterText: { color: "#fff", fontSize: 13, fontWeight: "700" },

  // Active banner
  activeBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(52,199,89,0.08)",
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(52,199,89,0.15)",
  },
  activeBannerText: { flex: 1, fontSize: 12, color: Colors.green, lineHeight: 17 },

  cardFooter: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.04)",
  },
  dateText: { fontSize: 11, color: Colors.muted },

  // Empty
  centerEmpty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 40,
    gap: 12,
  },
  emptyTitle: { fontSize: 18, fontWeight: "700", color: Colors.text },
  emptySubtext: { fontSize: 14, color: Colors.muted, textAlign: "center" },
  findCreatorsBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
    gap: 8,
    marginTop: 8,
  },
  findCreatorsBtnText: { color: "#fff", fontSize: 15, fontWeight: "700" },
});
