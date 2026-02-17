import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  Alert,
  Platform,
  TextInput,
  Modal,
  Pressable,
  KeyboardAvoidingView,
} from "react-native";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Id } from "@/convex/_generated/dataModel";
import { useState } from "react";
import { Colors, Radius } from "@/lib/theme";

const PLACEMENT_LABELS: Record<string, string> = {
  overlay_label: "On-Screen Overlay",
  overlay: "On-Screen Overlay",
  pinned_chat: "Pinned Chat Message",
  pinned: "Pinned Chat Message",
  shoutout: "Shoutout",
};

const PLACEMENT_ICONS: Record<string, string> = {
  overlay_label: "image",
  overlay: "image",
  pinned_chat: "chatbubble",
  pinned: "chatbubble",
  shoutout: "megaphone",
};

export default function SponsorRequestDetail() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const sponsorshipId = params.id as Id<"sponsorships"> | undefined;

  const sponsorship = useQuery(
    api.sponsorships.getDetail,
    sponsorshipId ? { id: sponsorshipId } : "skip"
  );

  // Use the respond mutation — this one triggers auto-activation on stream
  const respond = useMutation(api.sponsorships.respond);

  const [loading, setLoading] = useState(false);
  const [showCounterModal, setShowCounterModal] = useState(false);
  const [counterAmount, setCounterAmount] = useState("");
  const [counterDuration, setCounterDuration] = useState("");
  const [counterMessage, setCounterMessage] = useState("");

  const handleAccept = async () => {
    if (!sponsorshipId) return;
    setLoading(true);
    try {
      await respond({ sponsorshipId, status: "approved" });
      if (Platform.OS !== "web") {
        Alert.alert("Accepted! 🎉", "Sponsorship approved! The promotion will automatically appear on your stream.");
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to accept";
      if (Platform.OS !== "web") Alert.alert("Error", msg);
    } finally {
      setLoading(false);
    }
  };

  const handleDecline = async () => {
    if (!sponsorshipId) return;
    setLoading(true);
    try {
      await respond({ sponsorshipId, status: "declined" });
      if (Platform.OS !== "web") {
        Alert.alert("Declined", "Sponsorship request has been declined.");
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to decline";
      if (Platform.OS !== "web") Alert.alert("Error", msg);
    } finally {
      setLoading(false);
    }
  };

  const handleCounter = async () => {
    if (!sponsorshipId) return;
    const amountCents = Math.round(parseFloat(counterAmount || "0") * 100);
    const durationMin = parseInt(counterDuration || "0", 10);

    if (amountCents <= 0) {
      if (Platform.OS !== "web") Alert.alert("Error", "Please enter a valid counter amount.");
      return;
    }

    setLoading(true);
    try {
      await respond({
        sponsorshipId,
        status: "countered",
        counterOfferAmount: amountCents,
        counterOfferDuration: durationMin > 0 ? durationMin : undefined,
        counterOfferMessage: counterMessage.trim() || undefined,
      });
      setShowCounterModal(false);
      if (Platform.OS !== "web") {
        Alert.alert("Counter Sent! 📩", "Your counter offer has been sent to the brand.");
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to send counter";
      if (Platform.OS !== "web") Alert.alert("Error", msg);
    } finally {
      setLoading(false);
    }
  };

  // Header component reused across states
  const Header = () => (
    <View style={styles.header}>
      <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
        <Ionicons name="chevron-back" size={22} color={Colors.textPrimary} />
      </TouchableOpacity>
      <Text style={styles.headerTitle}>Sponsor Request</Text>
      <View style={{ width: 36 }} />
    </View>
  );

  // No ID provided
  if (!sponsorshipId) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <Header />
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={56} color={Colors.red} />
          <Text style={styles.errorTitle}>Request not found</Text>
          <Text style={styles.errorSubtitle}>No request ID was provided.</Text>
          <TouchableOpacity style={styles.inboxBtn} onPress={() => router.replace("/creator/sponsorships")}>
            <Ionicons name="mail-outline" size={18} color="#FFF" />
            <Text style={styles.inboxBtnText}>Open Sponsor Inbox</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // Loading
  if (sponsorship === undefined) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <Header />
        <View style={styles.errorContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.errorSubtitle}>Loading request...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Not found
  if (sponsorship === null) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <Header />
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={56} color={Colors.red} />
          <Text style={styles.errorTitle}>Request not found</Text>
          <Text style={styles.errorSubtitle}>This request may have been deleted, or you may not have permission to view it.</Text>
          <TouchableOpacity style={styles.inboxBtn} onPress={() => router.replace("/creator/sponsorships")}>
            <Ionicons name="mail-outline" size={18} color="#FFF" />
            <Text style={styles.inboxBtnText}>Open Sponsor Inbox</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const s = sponsorship;
  const isPending = s.status === "pending";
  const isCountered = s.status === "countered";
  const canAct = isPending || isCountered;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <Header />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Brand Identity Card */}
        <View style={styles.brandCard}>
          <View style={styles.brandRow}>
            {s.resolvedBrandAvatar ? (
              <Image source={{ uri: s.resolvedBrandAvatar }} style={styles.brandAvatar} />
            ) : (
              <View style={[styles.brandAvatar, styles.brandAvatarFallback]}>
                <Ionicons name="business" size={24} color={Colors.textMuted} />
              </View>
            )}
            <View style={{ flex: 1, marginLeft: 14 }}>
              <Text style={styles.brandName}>{s.resolvedBrandName || "Brand"}</Text>
              <Text style={styles.brandDate}>
                {s.createdAt ? new Date(s.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : ""}
              </Text>
            </View>
            <StatusBadge status={s.status} />
          </View>
        </View>

        {/* Offer Amount — prominent */}
        <View style={styles.offerCard}>
          <Text style={styles.offerLabel}>OFFER AMOUNT</Text>
          <View style={styles.offerRow}>
            <Text style={styles.offerCurrency}>$</Text>
            <Text style={styles.offerAmount}>
              {((s.offerAmount ?? 0) / 100).toLocaleString("en-US", { minimumFractionDigits: 0 })}
            </Text>
          </View>
        </View>

        {/* Key Details */}
        <View style={styles.card}>
          <Text style={styles.cardLabel}>DETAILS</Text>
          <DetailRow
            icon={PLACEMENT_ICONS[s.promotionType ?? ""] || "megaphone"}
            label="Placement Type"
            value={PLACEMENT_LABELS[s.promotionType ?? ""] ?? s.promotionType ?? "—"}
          />
          <DetailRow icon="timer" label="Duration" value={s.durationMinutes ? `${s.durationMinutes} minutes` : "—"} />
          <DetailRow icon="calendar" label="Scheduled For" value={s.scheduledTime ? new Date(s.scheduledTime).toLocaleString() : "—"} />
          {s.link ? <DetailRow icon="link" label="CTA Link" value={s.link} /> : null}
        </View>

        {/* How it works */}
        <View style={styles.card}>
          <Text style={styles.cardLabel}>HOW IT WORKS</Text>
          <View style={styles.howItWorksItem}>
            <View style={styles.stepDot}><Text style={styles.stepDotText}>1</Text></View>
            <Text style={styles.howItWorksText}>Accept the offer (or counter with your price)</Text>
          </View>
          <View style={styles.howItWorksItem}>
            <View style={styles.stepDot}><Text style={styles.stepDotText}>2</Text></View>
            <Text style={styles.howItWorksText}>When you go live, the brand's promo will automatically appear on your stream</Text>
          </View>
          <View style={styles.howItWorksItem}>
            <View style={styles.stepDot}><Text style={styles.stepDotText}>3</Text></View>
            <Text style={styles.howItWorksText}>Overlay banners, pinned chats, or shoutouts display without interrupting your stream</Text>
          </View>
        </View>

        {/* Promotion Text */}
        {s.promotionMessage ? (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>PROMOTION TEXT</Text>
            <Text style={styles.messageText}>{s.promotionMessage}</Text>
          </View>
        ) : null}

        {/* Brand Note */}
        {s.requestMessage ? (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>BRAND NOTE</Text>
            <Text style={styles.messageText}>{s.requestMessage}</Text>
          </View>
        ) : null}

        {/* Image */}
        {s.resolvedImageUrl ? (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>IMAGE / LOGO</Text>
            <Image source={{ uri: s.resolvedImageUrl }} style={styles.imagePreview} resizeMode="contain" />
          </View>
        ) : null}

        {/* Counter offer info */}
        {isCountered && (
          <View style={[styles.card, { borderColor: Colors.blue, borderWidth: 1 }]}>
            <Text style={[styles.cardLabel, { color: Colors.blue }]}>YOUR COUNTER OFFER</Text>
            {s.counterOfferAmount != null && (
              <Text style={styles.messageText}>
                💰 Amount: ${((s.counterOfferAmount ?? 0) / 100).toFixed(0)}
              </Text>
            )}
            {s.counterOfferDuration != null && (
              <Text style={styles.messageText}>⏱ Duration: {s.counterOfferDuration} min</Text>
            )}
            {s.counterOfferMessage && (
              <Text style={[styles.messageText, { fontStyle: "italic", marginTop: 4 }]}>"{s.counterOfferMessage}"</Text>
            )}
            <View style={styles.counterWaitBanner}>
              <Ionicons name="hourglass-outline" size={16} color={Colors.blue} />
              <Text style={styles.counterWaitText}>Waiting for brand to respond...</Text>
            </View>
          </View>
        )}

        {/* If already handled */}
        {!canAct && !isCountered && (
          <View style={styles.resolvedBanner}>
            <Ionicons
              name={s.status === "approved" || s.status === "completed" || s.status === "active" ? "checkmark-circle" : "close-circle"}
              size={20}
              color={s.status === "approved" || s.status === "completed" || s.status === "active" ? Colors.green : Colors.red}
            />
            <Text style={styles.resolvedText}>
              {s.status === "approved"
                ? "You approved this request — promo will appear on your next stream"
                : s.status === "active"
                ? "This promotion is currently live on your stream"
                : s.status === "completed"
                ? "This sponsorship has been completed"
                : "You declined this request"}
            </Text>
          </View>
        )}

        <View style={{ height: 120 }} />
      </ScrollView>

      {/* Sticky Accept / Counter / Decline — visible for pending */}
      {isPending && (
        <View style={styles.stickyActions}>
          <TouchableOpacity
            style={[styles.actionBtn, styles.declineBtn]}
            onPress={handleDecline}
            activeOpacity={0.7}
            disabled={loading}
          >
            <Ionicons name="close" size={18} color="#FFF" />
            <Text style={styles.actionBtnText}>Decline</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, styles.counterBtn]}
            onPress={() => {
              // Pre-fill counter amount with original offer
              setCounterAmount(((s.offerAmount ?? 0) / 100).toString());
              setCounterDuration((s.durationMinutes ?? 5).toString());
              setCounterMessage("");
              setShowCounterModal(true);
            }}
            activeOpacity={0.7}
            disabled={loading}
          >
            <Ionicons name="swap-horizontal" size={18} color="#FFF" />
            <Text style={styles.actionBtnText}>Counter</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, styles.acceptBtn]}
            onPress={handleAccept}
            activeOpacity={0.7}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Ionicons name="checkmark" size={18} color="#FFF" />
                <Text style={styles.actionBtnText}>Accept</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* Counter Offer Modal */}
      <Modal visible={showCounterModal} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.modalOverlay}
        >
          <Pressable style={styles.modalOverlay} onPress={() => setShowCounterModal(false)}>
            <Pressable style={styles.counterModal} onPress={(e) => e.stopPropagation()}>
              <View style={styles.counterModalHandle} />
              <Text style={styles.counterModalTitle}>Counter Offer</Text>
              <Text style={styles.counterModalSubtitle}>
                Original: ${((s.offerAmount ?? 0) / 100).toFixed(0)} · {s.durationMinutes ?? 5} min
              </Text>

              <Text style={styles.inputLabel}>Your Price ($)</Text>
              <TextInput
                style={styles.counterInput}
                value={counterAmount}
                onChangeText={setCounterAmount}
                keyboardType="numeric"
                placeholder="e.g. 150"
                placeholderTextColor="#555"
              />

              <Text style={styles.inputLabel}>Duration (minutes)</Text>
              <TextInput
                style={styles.counterInput}
                value={counterDuration}
                onChangeText={setCounterDuration}
                keyboardType="numeric"
                placeholder="e.g. 10"
                placeholderTextColor="#555"
              />

              <Text style={styles.inputLabel}>Message to Brand (optional)</Text>
              <TextInput
                style={[styles.counterInput, { height: 80, textAlignVertical: "top" }]}
                value={counterMessage}
                onChangeText={setCounterMessage}
                multiline
                placeholder="e.g. I'd like a higher rate for this slot..."
                placeholderTextColor="#555"
              />

              <View style={styles.counterModalActions}>
                <TouchableOpacity
                  style={[styles.counterModalBtn, styles.counterModalCancel]}
                  onPress={() => setShowCounterModal(false)}
                >
                  <Text style={styles.counterModalBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.counterModalBtn, styles.counterModalSubmit]}
                  onPress={handleCounter}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={[styles.counterModalBtnText, { color: "#fff" }]}>Send Counter</Text>
                  )}
                </TouchableOpacity>
              </View>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

