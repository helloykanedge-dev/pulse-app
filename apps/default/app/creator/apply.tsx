import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
} from "react-native";
import { useState } from "react";
import { useRouter } from "expo-router";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Colors } from "@/lib/theme";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";

export default function CreatorApplyScreen() {
  const router = useRouter();
  const user = useQuery(api.users.getCurrentUser);
  const applyForCreator = useMutation(api.users.requestCreatorAccess);

  const [instagram, setInstagram] = useState("");
  const [tiktok, setTiktok] = useState("");
  const [twitter, setTwitter] = useState("");
  const [youtube, setYoutube] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const haptic = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const hasAnySocial = !!(instagram.trim() || tiktok.trim() || twitter.trim() || youtube.trim());

  const isPending = user?.creatorApplicationStatus === "pending";
  const isRejected = user?.creatorApplicationStatus === "rejected";
  const isApproved = user?.creatorApplicationStatus === "approved";

  const handleSubmit = async () => {
    if (!hasAnySocial) {
      if (Platform.OS !== "web") {
        Alert.alert("Social Required", "Link at least 1 social account to apply.");
      }
      return;
    }
    haptic();
    setSubmitting(true);
    try {
      await applyForCreator({
        socials: {
          instagram: instagram.trim() || undefined,
          tiktok: tiktok.trim() || undefined,
          twitter: twitter.trim() || undefined,
          youtube: youtube.trim() || undefined,
        },
        note: note.trim() || undefined,
      });
      if (Platform.OS !== "web") {
        Alert.alert("Application Submitted ✨", "We'll review your application and get back to you shortly.");
      }
      router.back();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Something went wrong";
      if (Platform.OS !== "web") Alert.alert("Error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (user === undefined) {
    return (
      <SafeAreaView style={s.container}>
        <ActivityIndicator color={Colors.cyan} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
          {/* Header */}
          <View style={s.header}>
            <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
              <Ionicons name="chevron-back" size={20} color={Colors.text} />
            </TouchableOpacity>
            <Text style={s.headerTitle}>CREATOR APPLICATION</Text>
            <View style={{ width: 36 }} />
          </View>

          {/* Status Banner */}
          {isPending && (
            <View style={s.statusBanner}>
              <Ionicons name="time" size={18} color={Colors.accent} />
              <View style={{ flex: 1 }}>
                <Text style={s.statusTitle}>Application Under Review</Text>
                <Text style={s.statusText}>
                  We're reviewing your application. You'll be notified once approved.
                </Text>
              </View>
            </View>
          )}

          {isRejected && (
            <View style={[s.statusBanner, { borderColor: "rgba(225,6,0,0.2)" }]}>
              <Ionicons name="close-circle" size={18} color={Colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={[s.statusTitle, { color: Colors.primary }]}>
                  Application Not Approved
                </Text>
                <Text style={s.statusText}>
                  {(user as any)?.creatorApplicationNote || "Your application was not approved at this time. You can reapply."}
                </Text>
              </View>
            </View>
          )}

          {isApproved && (
            <View style={[s.statusBanner, { borderColor: "rgba(0,200,100,0.2)" }]}>
              <Ionicons name="checkmark-circle" size={18} color="#00c864" />
              <View style={{ flex: 1 }}>
                <Text style={[s.statusTitle, { color: "#00c864" }]}>
                  Application Approved! 🎉
                </Text>
                <Text style={s.statusText}>
                  You're approved! Head to your profile to start creating.
                </Text>
              </View>
            </View>
          )}

          {!isPending && !isApproved && (
            <>
              {/* Hero */}
              <View style={s.heroCard}>
                <LinearGradient
                  colors={["rgba(225,6,0,0.08)", "rgba(0,240,255,0.04)", "transparent"]}
                  style={s.heroGradient}
                />
                <View style={s.heroIcon}>
                  <Ionicons name="videocam" size={28} color={Colors.primary} />
                </View>
                <Text style={s.heroTitle}>Become a Pulse Creator</Text>
                <Text style={s.heroSubtitle}>
                  Go live, build your community, earn from supporters and brand deals — all from your phone.
                </Text>
              </View>

              {/* Requirements */}
              <View style={s.reqCard}>
                <Text style={s.reqLabel}>REQUIREMENTS</Text>
                <View style={s.reqItem}>
                  <Ionicons name="checkmark-circle" size={16} color={Colors.cyan} />
                  <Text style={s.reqText}>Link at least 1 social account</Text>
                </View>
                <View style={s.reqItem}>
                  <Ionicons name="checkmark-circle" size={16} color={Colors.cyan} />
                  <Text style={s.reqText}>Complete profile (name, bio, photo)</Text>
                </View>
                <View style={s.reqItem}>
                  <Ionicons name="checkmark-circle" size={16} color={Colors.cyan} />
                  <Text style={s.reqText}>Accept Community Guidelines</Text>
                </View>
              </View>

              {/* Tier Info */}
              <View style={s.tierCard}>
                <Text style={s.tierLabel}>CREATOR TIERS</Text>
                <View style={s.tier}>
                  <View style={s.tierDot} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.tierName}>Starter</Text>
                    <Text style={s.tierDesc}>2 hrs/day streaming · Brand rail locked</Text>
                  </View>
                </View>
                <View style={s.tier}>
                  <View style={[s.tierDot, { backgroundColor: Colors.cyan }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.tierName}>Approved</Text>
                    <Text style={s.tierDesc}>8 hrs/day · Brand eligible · Priority support</Text>
                  </View>
                </View>
                <View style={s.tier}>
                  <View style={[s.tierDot, { backgroundColor: Colors.accent }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.tierName}>Pro</Text>
                    <Text style={s.tierDesc}>Unlimited streaming · Verified badge · Featured</Text>
                  </View>
                </View>
              </View>

              {/* Social Links */}
              <Text style={s.sectionLabel}>LINK YOUR SOCIALS</Text>
              <Text style={s.sectionHint}>At least 1 is required. This helps us verify your identity.</Text>

              <View style={s.inputRow}>
                <View style={s.inputIcon}>
                  <Ionicons name="logo-instagram" size={18} color="#E1306C" />
                </View>
                <TextInput
                  style={s.input}
                  placeholder="Instagram username"
                  placeholderTextColor={Colors.textDim}
                  value={instagram}
                  onChangeText={setInstagram}
                  autoCapitalize="none"
                />
              </View>

              <View style={s.inputRow}>
                <View style={s.inputIcon}>
                  <Ionicons name="logo-tiktok" size={18} color="#fff" />
                </View>
                <TextInput
                  style={s.input}
                  placeholder="TikTok username"
                  placeholderTextColor={Colors.textDim}
                  value={tiktok}
                  onChangeText={setTiktok}
                  autoCapitalize="none"
                />
              </View>

              <View style={s.inputRow}>
                <View style={s.inputIcon}>
                  <Ionicons name="logo-twitter" size={18} color="#1DA1F2" />
                </View>
                <TextInput
                  style={s.input}
                  placeholder="X / Twitter handle"
                  placeholderTextColor={Colors.textDim}
                  value={twitter}
                  onChangeText={setTwitter}
                  autoCapitalize="none"
                />
              </View>

              <View style={s.inputRow}>
                <View style={s.inputIcon}>
                  <Ionicons name="logo-youtube" size={18} color="#FF0000" />
                </View>
                <TextInput
                  style={s.input}
                  placeholder="YouTube channel"
                  placeholderTextColor={Colors.textDim}
                  value={youtube}
                  onChangeText={setYoutube}
                  autoCapitalize="none"
                />
              </View>

              {/* Optional note */}
              <Text style={[s.sectionLabel, { marginTop: 20 }]}>TELL US ABOUT YOURSELF</Text>
              <TextInput
                style={[s.input, { height: 80, textAlignVertical: "top", marginBottom: 24 }]}
                placeholder="What kind of content do you create? (Optional)"
                placeholderTextColor={Colors.textDim}
                value={note}
                onChangeText={setNote}
                multiline
              />

              {/* Submit */}
              <TouchableOpacity
                style={[s.submitBtn, !hasAnySocial && s.submitBtnDisabled]}
                onPress={handleSubmit}
                disabled={submitting || !hasAnySocial}
                activeOpacity={0.85}
              >
                {submitting ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <Ionicons name="rocket" size={16} color="#fff" />
                    <Text style={s.submitBtnText}>SUBMIT APPLICATION</Text>
                  </>
                )}
              </TouchableOpacity>

              {!hasAnySocial && (
                <Text style={s.validationHint}>
                  Link at least 1 social account to submit
                </Text>
              )}
            </>
          )}

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  scroll: { paddingHorizontal: 18 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 8,
    backgroundColor: Colors.bgCard, justifyContent: "center", alignItems: "center",
    borderWidth: 1, borderColor: Colors.border,
  },
  headerTitle: {
    fontSize: 14, fontWeight: "900", color: Colors.text, letterSpacing: 2,
  },
  statusBanner: {
    flexDirection: "row", alignItems: "flex-start", gap: 12,
    padding: 16, borderRadius: 14, marginBottom: 16,
    backgroundColor: Colors.bgCard, borderWidth: 1,
    borderColor: "rgba(255,183,3,0.2)",
  },
  statusTitle: { color: Colors.accent, fontSize: 14, fontWeight: "800" },
  statusText: { color: Colors.textSecondary, fontSize: 12, lineHeight: 18, marginTop: 4 },
  heroCard: {
    backgroundColor: Colors.bgCard, borderRadius: 16, padding: 28,
    alignItems: "center", marginBottom: 16, overflow: "hidden",
    borderWidth: 1, borderColor: Colors.borderHolo, position: "relative",
  },
  heroGradient: { position: "absolute", top: 0, left: 0, right: 0, height: 100 },
  heroIcon: {
    width: 60, height: 60, borderRadius: 30, backgroundColor: Colors.primarySoft,
    justifyContent: "center", alignItems: "center", marginBottom: 16,
    borderWidth: 1, borderColor: "rgba(225,6,0,0.2)",
    shadowColor: Colors.primary, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.4, shadowRadius: 14,
  },
  heroTitle: { fontSize: 20, fontWeight: "900", color: Colors.text, letterSpacing: 1, marginBottom: 8 },
  heroSubtitle: { fontSize: 13, color: Colors.textDim, textAlign: "center", lineHeight: 20 },
  reqCard: {
    backgroundColor: Colors.bgCard, borderRadius: 14, padding: 16, marginBottom: 16,
    borderWidth: 1, borderColor: Colors.border,
  },
  reqLabel: { fontSize: 10, fontWeight: "800", color: Colors.textDim, letterSpacing: 1.5, marginBottom: 12 },
  reqItem: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  reqText: { color: Colors.textSecondary, fontSize: 13, fontWeight: "600" },
  tierCard: {
    backgroundColor: Colors.bgCard, borderRadius: 14, padding: 16, marginBottom: 20,
    borderWidth: 1, borderColor: Colors.border,
  },
  tierLabel: { fontSize: 10, fontWeight: "800", color: Colors.textDim, letterSpacing: 1.5, marginBottom: 12 },
  tier: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 12 },
  tierDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.textDim },
  tierName: { color: Colors.text, fontSize: 14, fontWeight: "800" },
  tierDesc: { color: Colors.textDim, fontSize: 11, marginTop: 2 },
  sectionLabel: { fontSize: 10, fontWeight: "800", color: Colors.textDim, letterSpacing: 1.5, marginBottom: 6 },
  sectionHint: { color: Colors.textDim, fontSize: 12, marginBottom: 14 },
  inputRow: {
    flexDirection: "row", alignItems: "center", backgroundColor: Colors.bgCard,
    borderRadius: 10, marginBottom: 8, borderWidth: 1, borderColor: Colors.border,
    overflow: "hidden",
  },
  inputIcon: {
    width: 44, height: 44, justifyContent: "center", alignItems: "center",
    backgroundColor: "rgba(0,240,255,0.03)",
  },
  input: {
    flex: 1, height: 44, color: Colors.text, fontSize: 14,
    paddingHorizontal: 12, backgroundColor: Colors.bgCard,
    borderRadius: 10, borderWidth: 1, borderColor: Colors.border,
  },
  submitBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    backgroundColor: Colors.primary, borderRadius: 10, paddingVertical: 16,
    gap: 8, shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.5, shadowRadius: 16,
  },
  submitBtnDisabled: { opacity: 0.4 },
  submitBtnText: { color: "#fff", fontSize: 14, fontWeight: "900", letterSpacing: 2 },
  validationHint: {
    color: Colors.textDim, fontSize: 12, textAlign: "center", marginTop: 10,
  },
});
