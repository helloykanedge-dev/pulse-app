import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Platform,
} from "react-native";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

const PRO_FEATURES = [
  { icon: "analytics-outline" as const, title: "Advanced Analytics", desc: "30-day avg viewers, revenue breakdown, retention" },
  { icon: "trending-up-outline" as const, title: "Brand Performance Score", desc: "Attract better deals with verified metrics" },
  { icon: "podium-outline" as const, title: "Top Supporter Ranking", desc: "See who supports you most" },
  { icon: "film-outline" as const, title: "Auto Clip Generation", desc: "AI picks your best moments (coming soon)" },
  { icon: "document-text-outline" as const, title: "Performance PDF", desc: "Download reports for sponsors (coming soon)" },
  { icon: "infinite-outline" as const, title: "Unlimited Streaming", desc: "No daily time limits or resolution caps" },
];

export default function CreatorProScreen() {
  const router = useRouter();
  const proStatus = useQuery(api.creatorPro.getCreatorProStatus);
  const subscribePro = useMutation(api.creatorPro.subscribeCreatorPro);

  if (proStatus === undefined) {
    return (
      <SafeAreaView style={s.container}>
        <ActivityIndicator color="#E10600" size="large" style={{ marginTop: 80 }} />
      </SafeAreaView>
    );
  }

  const isActive = proStatus?.isPro;

  const handleSubscribe = async () => {
    try {
      await subscribePro({});
    } catch (e: unknown) {
      console.error(e);
    }
  };

  return (
    <SafeAreaView style={s.container}>
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#efeff1" />
        </TouchableOpacity>

        <View style={s.hero}>
          <View style={s.proBadge}>
            <Ionicons name="diamond" size={28} color="#FFB703" />
          </View>
          <Text style={s.heroTitle}>Creator Pro</Text>
          <Text style={s.heroPrice}>$29/month</Text>
          <Text style={s.heroSub}>Professional tools for serious creators</Text>
        </View>

        {isActive && (
          <View style={s.activeCard}>
            <Ionicons name="checkmark-circle" size={20} color="#22c55e" />
            <Text style={s.activeText}>You're a Pro creator</Text>
          </View>
        )}

        <View style={s.featuresSection}>
          <Text style={s.sectionTitle}>WHAT YOU GET</Text>
          {PRO_FEATURES.map((f, i) => (
            <View key={i} style={s.featureRow}>
              <View style={s.featureIcon}>
                <Ionicons name={f.icon} size={18} color="#FFB703" />
              </View>
              <View style={s.featureText}>
                <Text style={s.featureTitle}>{f.title}</Text>
                <Text style={s.featureDesc}>{f.desc}</Text>
              </View>
            </View>
          ))}
        </View>

        {!isActive ? (
          <TouchableOpacity style={s.subscribeBtn} onPress={handleSubscribe}>
            <Text style={s.subscribeBtnText}>Subscribe to Creator Pro</Text>
          </TouchableOpacity>
        ) : (
          <View style={s.activeBadge}>
            <Ionicons name="checkmark-circle" size={20} color="#00C853" />
            <Text style={s.activeBadgeText}>Creator Pro Active</Text>
          </View>
        )}

        <Text style={s.disclaimer}>
          This is a platform subscription. In production, payment is processed via IAP.
        </Text>

        {!isActive && (
          <TouchableOpacity onPress={() => router.push("/creator/analytics")}>
            <Text style={s.previewLink}>Preview free analytics →</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0e0e10" },
  content: { padding: 16, paddingBottom: 50 },
  backBtn: { marginBottom: 16 },
  hero: { alignItems: "center", marginBottom: 28 },
  proBadge: {
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: "rgba(255,183,3,0.12)",
    justifyContent: "center", alignItems: "center", marginBottom: 14,
  },
  heroTitle: { fontSize: 26, fontWeight: "800", color: "#efeff1" },
  heroPrice: { fontSize: 18, fontWeight: "700", color: "#FFB703", marginTop: 4 },
  heroSub: { color: "#6b6b7b", fontSize: 14, marginTop: 4 },
  activeCard: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: "rgba(34,197,94,0.1)", borderRadius: 12,
    padding: 14, marginBottom: 20, borderWidth: 1, borderColor: "rgba(34,197,94,0.2)",
  },
  activeText: { color: "#22c55e", fontSize: 14, fontWeight: "600" },
  sectionTitle: {
    color: "#6b6b7b", fontSize: 11, fontWeight: "700",
    letterSpacing: 1, marginBottom: 14,
  },
  featuresSection: { marginBottom: 28 },
  featureRow: {
    flexDirection: "row", alignItems: "center", marginBottom: 16,
  },
  featureIcon: {
    width: 40, height: 40, borderRadius: 10,
    backgroundColor: "rgba(255,183,3,0.08)",
    justifyContent: "center", alignItems: "center", marginRight: 14,
  },
  featureText: { flex: 1 },
  featureTitle: { color: "#efeff1", fontSize: 14, fontWeight: "700" },
  featureDesc: { color: "#6b6b7b", fontSize: 12, marginTop: 2 },
  subscribeBtn: {
    backgroundColor: "#FFB703", borderRadius: 14, height: 54,
    justifyContent: "center", alignItems: "center", marginBottom: 12,
  },
  subscribeBtnText: { color: "#0e0e10", fontSize: 16, fontWeight: "800" },
  cancelBtn: {
    borderRadius: 14, height: 54,
    justifyContent: "center", alignItems: "center",
    borderWidth: 1, borderColor: "#E10600", marginBottom: 12,
  },
  cancelBtnText: { color: "#E10600", fontSize: 16, fontWeight: "700" },
  activeBadge: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, backgroundColor: "rgba(0,200,83,0.08)", borderRadius: 14,
    height: 54, marginBottom: 12, borderWidth: 1, borderColor: "rgba(0,200,83,0.2)",
  },
  activeBadgeText: { color: "#00C853", fontSize: 16, fontWeight: "700" },
  disclaimer: { color: "#4a4a5a", fontSize: 11, textAlign: "center", marginTop: 4 },
  previewLink: { color: "#FFB703", fontSize: 13, textAlign: "center", marginTop: 16 },
});
