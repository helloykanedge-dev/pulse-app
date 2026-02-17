import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from "react-native";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Colors, Radius, Spacing, CardStyles } from "@/lib/theme";
import { ScreenHeader } from "@/components/ScreenHeader";

const STATUS_CONFIG: Record<string, { color: string; bg: string; icon: string; label: string }> = {
  ELIGIBLE: { color: Colors.success, bg: "rgba(34,197,94,0.12)", icon: "checkmark-circle", label: "Brand Eligible" },
  IN_PROGRESS: { color: Colors.accent, bg: Colors.accentSoft, icon: "time", label: "In Progress" },
  NOT_ELIGIBLE: { color: Colors.textMuted, bg: "rgba(107,107,123,0.12)", icon: "close-circle", label: "Not Eligible" },
  SUSPENDED: { color: Colors.danger, bg: "rgba(239,68,68,0.12)", icon: "ban", label: "Suspended" },
};

export default function BrandEligibilityScreen() {
  const router = useRouter();
  const eligibility = useQuery(api.eligibility.getMyEligibility);
  const evaluate = useMutation(api.eligibility.evaluate);
  const toggleContact = useMutation(api.eligibility.toggleBrandContact);

  if (eligibility === undefined) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}><ActivityIndicator color={Colors.primary} /></View>
      </SafeAreaView>
    );
  }

  if (!eligibility) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <Text style={styles.emptyText}>Sign in to view eligibility</Text>
        </View>
      </SafeAreaView>
    );
  }

  const status = eligibility.status;
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.NOT_ELIGIBLE;
  const checks = eligibility.checks;
  const config = eligibility.config;

  const requirements = [
    {
      key: "followersOk",
      icon: "people",
      label: "Followers",
      current: eligibility.currentFollowers,
      target: config.minFollowers,
      passed: checks.followersOk,
      unit: "",
    },
    {
      key: "liveMinutesOk",
      icon: "videocam",
      label: "Live Minutes (30d)",
      current: eligibility.currentMinutes,
      target: config.minLiveMinutesLast30d,
      passed: checks.liveMinutesOk,
      unit: "min",
    },
    {
      key: "profileOk",
      icon: "person-circle",
      label: "Complete Profile",
      current: [eligibility.hasAvatar, eligibility.hasBio, eligibility.hasUsername].filter(Boolean).length,
      target: 3,
      passed: checks.profileOk,
      detail: !checks.profileOk
        ? `Missing: ${[!eligibility.hasAvatar && "Avatar", !eligibility.hasBio && "Bio (10+ chars)", !eligibility.hasUsername && "Username"].filter(Boolean).join(", ")}`
        : "All complete",
    },
    {
      key: "strikesOk",
      icon: "shield-checkmark",
      label: "No Active Strikes",
      passed: checks.strikesOk,
      detail: checks.strikesOk ? "Clean record" : "Active policy violation",
    },
    {
      key: "accountAgeOk",
      icon: "calendar",
      label: `Account Age (${config.minAccountAgeDays}d)`,
      passed: checks.accountAgeOk,
      detail: checks.accountAgeOk ? "Meets requirement" : `Account must be ${config.minAccountAgeDays}+ days old`,
    },
  ];

  if (config.payoutSetupRequired) {
    requirements.push({
      key: "payoutOk",
      icon: "wallet",
      label: "Payout Setup",
      passed: checks.payoutOk ?? false,
      detail: checks.payoutOk ? "Connected" : "Setup required",
    });
  }

  if (config.minStreamsEnabled) {
    requirements.push({
      key: "streamsCountOk",
      icon: "play-circle",
      label: `Streams (30d)`,
      current: eligibility.currentStreams,
      target: config.minStreamsLast30d,
      passed: checks.streamsCountOk ?? false,
      unit: "",
    });
  }

  const passedCount = requirements.filter((r) => r.passed).length;
  const progress = requirements.length > 0 ? passedCount / requirements.length : 0;

  return (
    <SafeAreaView style={styles.container}>
      <ScreenHeader title="Brand Eligibility" />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Status Badge */}
        <View style={[styles.statusCard, { borderColor: cfg.color + "30" }]}>
          <View style={[styles.statusBadge, { backgroundColor: cfg.bg }]}>
            <Ionicons name={cfg.icon as never} size={20} color={cfg.color} />
            <Text style={[styles.statusText, { color: cfg.color }]}>{cfg.label}</Text>
          </View>

          {status === "ELIGIBLE" && (
            <Text style={styles.statusDesc}>
              You're eligible for brand promotions! Brands can discover you and send offers.
            </Text>
          )}
          {status === "IN_PROGRESS" && (
            <Text style={styles.statusDesc}>
              You're making progress. Complete the remaining requirements below to become eligible.
            </Text>
          )}
          {status === "NOT_ELIGIBLE" && (
            <Text style={styles.statusDesc}>
              Complete the requirements below to become eligible for brand deals.
            </Text>
          )}
          {status === "SUSPENDED" && (
            <>
              <Text style={[styles.statusDesc, { color: Colors.primary }]}>
                Your eligibility has been suspended.
              </Text>
              {eligibility.suspendedReason && (
                <Text style={styles.suspendedReason}>Reason: {eligibility.suspendedReason}</Text>
              )}
            </>
          )}

          <Text style={styles.helperHint}>
            Brands discover eligible creators automatically inside Pulse.
          </Text>

          {/* Progress bar */}
          {status !== "SUSPENDED" && (
            <View style={styles.progressContainer}>
              <View style={styles.progressBar}>
                <View style={[styles.progressFill, { width: `${progress * 100}%`, backgroundColor: cfg.color }]} />
              </View>
              <Text style={styles.progressText}>{passedCount}/{requirements.length} requirements met</Text>
            </View>
          )}
        </View>

        {/* Requirements Checklist */}
        {status !== "SUSPENDED" && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Requirements</Text>
            {requirements.map((req) => (
              <View key={req.key} style={[styles.requirementItem, req.passed && styles.requirementPassed]}>
                <View style={[styles.checkCircle, req.passed && styles.checkCirclePassed]}>
                  {req.passed ? (
                    <Ionicons name="checkmark" size={14} color="#fff" />
                  ) : (
                    <Ionicons name={req.icon as never} size={14} color="#6b6b7b" />
                  )}
                </View>
                <View style={styles.requirementContent}>
                  <Text style={[styles.requirementLabel, req.passed && styles.requirementLabelPassed]}>
                    {req.label}
                  </Text>
                  {"current" in req && req.target !== undefined ? (
                    <Text style={styles.requirementValue}>
                      {req.current}{req.unit ? ` ${req.unit}` : ""} / {req.target}{req.unit ? ` ${req.unit}` : ""}
                    </Text>
                  ) : req.detail ? (
                    <Text style={styles.requirementValue}>{req.detail}</Text>
                  ) : null}
                </View>
                {!req.passed && req.key === "profileOk" && (
                  <TouchableOpacity style={styles.actionBtn} onPress={() => router.push("/edit-profile")}>
                    <Text style={styles.actionBtnText}>Fix</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>
        )}

        {/* Re-evaluate button */}
        {status !== "SUSPENDED" && (
          <TouchableOpacity
            style={styles.evaluateBtn}
            onPress={async () => {
              try {
                await evaluate({});
              } catch (e) {
                console.error(e);
              }
            }}
          >
            <Ionicons name="refresh" size={16} color="#fff" />
            <Text style={styles.evaluateBtnText}>Re-evaluate Eligibility</Text>
          </TouchableOpacity>
        )}

        {/* Brand Contact Toggle */}
        {status === "ELIGIBLE" && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Brand Settings</Text>
            <TouchableOpacity style={styles.toggleItem} onPress={() => toggleContact({})}>
              <View style={styles.toggleContent}>
                <Ionicons name="megaphone" size={18} color={Colors.accent} />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.toggleLabel}>Allow brands to contact me</Text>
                  <Text style={styles.toggleSub}>Brands can discover you and send offers</Text>
                </View>
              </View>
              <View style={[styles.toggleSwitch, eligibility.allowBrandContact && styles.toggleSwitchOn]}>
                <View style={[styles.toggleKnob, eligibility.allowBrandContact && styles.toggleKnobOn]} />
              </View>
            </TouchableOpacity>

            <TouchableOpacity style={styles.menuItem} onPress={() => router.push("/creator/sponsorships")}>
              <Ionicons name="briefcase" size={18} color={Colors.accent} />
              <Text style={styles.menuItemText}>Brand Deals</Text>
              <Ionicons name="chevron-forward" size={16} color="#2a2a2e" />
            </TouchableOpacity>
          </View>
        )}

        {/* What's Unlocked */}
        {status === "ELIGIBLE" && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>What You Unlock</Text>
            {[
              { icon: "eye", text: "Visible in Brand Discovery" },
              { icon: "briefcase", text: "Receive promotion offers from brands" },
              { icon: "shield-checkmark", text: "'Brand Eligible' badge on your profile" },
              { icon: "cash", text: "Earn from brand placements" },
            ].map((item, i) => (
              <View key={i} style={styles.perkRow}>
                <Ionicons name={item.icon as never} size={16} color="#4CAF50" />
                <Text style={styles.perkText}>{item.text}</Text>
              </View>
            ))}
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  emptyText: { color: Colors.textMuted, fontSize: 14 },
  header: {
    flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: "#1a1a1e",
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.08)",
    justifyContent: "center", alignItems: "center",
  },
  headerTitle: { flex: 1, textAlign: "center", color: "#efeff1", fontSize: 16, fontWeight: "700" },
  scrollContent: { padding: Spacing.lg },
  statusCard: {
    backgroundColor: Colors.bgCard, borderRadius: CardStyles.borderRadius, padding: 20, marginBottom: Spacing.lg,
    borderWidth: 1, alignItems: "center",
  },
  statusBadge: {
    flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 8,
    borderRadius: 20, gap: 8, marginBottom: 12,
  },
  statusText: { fontSize: 15, fontWeight: "700" },
  statusDesc: { color: Colors.textSecondary, fontSize: 13, textAlign: "center", lineHeight: 18, marginBottom: 12 },
  suspendedReason: { color: "#ff6b6b", fontSize: 12, fontStyle: "italic", marginBottom: 8 },
  helperHint: { color: Colors.textMuted, fontSize: 11, textAlign: "center", marginTop: 8, fontStyle: "italic" },
  progressContainer: { width: "100%", marginTop: 4 },
  progressBar: { height: 6, backgroundColor: Colors.bgElevated, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 3 },
  progressText: { color: Colors.textDim, fontSize: 11, marginTop: 6, textAlign: "center" },
  section: { marginBottom: 16 },
  sectionLabel: {
    fontSize: 11, fontWeight: "700", color: Colors.textDim, textTransform: "uppercase",
    letterSpacing: 0.5, marginBottom: 8,
  },
  requirementItem: {
    flexDirection: "row", alignItems: "center", backgroundColor: Colors.bgCard, borderRadius: Radius.md,
    padding: 14, marginBottom: 4, borderWidth: 1, borderColor: Colors.border,
  },
  requirementPassed: { borderColor: "rgba(34,197,94,0.2)" },
  checkCircle: {
    width: 28, height: 28, borderRadius: 14, backgroundColor: Colors.bgElevated,
    justifyContent: "center", alignItems: "center", marginRight: 12,
  },
  checkCirclePassed: { backgroundColor: Colors.success },
  requirementContent: { flex: 1 },
  requirementLabel: { color: Colors.text, fontSize: 13, fontWeight: "600" },
  requirementLabelPassed: { color: Colors.success },
  requirementValue: { color: Colors.textMuted, fontSize: 11, marginTop: 2 },
  actionBtn: {
    backgroundColor: Colors.primarySoft, paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.sm,
  },
  actionBtnText: { color: Colors.primary, fontSize: 12, fontWeight: "600" },
  evaluateBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    backgroundColor: Colors.bgElevated, borderRadius: Radius.md, padding: 14, gap: 8, marginBottom: Spacing.lg,
  },
  evaluateBtnText: { color: Colors.text, fontSize: 14, fontWeight: "600" },
  toggleItem: {
    flexDirection: "row", alignItems: "center", backgroundColor: Colors.bgCard, borderRadius: Radius.md,
    padding: 14, marginBottom: 4, borderWidth: 1, borderColor: Colors.border,
  },
  toggleContent: { flex: 1, flexDirection: "row", alignItems: "center" },
  toggleLabel: { color: Colors.text, fontSize: 13, fontWeight: "600" },
  toggleSub: { color: Colors.textMuted, fontSize: 11 },
  toggleSwitch: {
    width: 44, height: 24, borderRadius: 12, backgroundColor: Colors.bgElevated, justifyContent: "center",
    paddingHorizontal: 2,
  },
  toggleSwitchOn: { backgroundColor: Colors.success },
  toggleKnob: { width: 20, height: 20, borderRadius: 10, backgroundColor: Colors.textMuted },
  toggleKnobOn: { backgroundColor: Colors.text, alignSelf: "flex-end" },
  menuItem: {
    flexDirection: "row", alignItems: "center", backgroundColor: Colors.bgCard, borderRadius: Radius.md,
    padding: 14, gap: 10, borderWidth: 1, borderColor: Colors.border,
  },
  menuItemText: { flex: 1, color: Colors.text, fontSize: 13, fontWeight: "600" },
  perkRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
  perkText: { color: Colors.textSecondary, fontSize: 13 },
});