function StatusBadge({ status }: { status?: string }) {
  const colorMap: Record<string, { bg: string; text: string }> = {
    pending: { bg: "rgba(255,183,3,0.15)", text: "#FFB703" },
    approved: { bg: "rgba(52,199,89,0.15)", text: "#34C759" },
    active: { bg: "rgba(52,199,89,0.25)", text: "#34C759" },
    completed: { bg: "rgba(52,199,89,0.15)", text: "#34C759" },
    declined: { bg: "rgba(255,59,48,0.15)", text: "#FF3B30" },
    countered: { bg: "rgba(0,122,255,0.15)", text: "#007AFF" },
  };
  const labelMap: Record<string, string> = {
    pending: "Pending",
    approved: "Approved",
    active: "Live on Stream",
    completed: "Completed",
    declined: "Declined",
    countered: "Countered",
  };
  const style = colorMap[status ?? "pending"] ?? colorMap.pending;
  return (
    <View style={[styles.statusBadge, { backgroundColor: style.bg }]}>
      <Text style={[styles.statusText, { color: style.text }]}>{labelMap[status ?? "pending"] ?? status}</Text>
    </View>
  );
}

function DetailRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <View style={styles.detailIconWrap}>
        <Ionicons name={icon as keyof typeof Ionicons.glyphMap} size={15} color={Colors.textMuted} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.detailValue} numberOfLines={2}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.04)",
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
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },

  // Brand identity card
  brandCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  brandAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#2a2a2e",
  },
  brandAvatarFallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  brandName: {
    fontSize: 18,
    fontWeight: "700",
    color: Colors.textPrimary,
  },
  brandDate: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 2,
  },

  // Status badge
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.3,
  },

  // Offer card
  offerCard: {
    backgroundColor: "rgba(255,183,3,0.06)",
    borderRadius: 16,
    padding: 20,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(255,183,3,0.15)",
    alignItems: "center",
  },
  offerLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: Colors.accent,
    letterSpacing: 1,
    marginBottom: 8,
  },
  offerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  offerCurrency: {
    fontSize: 20,
    fontWeight: "700",
    color: Colors.accent,
    marginTop: 4,
  },
  offerAmount: {
    fontSize: 40,
    fontWeight: "800",
    color: Colors.accent,
    lineHeight: 44,
  },

  // Card base
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.card,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  cardLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: Colors.textMuted,
    letterSpacing: 0.8,
    marginBottom: 12,
  },

  // How it works
  howItWorksItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 10,
  },
  stepDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(255,183,3,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  stepDotText: {
    fontSize: 12,
    fontWeight: "700",
    color: Colors.accent,
  },
  howItWorksText: {
    flex: 1,
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 18,
  },

  // Detail rows
  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.04)",
  },
  detailIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.05)",
    alignItems: "center",
    justifyContent: "center",
  },
  detailLabel: {
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: "600",
  },
  detailValue: {
    fontSize: 14,
    color: Colors.textPrimary,
    fontWeight: "500",
    marginTop: 2,
  },

  // Message text
  messageText: {
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 21,
  },

  // Image
  imagePreview: {
    width: "100%",
    height: 180,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.04)",
  },

  // Counter wait banner
  counterWaitBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
    padding: 10,
    backgroundColor: "rgba(0,122,255,0.08)",
    borderRadius: 10,
  },
  counterWaitText: {
    fontSize: 13,
    color: Colors.blue,
    fontWeight: "600",
  },

  // Sticky bottom actions
  stickyActions: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    gap: 8,
    padding: 16,
    paddingBottom: 36,
    backgroundColor: Colors.bg,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.06)",
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: Radius.button,
    gap: 6,
  },
  acceptBtn: { backgroundColor: Colors.green },
  counterBtn: { backgroundColor: Colors.blue },
  declineBtn: { backgroundColor: "rgba(255,59,48,0.85)" },
  actionBtnText: { color: "#FFF", fontSize: 14, fontWeight: "700" },

  // Resolved
  resolvedBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(255,255,255,0.04)",
    borderRadius: 12,
    padding: 14,
    marginTop: 4,
  },
  resolvedText: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 20,
  },

  // Error state
  errorContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 40,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: Colors.textPrimary,
    marginTop: 16,
    textAlign: "center",
  },
  errorSubtitle: {
    fontSize: 14,
    color: Colors.textMuted,
    marginTop: 8,
    textAlign: "center",
    lineHeight: 20,
  },
  inboxBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 24,
  },
  inboxBtnText: {
    color: "#FFF",
    fontSize: 15,
    fontWeight: "700",
  },

  // Counter Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "flex-end",
  },
  counterModal: {
    backgroundColor: Colors.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
  },
  counterModalHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignSelf: "center",
    marginBottom: 16,
  },
  counterModalTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: Colors.textPrimary,
    textAlign: "center",
  },
  counterModalSubtitle: {
    fontSize: 13,
    color: Colors.textMuted,
    textAlign: "center",
    marginTop: 4,
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: Colors.textSecondary,
    marginBottom: 6,
    marginTop: 8,
  },
  counterInput: {
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: 12,
    padding: 14,
    color: Colors.textPrimary,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  counterModalActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 20,
  },
  counterModalBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  counterModalCancel: {
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  counterModalSubmit: {
    backgroundColor: Colors.blue,
  },
  counterModalBtnText: {
    fontSize: 15,
    fontWeight: "700",
    color: Colors.textSecondary,
  },
});
