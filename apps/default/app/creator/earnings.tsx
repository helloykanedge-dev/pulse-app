import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from "react-native";
import { useQuery } from "convex/react";
import { useConvexAuth } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Colors, Radius, Spacing, CardStyles } from "@/lib/theme";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { ScreenHeader } from "@/components/ScreenHeader";

// Safe dollar formatter — never returns NaN
function formatCents(cents: number | undefined | null): string {
  const val = typeof cents === "number" && !isNaN(cents) ? cents : 0;
  return `$${(val / 100).toFixed(2)}`;
}

export default function CreatorEarningsScreen() {
  const { isAuthenticated } = useConvexAuth();
  const user = useQuery(api.users.getMe, isAuthenticated ? {} : "skip");
  const earnings = useQuery(api.users.getEarnings, user ? { userId: user._id } : "skip");

  if (user === undefined || earnings === undefined) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  // Safe defaults — never NaN
  const data = {
    pendingPayout: earnings?.pendingPayout ?? 0,
    today: earnings?.today ?? 0,
    week: earnings?.week ?? 0,
    month: earnings?.month ?? 0,
    totalTips: earnings?.totalTips ?? 0,
    totalSponsorships: earnings?.totalSponsorships ?? 0,
    activeSubscriptions: earnings?.activeSubscriptions ?? 0,
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScreenHeader title="Earnings" />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Creator Value Banner */}
        <View style={styles.valueBanner}>
          <Ionicons name="flash" size={14} color={Colors.accent} />
          <Text style={styles.valueBannerText}>
            Pulse helps you earn from subscribers and brand placements — built for emerging markets.
          </Text>
        </View>

        {/* Pending Payout Card */}
        <View style={styles.totalCard}>
          <Text style={styles.totalLabel}>Pending Payout</Text>
          <Text style={styles.totalAmount}>{formatCents(data.pendingPayout)}</Text>
          <Text style={styles.totalHint}>Manual payouts during MVP</Text>
        </View>

        {/* Period Stats */}
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Ionicons name="today-outline" size={16} color={Colors.accent} />
            <Text style={styles.statLabel}>Today</Text>
            <Text style={styles.statValue}>{formatCents(data.today)}</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="calendar-outline" size={16} color={Colors.accent} />
            <Text style={styles.statLabel}>This Week</Text>
            <Text style={styles.statValue}>{formatCents(data.week)}</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="calendar" size={16} color={Colors.accent} />
            <Text style={styles.statLabel}>This Month</Text>
            <Text style={styles.statValue}>{formatCents(data.month)}</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="people" size={16} color={Colors.success} />
            <Text style={styles.statLabel}>Active Subs</Text>
            <Text style={styles.statValue}>{data.activeSubscriptions}</Text>
          </View>
        </View>

        {/* Revenue Breakdown */}
        <View style={styles.breakdownContainer}>
          <Text style={styles.sectionTitle}>Revenue Breakdown</Text>
          
          <View style={styles.breakdownRow}>
            <View style={styles.breakdownItem}>
              <View style={[styles.breakdownIcon, { backgroundColor: Colors.accentSoft }]}>
                <Ionicons name="gift" size={18} color={Colors.accent} />
              </View>
              <Text style={styles.breakdownLabel}>Total Tips</Text>
            </View>
            <Text style={styles.breakdownValue}>{formatCents(data.totalTips)}</Text>
          </View>

          <View style={[styles.breakdownRow, { borderBottomWidth: 0, marginBottom: 0 }]}>
            <View style={styles.breakdownItem}>
              <View style={[styles.breakdownIcon, { backgroundColor: "rgba(34,197,94,0.1)" }]}>
                <Ionicons name="briefcase" size={18} color={Colors.success} />
              </View>
              <Text style={styles.breakdownLabel}>Sponsorships</Text>
            </View>
            <Text style={styles.breakdownValue}>{formatCents(data.totalSponsorships)}</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  scrollContent: {
    padding: Spacing.lg,
    maxWidth: 600,
    alignSelf: "center",
    width: "100%",
  },
  valueBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.accentSoft,
    borderWidth: 1,
    borderColor: "rgba(245,180,0,0.18)",
    borderRadius: Radius.sm,
    padding: 12,
    marginBottom: Spacing.lg,
  },
  valueBannerText: {
    flex: 1,
    color: Colors.accent,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17,
  },
  totalCard: {
    backgroundColor: Colors.bgCard,
    padding: Spacing.xl,
    borderRadius: CardStyles.borderRadius,
    alignItems: "center",
    marginBottom: 20,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  totalLabel: {
    color: Colors.textMuted,
    fontSize: 13,
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  totalAmount: {
    color: Colors.primary,
    fontSize: 40,
    fontWeight: "800",
  },
  totalHint: {
    color: Colors.textDim,
    fontSize: 11,
    marginTop: 6,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 20,
  },
  statCard: {
    backgroundColor: Colors.bgCard,
    padding: Spacing.lg,
    borderRadius: Radius.md,
    width: "48%",
    flexGrow: 1,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 4,
  },
  statLabel: {
    color: Colors.textMuted,
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  statValue: {
    color: Colors.text,
    fontSize: 20,
    fontWeight: "700",
  },
  breakdownContainer: {
    backgroundColor: Colors.bgCard,
    borderRadius: CardStyles.borderRadius,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  sectionTitle: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 16,
  },
  breakdownRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  breakdownItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  breakdownIcon: {
    width: 36,
    height: 36,
    borderRadius: Radius.sm,
    justifyContent: "center",
    alignItems: "center",
  },
  breakdownLabel: {
    color: Colors.textSecondary,
    fontSize: 15,
  },
  breakdownValue: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: "700",
  },
});
