import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, TextInput, ScrollView, Alert, Image, Platform, Modal } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors } from "@/lib/theme";
import { Id } from "@/convex/_generated/dataModel";

const DURATION_OPTIONS = [
  { label: "2 min", value: 2 },
  { label: "5 min", value: 5 },
  { label: "10 min", value: 10 },
  { label: "15 min", value: 15 },
];

const PROMO_TYPES = [
  { key: "overlay_label", label: "On-Screen Banner", icon: "tv-outline", desc: "Your brand logo/text displayed on stream" },
  { key: "pinned_chat", label: "Pinned Chat", icon: "chatbubble-ellipses-outline", desc: "Message pinned at top of chat" },
  { key: "shoutout", label: "Shoutout", icon: "megaphone-outline", desc: "Creator reads your message on stream" },
];

export default function BrandPromoteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const creator = useQuery(api.users.get, id ? { userId: id as Id<"users"> } : "skip");
  const createSponsorship = useMutation(api.sponsorships.create);

  const [promoType, setPromoType] = useState("overlay_label");
  const [duration, setDuration] = useState(5);
  const [budget, setBudget] = useState("");
  const [message, setMessage] = useState("");
  const [ctaLink, setCtaLink] = useState("");
  const [brandName, setBrandName] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const budgetCents = Math.round((parseFloat(budget) || 0) * 100);
  const selectedType = PROMO_TYPES.find((t) => t.key === promoType);

  const handleSubmit = async () => {
    if (!budget || parseFloat(budget) < 50) {
      if (Platform.OS !== "web") Alert.alert("Minimum budget is $50");
      return;
    }
    if (!brandName.trim()) {
      if (Platform.OS !== "web") Alert.alert("Enter your brand name");
      return;
    }
    setShowConfirm(true);
  };

  const confirmSubmit = async () => {
    setSubmitting(true);
    try {
      await createSponsorship({
        creatorId: id as Id<"users">,
        offerAmount: budgetCents,
        promotionType: promoType,
        requestMessage: message,
        brandName: brandName,
        link: ctaLink || undefined,
        durationMinutes: duration,
        promotionMessage: message,
        scheduledTime: Date.now(),
      });
      setShowConfirm(false);
      if (Platform.OS !== "web") {
        Alert.alert("Request Sent!", "The creator will review your placement request.", [
          { text: "OK", onPress: () => router.back() },
        ]);
      } else {
        router.back();
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to submit";
      if (Platform.OS !== "web") Alert.alert("Error", message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.title}>Promote on Stream</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Creator Card */}
        {creator && (
          <View style={styles.creatorCard}>
            <Image
              source={{ uri: creator.image || "https://via.placeholder.com/60" }}
              style={styles.creatorAvatar}
            />
            <View style={styles.creatorInfo}>
              <View style={styles.creatorNameRow}>
                <Text style={styles.creatorName}>{creator.name || "Creator"}</Text>
                {creator.isVerified && <Ionicons name="checkmark-circle" size={16} color={Colors.primary} />}
                {creator.isBrandEligible && <Ionicons name="shield-checkmark" size={16} color={Colors.accent} />}
              </View>
              <Text style={styles.creatorStats}>
                {creator.followersCount || 0} followers
              </Text>
            </View>
          </View>
        )}

        {/* Brand Name */}
        <Text style={styles.sectionTitle}>Your Brand Name</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. MTN Nigeria"
          placeholderTextColor="#666"
          value={brandName}
          onChangeText={setBrandName}
        />

        {/* Placement Type */}
        <Text style={styles.sectionTitle}>Placement Type</Text>
        <View style={styles.promoTypesGrid}>
          {PROMO_TYPES.map((type) => (
            <TouchableOpacity
              key={type.key}
              style={[styles.promoTypeCard, promoType === type.key && styles.promoTypeCardActive]}
              onPress={() => setPromoType(type.key)}
            >
              <View style={[styles.promoTypeIconContainer, promoType === type.key && styles.promoTypeIconActive]}>
                <Ionicons
                  name={type.icon as keyof typeof Ionicons.glyphMap}
                  size={24}
                  color={promoType === type.key ? "#fff" : Colors.textSecondary}
                />
              </View>
              <Text style={[styles.promoTypeLabel, promoType === type.key && styles.promoTypeLabelActive]}>
                {type.label}
              </Text>
              <Text style={styles.promoTypeDesc}>{type.desc}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Duration Selector */}
        <Text style={styles.sectionTitle}>Duration</Text>
        <View style={styles.durationRow}>
          {DURATION_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.value}
              style={[styles.durationChip, duration === opt.value && styles.durationChipActive]}
              onPress={() => setDuration(opt.value)}
            >
              <Text style={[styles.durationChipText, duration === opt.value && styles.durationChipTextActive]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Budget */}
        <Text style={styles.sectionTitle}>Budget (USD)</Text>
        <View style={styles.budgetInputRow}>
          <Text style={styles.dollarSign}>$</Text>
          <TextInput
            style={styles.budgetInput}
            placeholder="50"
            placeholderTextColor="#666"
            keyboardType="numeric"
            value={budget}
            onChangeText={setBudget}
          />
        </View>
        <Text style={styles.hint}>Minimum $50. Creator can counter-offer.</Text>

        {/* Message */}
        <Text style={styles.sectionTitle}>Promotion Message</Text>
        <TextInput
          style={[styles.input, styles.multilineInput]}
          placeholder="What should the creator say / display?"
          placeholderTextColor="#666"
          multiline
          numberOfLines={3}
          value={message}
          onChangeText={setMessage}
        />

        {/* CTA Link */}
        <Text style={styles.sectionTitle}>CTA Link (optional)</Text>
        <TextInput
          style={styles.input}
          placeholder="https://yourbrand.com/promo"
          placeholderTextColor="#666"
          keyboardType="url"
          autoCapitalize="none"
          value={ctaLink}
          onChangeText={setCtaLink}
        />

        {/* Preview Button */}
        <TouchableOpacity style={styles.previewBtn} onPress={() => setShowPreview(true)}>
          <Ionicons name="eye-outline" size={20} color={Colors.accent} />
          <Text style={styles.previewBtnText}>Preview Placement</Text>
        </TouchableOpacity>

        {/* Submit */}
        <TouchableOpacity
          style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          <Text style={styles.submitBtnText}>
            {submitting ? "Submitting..." : "Send Promotion Request"}
          </Text>
        </TouchableOpacity>

        {/* Info Box */}
        <View style={styles.infoBox}>
          <Ionicons name="information-circle" size={18} color={Colors.accent} />
          <Text style={styles.infoText}>
            The creator will review your request and can accept, decline, or counter-offer. On acceptance, your brand placement auto-executes on their live stream.
          </Text>
        </View>
      </ScrollView>

      {/* Preview Modal */}
      <Modal visible={showPreview} transparent animationType="fade" onRequestClose={() => setShowPreview(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.previewModal}>
            <Text style={styles.previewModalTitle}>Placement Preview</Text>
            <View style={styles.previewScreen}>
              <View style={styles.previewVideo}>
                <Ionicons name="videocam" size={40} color="#555" />
                <Text style={{ color: "#555", marginTop: 8 }}>Live Stream</Text>
              </View>

              {/* Overlay preview */}
              {promoType === "overlay_label" && (
                <View style={styles.previewOverlay}>
                  <View style={styles.previewBanner}>
                    <Text style={styles.previewBannerText}>
                      📣 {brandName || "Your Brand"} — Sponsored
                    </Text>
                    {ctaLink ? <Text style={styles.previewLink}>{ctaLink}</Text> : null}
                  </View>
                </View>
              )}

              {promoType === "pinned_chat" && (
                <View style={styles.previewChatOverlay}>
                  <View style={styles.previewPinnedChat}>
                    <Ionicons name="pin" size={12} color={Colors.accent} />
                    <Text style={styles.previewPinnedText}>
                      {message || "Your sponsored message here"}
                    </Text>
                  </View>
                </View>
              )}

              {promoType === "shoutout" && (
                <View style={styles.previewOverlay}>
                  <View style={styles.previewShoutout}>
                    <Ionicons name="megaphone" size={16} color={Colors.accent} />
                    <Text style={styles.previewShoutoutText}>
                      Shoutout: {brandName || "Your Brand"}
                    </Text>
                  </View>
                </View>
              )}
            </View>
            <Text style={styles.previewDuration}>Duration: {duration} min</Text>

            <TouchableOpacity style={styles.previewCloseBtn} onPress={() => setShowPreview(false)}>
              <Text style={styles.previewCloseBtnText}>Close Preview</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Confirmation Modal */}
      <Modal visible={showConfirm} transparent animationType="slide" onRequestClose={() => setShowConfirm(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.confirmModal}>
            <Text style={styles.confirmTitle}>Confirm Promotion Request</Text>
            
            <View style={styles.confirmRow}>
              <Text style={styles.confirmLabel}>Brand</Text>
              <Text style={styles.confirmValue}>{brandName}</Text>
            </View>
            <View style={styles.confirmRow}>
              <Text style={styles.confirmLabel}>Type</Text>
              <Text style={styles.confirmValue}>{selectedType?.label}</Text>
            </View>
            <View style={styles.confirmRow}>
              <Text style={styles.confirmLabel}>Duration</Text>
              <Text style={styles.confirmValue}>{duration} min</Text>
            </View>
            <View style={styles.confirmRow}>
              <Text style={styles.confirmLabel}>Budget</Text>
              <Text style={[styles.confirmValue, { color: Colors.accent }]}>${budget}</Text>
            </View>
            {message ? (
              <View style={styles.confirmRow}>
                <Text style={styles.confirmLabel}>Message</Text>
                <Text style={[styles.confirmValue, { flex: 1 }]} numberOfLines={2}>{message}</Text>
              </View>
            ) : null}
            {ctaLink ? (
              <View style={styles.confirmRow}>
                <Text style={styles.confirmLabel}>CTA</Text>
                <Text style={[styles.confirmValue, { color: Colors.primary }]} numberOfLines={1}>{ctaLink}</Text>
              </View>
            ) : null}

            <View style={styles.confirmActions}>
              <TouchableOpacity style={styles.confirmCancelBtn} onPress={() => setShowConfirm(false)}>
                <Text style={styles.confirmCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmSubmitBtn, submitting && { opacity: 0.5 }]}
                onPress={confirmSubmit}
                disabled={submitting}
              >
                <Text style={styles.confirmSubmitText}>{submitting ? "Sending..." : "Confirm & Send"}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 40 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20, marginTop: 8 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.1)", justifyContent: "center", alignItems: "center" },
  title: { color: "#fff", fontSize: 20, fontWeight: "bold" },
  
  creatorCard: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(255,255,255,0.05)", borderRadius: 16, padding: 16, marginBottom: 24, borderWidth: 1, borderColor: "rgba(255,255,255,0.08)" },
  creatorAvatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: "#333" },
  creatorInfo: { marginLeft: 14, flex: 1 },
  creatorNameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  creatorName: { color: "#fff", fontSize: 17, fontWeight: "bold" },
  creatorStats: { color: Colors.textDim, fontSize: 13, marginTop: 2 },
  
  sectionTitle: { color: "#fff", fontSize: 15, fontWeight: "700", marginBottom: 10, marginTop: 16 },
  
  promoTypesGrid: { gap: 10 },
  promoTypeCard: { backgroundColor: "rgba(255,255,255,0.05)", borderRadius: 14, padding: 16, borderWidth: 1.5, borderColor: "rgba(255,255,255,0.08)" },
  promoTypeCardActive: { borderColor: Colors.primary, backgroundColor: "rgba(225,6,0,0.08)" },
  promoTypeIconContainer: { width: 44, height: 44, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.08)", justifyContent: "center", alignItems: "center", marginBottom: 10 },
  promoTypeIconActive: { backgroundColor: Colors.primary },
  promoTypeLabel: { color: "#fff", fontSize: 15, fontWeight: "700" },
  promoTypeLabelActive: { color: Colors.primary },
  promoTypeDesc: { color: Colors.textDim, fontSize: 12, marginTop: 4 },
  
  durationRow: { flexDirection: "row", gap: 10 },
  durationChip: { flex: 1, paddingVertical: 12, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.05)", alignItems: "center", borderWidth: 1.5, borderColor: "rgba(255,255,255,0.08)" },
  durationChipActive: { borderColor: Colors.primary, backgroundColor: "rgba(225,6,0,0.08)" },
  durationChipText: { color: Colors.textDim, fontSize: 14, fontWeight: "600" },
  durationChipTextActive: { color: Colors.primary },
  
  budgetInputRow: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(255,255,255,0.05)", borderRadius: 12, paddingHorizontal: 16, borderWidth: 1, borderColor: "rgba(255,255,255,0.08)" },
  dollarSign: { color: Colors.accent, fontSize: 20, fontWeight: "bold", marginRight: 8 },
  budgetInput: { flex: 1, color: "#fff", fontSize: 18, paddingVertical: 14 },
  hint: { color: Colors.textDim, fontSize: 12, marginTop: 6 },
  
  input: { backgroundColor: "rgba(255,255,255,0.05)", borderRadius: 12, padding: 14, color: "#fff", fontSize: 15, borderWidth: 1, borderColor: "rgba(255,255,255,0.08)" },
  multilineInput: { minHeight: 80, textAlignVertical: "top" },
  
  previewBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 20, paddingVertical: 14, borderRadius: 12, borderWidth: 1.5, borderColor: Colors.accent },
  previewBtnText: { color: Colors.accent, fontSize: 15, fontWeight: "700" },
  
  submitBtn: { backgroundColor: Colors.primary, borderRadius: 14, paddingVertical: 16, alignItems: "center", marginTop: 16 },
  submitBtnDisabled: { opacity: 0.5 },
  submitBtnText: { color: "#fff", fontSize: 16, fontWeight: "bold" },
  
  infoBox: { flexDirection: "row", alignItems: "flex-start", gap: 10, backgroundColor: "rgba(255,183,3,0.08)", borderRadius: 12, padding: 14, marginTop: 16, borderWidth: 1, borderColor: "rgba(255,183,3,0.15)" },
  infoText: { color: Colors.textSecondary, fontSize: 13, flex: 1, lineHeight: 19 },
  
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "center", alignItems: "center", padding: 20 },
  
  previewModal: { backgroundColor: "#1A1A1A", borderRadius: 20, padding: 24, width: "100%", maxWidth: 400 },
  previewModalTitle: { color: "#fff", fontSize: 18, fontWeight: "bold", textAlign: "center", marginBottom: 16 },
  previewScreen: { width: "100%", aspectRatio: 9 / 16, backgroundColor: "#000", borderRadius: 12, overflow: "hidden", position: "relative" },
  previewVideo: { flex: 1, justifyContent: "center", alignItems: "center" },
  previewOverlay: { position: "absolute", bottom: 100, left: 0, right: 0, alignItems: "center" },
  previewBanner: { backgroundColor: "rgba(0,0,0,0.7)", paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, maxWidth: "90%", alignItems: "center" },
  previewBannerText: { color: "#fff", fontSize: 14, fontWeight: "bold", textAlign: "center" },
  previewLink: { color: Colors.primary, fontSize: 11, marginTop: 4 },
  previewChatOverlay: { position: "absolute", bottom: 60, left: 10, right: 10 },
  previewPinnedChat: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(255,183,3,0.15)", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  previewPinnedText: { color: "#fff", fontSize: 13, flex: 1 },
  previewShoutout: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "rgba(255,183,3,0.15)", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10 },
  previewShoutoutText: { color: "#fff", fontSize: 14, fontWeight: "600" },
  previewDuration: { color: Colors.textSecondary, fontSize: 13, textAlign: "center", marginTop: 12 },
  previewCloseBtn: { marginTop: 16, alignItems: "center", paddingVertical: 12 },
  previewCloseBtnText: { color: Colors.primary, fontSize: 15, fontWeight: "600" },
  
  confirmModal: { backgroundColor: "#1A1A1A", borderRadius: 20, padding: 24, width: "100%", maxWidth: 400 },
  confirmTitle: { color: "#fff", fontSize: 18, fontWeight: "bold", textAlign: "center", marginBottom: 20 },
  confirmRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.06)" },
  confirmLabel: { color: Colors.textSecondary, fontSize: 14 },
  confirmValue: { color: "#fff", fontSize: 14, fontWeight: "600" },
  confirmActions: { flexDirection: "row", gap: 12, marginTop: 24 },
  confirmCancelBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, borderWidth: 1, borderColor: "rgba(255,255,255,0.15)", alignItems: "center" },
  confirmCancelText: { color: "#fff", fontSize: 15, fontWeight: "600" },
  confirmSubmitBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: Colors.primary, alignItems: "center" },
  confirmSubmitText: { color: "#fff", fontSize: 15, fontWeight: "bold" },
});
