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

const PLANS = [
  {
    id: "basic" as const,
    name: "Brand Pro",
    price: "$299/mo",
    features: [
      "Full creator database access",
      "Advanced filters (followers, viewers, category)",
      "Unlimited promotion offers",
      "Deal split preview",
      "Priority support",
    ],
    missing: ["Campaign analytics dashboard"],
  },
  {
    id: "premium" as const,
    name: "Brand Premium",
    price: "$999/mo",
    features: [
      "Everything in Brand Pro",
      "Campaign analytics dashboard",
      "Performance reports per campaign",
      "ROI tracking & insights",
      "Dedicated account manager",
      "Custom commission rates",
    ],
    missing: [],
  },
];

export default function BrandSubscribeScreen() {
  const router = useRouter();
  const brandSub = useQuery(api.brandInfra.getBrandSubscription);
  const subscribeBrand = useMutation(api.brandInfra.subscribeBrand);

  const handleSubscribe = async (plan: "basic" | "premium") => {
    haptic();
    try {
      await subscribeBrand({ plan });
      router.back();
    } catch (e) {
      console.error("Subscribe error:", e);
    }
  };

  if (brandSub === undefined) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={Colors.cyan} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Brand Plans</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Current status */}
        {brandSub?.isSubscribed && (
          <View style={styles.currentPlan}>
            <Ionicons name="checkmark-circle" size={18} color={Colors.success} />
            <Text style={styles.currentPlanText}>
              Currently on <Text style={{ color: Colors.accent, fontWeight: "800" }}>{brandSub.plan === "premium" ? "Premium" : "Pro"}</Text>
            </Text>
          </View>
        )}

        {!brandSub?.isSubscribed && (
          <View style={styles.freeNotice}>
            <Ionicons name="information-circle" size={18} color={Colors.textSecondary} />
            <Text style={styles.freeNoticeText}>
              Free tier: Top 10 creators visible · 3 offers/month
            </Text>
          </View>
        )}

        {PLANS.map((plan) => {
          const isActive = brandSub?.isSubscribed && brandSub.plan === plan.id;
          return (
            <View
              key={plan.id}
              style={[styles.planCard, plan.id === "premium" && styles.planCardPremium, isActive && styles.planCardActive]}
            >
              {plan.id === "premium" && (
                <View style={styles.recommendedBadge}>
                  <Text style={styles.recommendedText}>RECOMMENDED</Text>
                </View>
              )}
              <Text style={styles.planName}>{plan.name}</Text>
              <Text style={styles.planPrice}>{plan.price}</Text>

              {plan.features.map((f, i) => (
                <View key={i} style={styles.featureRow}>
                  <Ionicons name="checkmark-circle" size={16} color={Colors.success} />
                  <Text style={styles.featureText}>{f}</Text>
                </View>
              ))}

              {plan.missing.map((f, i) => (
                <View key={`m${i}`} style={styles.featureRow}>
                  <Ionicons name="close-circle" size={16} color={Colors.textDim} />
                  <Text style={[styles.featureText, { color: Colors.textDim }]}>{f}</Text>
                </View>
              ))}

              <TouchableOpacity
                style={[styles.subscribeBtn, isActive && styles.subscribeBtnActive]}
                onPress={() => !isActive && handleSubscribe(plan.id)}
                disabled={isActive}
              >
                <Text style={styles.subscribeBtnText}>
                  {isActive ? "Current Plan" : "Subscribe"}
                </Text>
              </TouchableOpacity>
            </View>
          );
        })}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  loading: { flex: 1, backgroundColor: Colors.bg, justifyContent: "center", alignItems: "center" },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md,
    borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  backBtn: { width: 40, height: 40, borderRadius: Radius.sm, backgroundColor: Colors.bgCard, alignItems: "center", justifyContent: "center" },
  headerTitle: { ...Typography.h2, color: Colors.text },
  scrollContent: { padding: Spacing.lg },

  currentPlan: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: "rgba(0,230,138,0.06)", borderRadius: Radius.md,
    padding: Spacing.md, marginBottom: Spacing.lg,
    borderWidth: 1, borderColor: "rgba(0,230,138,0.15)",
  },
  currentPlanText: { ...Typography.body, color: Colors.text },

  freeNotice: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: Colors.bgCard, borderRadius: Radius.md,
    padding: Spacing.md, marginBottom: Spacing.lg,
    borderWidth: 1, borderColor: Colors.border,
  },
  freeNoticeText: { ...Typography.caption, color: Colors.textSecondary, flex: 1 },

  planCard: {
    backgroundColor: Colors.bgCard, borderRadius: Radius.xl,
    padding: Spacing.xl, marginBottom: Spacing.lg,
    borderWidth: 1, borderColor: Colors.border,
  },
  planCardPremium: {
    borderColor: "rgba(255,183,3,0.2)",
    backgroundColor: "rgba(255,183,3,0.03)",
  },
  planCardActive: {
    borderColor: "rgba(0,230,138,0.3)",
  },
  recommendedBadge: {
    backgroundColor: Colors.accent, borderRadius: Radius.full,
    paddingHorizontal: 12, paddingVertical: 4, alignSelf: "flex-start",
    marginBottom: 12,
  },
  recommendedText: { ...Typography.micro, color: Colors.textOnAccent },
  planName: { ...Typography.h1, color: Colors.text, marginBottom: 4 },
  planPrice: { ...Typography.h2, color: Colors.accent, marginBottom: 16 },

  featureRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  featureText: { ...Typography.body, color: Colors.text },

  subscribeBtn: {
    backgroundColor: Colors.accent, borderRadius: Radius.full,
    paddingVertical: 14, alignItems: "center", marginTop: 16,
  },
  subscribeBtnActive: { backgroundColor: Colors.bgElevated },
  subscribeBtnText: { ...Typography.h3, color: Colors.textOnAccent },
});
