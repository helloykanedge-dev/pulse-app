import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Platform,
  Image,
  ActivityIndicator,
} from "react-native";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useState, useCallback } from "react";
import { Colors, Radius, CardStyles } from "@/lib/theme";
import { ScreenHeader } from "@/components/ScreenHeader";

type Tab = "pending" | "accepted" | "declined";

const TAB_CONFIG: { key: Tab; label: string; icon: string }[] = [
  { key: "pending", label: "Pending", icon: "time-outline" },
  { key: "accepted", label: "Accepted", icon: "checkmark-circle-outline" },
  { key: "declined", label: "Declined", icon: "close-circle-outline" },
];

const PLACEMENT_LABELS: Record<string, string> = {
  overlay_label: "On-Screen Overlay",
  pinned_chat: "Pinned Chat Message",
  shoutout: "Shoutout",
};

export default function SponsorInbox() {
  const [activeTab, setActiveTab] = useState<Tab>("pending");
  const sponsorships = useQuery(api.sponsorships.listForCreator) ?? [];
  const respond = useMutation(api.sponsorships.respond);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const filtered = sponsorships.filter((s: any) => {
    if (activeTab === "pending") return s.status === "pending" || s.status === "countered";
    if (activeTab === "accepted") return s.status === "approved" || s.status === "completed";
    if (activeTab === "declined") return s.status === "declined";
    return false;
  });

  const handleAccept = useCallback(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    async (id: any) => {
      try {
        await respond({ sponsorshipId: id, status: "approved" });
        if (Platform.OS !== "web") {
          Alert.alert("Accepted", "Sponsorship approved! It will go live on your next stream.");
        }
      } catch (e: unknown) {
        if (Platform.OS !== "web") {
          const msg = e instanceof Error ? e.message : "Failed to accept";
          Alert.alert("Error", msg);
        }
      }
    },
    [respond]
  );

  const handleDecline = useCallback(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    async (id: any) => {
      try {
        await respond({ sponsorshipId: id, status: "declined" });
        if (Platform.OS !== "web") {
          Alert.alert("Declined", "Sponsorship request has been declined.");
        }
      } catch (e: unknown) {
        if (Platform.OS !== "web") {
          const msg = e instanceof Error ? e.message : "Failed to decline";
          Alert.alert("Error", msg);
        }
      }
    },
    [respond]
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const renderItem = ({ item }: { item: any }) => (
    <View style={styles.requestCard}>
      {/* Header: Brand info */}
      <View style={styles.cardHeader}>
        {item.resolvedBrandAvatar ? (
          <Image source={{ uri: item.resolvedBrandAvatar }} style={styles.brandAvatar} />
        ) : (
          <View style={[styles.brandAvatar, styles.brandAvatarPlaceholder]}>
            <Ionicons name="business" size={18} color={Colors.textMuted} />
          </View>
        )}
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={styles.brandName}>{item.resolvedBrandName || item.brandName || "Brand"}</Text>
          <Text style={styles.cardDate}>
            {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : ""}
          </Text>
        </View>
        <View
          style={[
            styles.statusBadge,
            item.status === "approved" && styles.statusApproved,
            item.status === "declined" && styles.statusDeclined,
            item.status === "countered" && styles.statusCountered,
            item.status === "pending" && styles.statusPending,
          ]}
        >
          <Text style={styles.statusText}>
            {item.status === "approved"
              ? "Approved"
              : item.status === "declined"
              ? "Declined"
              : item.status === "countered"
              ? "Countered"
              : "Pending"}
          </Text>
        </View>
      </View>

      {/* Offer amount */}
      <View style={styles.offerRow}>
        <Ionicons name="cash-outline" size={16} color={Colors.accent} />
        <Text style={styles.offerAmount}>
          ${((item.offerAmount ?? 0) / 100).toFixed(2)}
        </Text>
        {item.belowMinimum && (
          <View style={styles.belowMinBadge}>
            <Text style={styles.belowMinText}>Below minimum</Text>
          </View>
        )}
      </View>

      {/* Details grid */}
      <View style={styles.detailsGrid}>
        <DetailRow icon="megaphone-outline" label="Type" value={PLACEMENT_LABELS[item.promotionType] ?? item.promotionType ?? "—"} />
        <DetailRow icon="timer-outline" label="Duration" value={item.durationMinutes ? `${item.durationMinutes} min` : "—"} />
        <DetailRow icon="calendar-outline" label="Scheduled" value={item.scheduledTime ? new Date(item.scheduledTime).toLocaleString() : "—"} />
        {item.link ? <DetailRow icon="link-outline" label="Link" value={item.link} /> : null}
      </View>

      {/* Promotion message */}
      {item.promotionMessage ? (
        <View style={styles.messageBox}>
          <Text style={styles.messageLabel}>Promo Text</Text>
          <Text style={styles.messageText}>{item.promotionMessage}</Text>
        </View>
      ) : null}

      {/* Request message from brand */}
      {item.requestMessage ? (
        <View style={styles.messageBox}>
          <Text style={styles.messageLabel}>Brand Note</Text>
          <Text style={styles.messageText}>{item.requestMessage}</Text>
        </View>
      ) : null}

      {/* Image preview */}
      {item.resolvedImageUrl ? (
        <View style={styles.imagePreviewContainer}>
          <Text style={styles.messageLabel}>Sponsor Image / Logo</Text>
          <Image source={{ uri: item.resolvedImageUrl }} style={styles.imagePreview} resizeMode="contain" />
        </View>
      ) : null}

      {/* Counter offer info */}
      {item.status === "countered" && (
        <View style={[styles.messageBox, { borderColor: Colors.blue }]}>
          <Text style={[styles.messageLabel, { color: Colors.blue }]}>Your Counter Offer</Text>
          {item.counterOfferAmount != null && (
            <Text style={styles.messageText}>
              Amount: ${((item.counterOfferAmount ?? 0) / 100).toFixed(2)}
            </Text>
          )}
          {item.counterOfferDuration != null && (
            <Text style={styles.messageText}>Duration: {item.counterOfferDuration} min</Text>
          )}
          {item.counterOfferMessage && (
            <Text style={styles.messageText}>{item.counterOfferMessage}</Text>
          )}
        </View>
      )}

      {/* Action buttons (only for pending/countered) */}
      {(item.status === "pending" || item.status === "countered") && (
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[styles.actionBtn, styles.declineBtn]}
            onPress={() => handleDecline(item._id)}
            activeOpacity={0.7}
          >
            <Ionicons name="close" size={16} color="#FFF" />
            <Text style={styles.actionBtnText}>Decline</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, styles.acceptBtn]}
            onPress={() => handleAccept(item._id)}
            activeOpacity={0.7}
          >
            <Ionicons name="checkmark" size={16} color="#FFF" />
            <Text style={styles.actionBtnText}>Accept</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Header: Back arrow + Title only */}
      <ScreenHeader title="Brand Deals" />

      {/* Description */}
      <View style={styles.descriptionRow}>
        <Text style={styles.descriptionText}>
          Receive and manage brand placement offers inside Pulse.
        </Text>
      </View>

      {/* Tabs */}
      <View style={styles.tabRow}>
        {TAB_CONFIG.map((tab) => {
          const isActive = activeTab === tab.key;
          const count =
            tab.key === "pending"
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              ? sponsorships.filter((s: any) => s.status === "pending" || s.status === "countered").length
              : tab.key === "accepted"
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              ? sponsorships.filter((s: any) => s.status === "approved" || s.status === "completed").length
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              : sponsorships.filter((s: any) => s.status === "declined").length;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.tab, isActive && styles.tabActive]}
              onPress={() => setActiveTab(tab.key)}
              activeOpacity={0.7}
            >
              <Ionicons
                name={tab.icon as keyof typeof Ionicons.glyphMap}
                size={16}
                color={isActive ? Colors.textPrimary : Colors.textMuted}
              />
              <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>
                {tab.label}
              </Text>
              {count > 0 && (
                <View style={[styles.tabBadge, isActive && styles.tabBadgeActive]}>
                  <Text style={styles.tabBadgeText}>{count}</Text>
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
          <Ionicons
            name={
              activeTab === "pending"
                ? "hourglass-outline"
                : activeTab === "accepted"
                ? "checkmark-done-circle-outline"
                : "ban-outline"
            }
            size={48}
            color={Colors.textMuted}
          />
          <Text style={styles.emptyTitle}>
            {activeTab === "pending"
              ? "No Pending Requests"
              : activeTab === "accepted"
              ? "No Accepted Sponsorships"
              : "No Declined Requests"}
          </Text>
          <Text style={styles.emptySubtitle}>
            {activeTab === "pending"
              ? "New sponsor requests will appear here."
              : activeTab === "accepted"
              ? "Approved sponsorships will show here."
              : "Declined requests will be listed here."}
          </Text>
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

function DetailRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Ionicons name={icon as keyof typeof Ionicons.glyphMap} size={14} color={Colors.textMuted} />
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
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
  headerTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: Colors.textPrimary,
  },
  headerBadge: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginLeft: 8,
  },
  headerBadgeText: { color: "#FFF", fontSize: 12, fontWeight: "700" },

  descriptionRow: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  descriptionText: {
    color: Colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },

  // Tabs
  tabRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 8,
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: Radius.md,
    backgroundColor: "rgba(255,255,255,0.04)",
    gap: 6,
  },
  tabActive: {
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  tabLabel: { fontSize: 13, color: Colors.textMuted, fontWeight: "500" },
  tabLabelActive: { color: Colors.textPrimary, fontWeight: "600" },
  tabBadge: {
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 1,
    minWidth: 18,
    alignItems: "center",
  },
  tabBadgeActive: { backgroundColor: Colors.primary },
  tabBadgeText: { color: "#FFF", fontSize: 11, fontWeight: "700" },

  // List
  listContent: { paddingHorizontal: 16, paddingBottom: 40, gap: 12 },

  // Card
  requestCard: {
    backgroundColor: Colors.bgCard,
    borderRadius: CardStyles.borderRadius,
    padding: CardStyles.padding,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  brandAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
  },
  brandAvatarPlaceholder: {
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  brandName: {
    fontSize: 15,
    fontWeight: "700",
    color: Colors.text,
  },
  cardDate: { fontSize: 12, color: Colors.textMuted, marginTop: 1 },

  // Status badge
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusPending: { backgroundColor: "rgba(255,183,3,0.15)" },
  statusApproved: { backgroundColor: "rgba(52,199,89,0.15)" },
  statusDeclined: { backgroundColor: "rgba(255,59,48,0.15)" },
  statusCountered: { backgroundColor: "rgba(0,122,255,0.15)" },
  statusText: { fontSize: 11, fontWeight: "600", color: Colors.textSecondary },

  // Offer
  offerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    gap: 6,
  },
  offerAmount: {
    fontSize: 18,
    fontWeight: "800",
    color: Colors.accent,
  },
  belowMinBadge: {
    backgroundColor: "rgba(255,59,48,0.12)",
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginLeft: 8,
  },
  belowMinText: { color: Colors.danger, fontSize: 11, fontWeight: "600" },

  // Details
  detailsGrid: { gap: 6, marginBottom: 12 },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  detailLabel: { fontSize: 12, color: Colors.textMuted, width: 70 },
  detailValue: { fontSize: 13, color: Colors.text, flex: 1 },

  // Messages
  messageBox: {
    backgroundColor: "rgba(255,255,255,0.04)",
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
  },
  messageLabel: { fontSize: 11, color: Colors.textMuted, fontWeight: "600", marginBottom: 4 },
  messageText: { fontSize: 13, color: Colors.textSecondary, lineHeight: 18 },

  // Image preview
  imagePreviewContainer: { marginBottom: 10 },
  imagePreview: {
    width: "100%",
    height: 120,
    borderRadius: 10,
    marginTop: 6,
    backgroundColor: "rgba(255,255,255,0.04)",
  },

  // Actions
  actionRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: Radius.md,
    gap: 6,
  },
  acceptBtn: { backgroundColor: Colors.success },
  declineBtn: { backgroundColor: "rgba(255,59,48,0.8)" },
  actionBtnText: { color: "#FFF", fontSize: 14, fontWeight: "700" },

  // Empty
  centerEmpty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 40,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: Colors.text,
    marginTop: 14,
  },
  emptySubtitle: {
    fontSize: 14,
    color: Colors.textMuted,
    marginTop: 6,
    textAlign: "center",
  },
});
