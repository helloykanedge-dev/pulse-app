import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Platform,
} from "react-native";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Colors, Radius, Spacing, Typography } from "@/lib/theme";
import * as Haptics from "expo-haptics";

const haptic = () => {
  if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
};

function formatCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export default function CreatorAnalyticsScreen() {
  const router = useRouter();
  const analytics = useQuery(api.creatorPro.getCreatorAnalytics);
  const tierStatus = useQuery(api.creatorPro.getCreatorTierStatus);
  const proStatus = useQuery(api.creatorPro.getCreatorProStatus);
  const subscribePro = useMutation(api.creatorPro.subscribeCreatorPro);

  if (analytics === undefined || tierStatus === undefined) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.cyan} />
      </View>
    );
  }

  if (!analytics) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.errorText}>Sign in to view analytics</Text>
      </SafeAreaView>
    );
  }

  const isPro = analytics.isPro;

  const handleUpgrade = async () => {
    haptic();
    try {
      await subscribePro();
    } catch (e) {
      console.error("Failed to subscribe:", e);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Creator Dashboard</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {/* Tier Banner */}
        {tierStatus && (
          <View style={[styles.tierCard, isPro ? styles.tierCardPro : styles.tierCardStarter]}>
            <View style={styles.tierRow}>
              <Ionicons
                name={isPro ? "diamond" : tierStatus.tier === "approved" ? "checkmark-circle" : "layers"}
                size={20}
                color={isPro ? Colors.accent : Colors.cyan}
              />
              <Text style={styles.tierLabel}>
                {isPro ? "CREATOR PRO" : tierStatus.tier === "approved" ? "APPROVED" : "STARTER"}
              </Text>
            </View>
            <Text style={styles.tierMeta}>
              {tierStatus.unlimitedStreaming
                ? "Unlimited streaming · 1080p"
                : `${tierStatus.remainingMinutes} min remaining today · ${tierStatus.maxResolution}`}
            </Text>
            {tierStatus.upgradeRequirements && (
              <Text style={styles.tierUpgrade}>
                Unlock unlimited: {tierStatus.upgradeRequirements.subscribersNeeded > 0
                  ? `${tierStatus.upgradeRequirements.subscribersNeeded} more subscribers`
                  : "Get Creator Pro"}
              </Text>
            )}
            {tierStatus.lowViewerWarning && (
              <View style={styles.warningBadge}>
                <Ionicons name="warning" size={14} color={Colors.warning} />
                <Text style={styles.warningText}>
                  Avg viewers below 3 in last 5 streams
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Revenue Summary */}
        <Text style={styles.sectionTitle}>EARNINGS</Text>
        <View style={styles.statsGrid}>
          <StatCard
            icon="cash"
            label="Total Earnings"
            value={formatCents(analytics.totalEarnings)}
            color={Colors.success}
          />
          <StatCard
            icon="heart"
            label="Tips"
            value={formatCents(analytics.tipsRevenue)}
            color={Colors.primary}
          />
          <StatCard
            icon="people"
            label="Subscriptions"
            value={formatCents(analytics.subscriptionRevenue)}
            color={Colors.electric}
          />
          <StatCard
            icon="briefcase"
            label="Brand Deals"
            value={formatCents(analytics.brandRevenue)}
            color={Colors.accent}
          />
        </View>

        {/* Key Metrics */}
        <Text style={styles.sectionTitle}>METRICS</Text>
        <View style={styles.statsGrid}>
          <StatCard
            icon="people-circle"
            label="Active Subs"
            value={String(analytics.activeSubscribers)}
            color={Colors.cyan}
          />
          <StatCard
            icon="gift"
            label="Tips Received"
            value={String(analytics.totalTipsCount)}
            color={Colors.accent}
          />
          <StatCard
            icon="checkmark-done"
            label="Completed Deals"
            value={String(analytics.completedDeals)}
            color={Colors.success}
          />
          <StatCard
            icon="eye"
            label="Avg Viewers (30d)"
            value={analytics.avgConcurrentViewers30d !== null
              ? String(analytics.avgConcurrentViewers30d)
              : "—"}
            color={Colors.info}
            locked={!isPro}
          />
        </View>

        {/* Pro-Only Section */}
        {isPro && analytics.revenueBreakdown30d && (
          <>
            <Text style={styles.sectionTitle}>30-DAY BREAKDOWN</Text>
            <View style={styles.breakdownCard}>
              <BreakdownRow label="Tips" value={formatCents(analytics.revenueBreakdown30d.tips)} color={Colors.primary} />
              <BreakdownRow label="Subscriptions" value={formatCents(analytics.revenueBreakdown30d.subscriptions)} color={Colors.electric} />
              <BreakdownRow label="Brand Deals" value={formatCents(analytics.revenueBreakdown30d.brands)} color={Colors.accent} />
              <View style={styles.breakdownDivider} />
              <BreakdownRow label="Total (30d)" value={formatCents(analytics.revenueBreakdown30d.total)} color={Colors.success} bold />
            </View>
          </>
        )}

        {isPro && analytics.topSupporters && analytics.topSupporters.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>TOP SUPPORTERS</Text>
            <View style={styles.supportersCard}>
              {analytics.topSupporters.map((s: { rank: number; name: string; totalAmount: number }, i: number) => (
                <View key={i} style={styles.supporterRow}>
                  <Text style={styles.supporterRank}>#{s.rank}</Text>
                  <Text style={styles.supporterName} numberOfLines={1}>{s.name}</Text>
                  <Text style={styles.supporterAmount}>{formatCents(s.totalAmount)}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        {isPro && analytics.brandPerformanceScore !== null && (
          <>
            <Text style={styles.sectionTitle}>BRAND PERFORMANCE</Text>
            <View style={styles.breakdownCard}>
              <View style={styles.scoreRow}>
                <Ionicons name="star" size={18} color={Colors.accent} />
                <Text style={styles.scoreValue}>{analytics.brandPerformanceScore}/100</Text>
                <Text style={styles.scoreLabel}>Deal acceptance rate</Text>
              </View>
              <View style={styles.scoreRow}>
                <Ionicons name="time" size={18} color={Colors.cyan} />
                <Text style={styles.scoreValue}>{analytics.avgStreamDuration ?? 0} min</Text>
                <Text style={styles.scoreLabel}>Avg stream duration</Text>
              </View>
              <View style={styles.scoreRow}>
                <Ionicons name="videocam" size={18} color={Colors.electric} />
                <Text style={styles.scoreValue}>{analytics.streamsLast30d ?? 0}</Text>
                <Text style={styles.scoreLabel}>Streams last 30 days</Text>
              </View>
            </View>
          </>
        )}

        {/* Upgrade CTA for non-Pro */}
        {!isPro && (
          <View style={styles.upgradeCard}>
            <Ionicons name="diamond" size={28} color={Colors.accent} />
            <Text style={styles.upgradeTitle}>Creator Pro</Text>
            <Text style={styles.upgradePrice}>$29/month</Text>
            <Text style={styles.upgradeDesc}>
              Advanced analytics · Revenue breakdown · Top supporters{"\n"}
              Brand performance score · Unlimited streaming · Auto-clips (coming soon)
            </Text>
            <TouchableOpacity style={styles.upgradeBtn} onPress={handleUpgrade}>
              <Text style={styles.upgradeBtnText}>Upgrade to Pro</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function StatCard({ icon, label, value, color, locked }: {
  icon: string; label: string; value: string; color: string; locked?: boolean;
}) {
  return (
    <View style={styles.statCard}>
      <Ionicons name={icon as any} size={18} color={locked ? Colors.textDim : color} />
      <Text style={[styles.statValue, locked && styles.lockedText]}>{locked ? "🔒" : value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function BreakdownRow({ label, value, color, bold }: {
  label: string; value: string; color: string; bold?: boolean;
}) {
  return (
    <View style={styles.breakdownRow}>
      <View style={[styles.breakdownDot, { backgroundColor: color }]} />
      <Text style={[styles.breakdownLabel, bold && { fontWeight: "800" }]}>{label}</Text>
      <Text style={[styles.breakdownValue, bold && { fontWeight: "800", color: Colors.success }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  loadingContainer: { flex: 1, backgroundColor: Colors.bg, justifyContent: "center", alignItems: "center" },
  errorText: { color: Colors.textSecondary, textAlign: "center", marginTop: 60 },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md,
    borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  backBtn: { width: 40, height: 40, borderRadius: Radius.sm, backgroundColor: Colors.bgCard, alignItems: "center", justifyContent: "center" },
  headerTitle: { ...Typography.h2, color: Colors.text },
  scroll: { flex: 1 },
  scrollContent: { padding: Spacing.lg },

  tierCard: {
    borderRadius: Radius.lg, padding: Spacing.lg,
    borderWidth: 1, marginBottom: Spacing.xl,
  },
  tierCardPro: { backgroundColor: "rgba(255,183,3,0.06)", borderColor: "rgba(255,183,3,0.15)" },
  tierCardStarter: { backgroundColor: Colors.bgCard, borderColor: Colors.border },
  tierRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
  tierLabel: { ...Typography.label, color: Colors.text },
  tierMeta: { ...Typography.caption, color: Colors.textSecondary, marginBottom: 4 },
  tierUpgrade: { ...Typography.caption, color: Colors.accent, marginTop: 4 },
  warningBadge: {
    flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8,
    backgroundColor: "rgba(255,183,3,0.08)", borderRadius: Radius.sm, padding: 8,
  },
  warningText: { ...Typography.caption, color: Colors.warning },

  sectionTitle: { ...Typography.label, color: Colors.textSecondary, marginBottom: Spacing.md, marginTop: Spacing.md },

  statsGrid: {
    flexDirection: "row", flexWrap: "wrap", gap: Spacing.sm, marginBottom: Spacing.md,
  },
  statCard: {
    width: "48%" as any, backgroundColor: Colors.bgCard, borderRadius: Radius.md,
    padding: Spacing.md, borderWidth: 1, borderColor: Colors.border, gap: 4,
    flexGrow: 1, flexBasis: "45%",
  },
  statValue: { ...Typography.h2, color: Colors.text },
  statLabel: { ...Typography.micro, color: Colors.textSecondary },
  lockedText: { color: Colors.textDim },

  breakdownCard: {
    backgroundColor: Colors.bgCard, borderRadius: Radius.lg,
    padding: Spacing.lg, borderWidth: 1, borderColor: Colors.border,
    marginBottom: Spacing.md,
  },
  breakdownRow: {
    flexDirection: "row", alignItems: "center", paddingVertical: 8,
  },
  breakdownDot: { width: 8, height: 8, borderRadius: 4, marginRight: 10 },
  breakdownLabel: { ...Typography.body, color: Colors.text, flex: 1 },
  breakdownValue: { ...Typography.body, color: Colors.textSecondary },
  breakdownDivider: { height: 1, backgroundColor: Colors.border, marginVertical: 8 },

  supportersCard: {
    backgroundColor: Colors.bgCard, borderRadius: Radius.lg,
    padding: Spacing.lg, borderWidth: 1, borderColor: Colors.border,
    marginBottom: Spacing.md,
  },
  supporterRow: {
    flexDirection: "row", alignItems: "center", paddingVertical: 8,
  },
  supporterRank: { ...Typography.h3, color: Colors.accent, width: 30 },
  supporterName: { ...Typography.body, color: Colors.text, flex: 1 },
  supporterAmount: { ...Typography.body, color: Colors.success },

  scoreRow: {
    flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8,
  },
  scoreValue: { ...Typography.h3, color: Colors.text, width: 70 },
  scoreLabel: { ...Typography.caption, color: Colors.textSecondary, flex: 1 },

  upgradeCard: {
    backgroundColor: "rgba(255,183,3,0.04)", borderRadius: Radius.xl,
    padding: Spacing.xl, borderWidth: 1, borderColor: "rgba(255,183,3,0.15)",
    alignItems: "center", marginTop: Spacing.xl,
  },
  upgradeTitle: { ...Typography.h1, color: Colors.accent, marginTop: 8 },
  upgradePrice: { ...Typography.h3, color: Colors.text, marginTop: 4 },
  upgradeDesc: {
    ...Typography.caption, color: Colors.textSecondary, textAlign: "center",
    lineHeight: 18, marginTop: 12,
  },
  upgradeBtn: {
    backgroundColor: Colors.accent, borderRadius: Radius.full,
    paddingHorizontal: 32, paddingVertical: 14, marginTop: 16,
  },
  upgradeBtnText: { ...Typography.h3, color: Colors.textOnAccent },
});
