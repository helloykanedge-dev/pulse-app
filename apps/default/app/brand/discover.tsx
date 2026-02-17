import { View, Text, FlatList, Image, TouchableOpacity, StyleSheet, TextInput, ActivityIndicator, Platform, Alert } from "react-native";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Colors, Radius } from "@/lib/theme";
import { Id } from "@/convex/_generated/dataModel";

const SORT_OPTIONS = [
  { key: "recommended", label: "Recommended" },
  { key: "followers", label: "Most Followers" },
  { key: "viewers", label: "Most Viewers" },
  { key: "active", label: "Most Active" },
];

function getInitials(name?: string | null): string {
  if (!name) return "?";
  return name.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2);
}

interface EligibleCreator {
  _id: Id<"users">;
  name?: string;
  username?: string | null;
  image?: string;
  bio?: string;
  followersCount: number;
  avgViewers: number;
  totalMinutes: number;
  streamsCount: number;
  isVerified?: boolean;
  isBrandEligible: boolean;
  minBrandOffer: number;
}

export default function BrandDiscoverScreen() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("recommended");
  const [liveOnly, setLiveOnly] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const creators = useQuery(api.eligibility.discoverEligibleCreators, {
    sortBy,
    liveOnly: liveOnly || undefined,
  });
  const user = useQuery(api.users.getCurrentUser);
  const brandEntitlement = useQuery(api.brandInfra.checkBrandEntitlement, user ? { brandId: user._id } : "skip");
  const shortlist = useMutation(api.promotionRequests.shortlistCreator);

  // Enforce brand tier gating: free brands see top 10 only
  const isFree = !brandEntitlement || brandEntitlement.tier === "free";
  const maxVisible = isFree ? 10 : 9999;

  const filtered = (creators?.filter((c: EligibleCreator) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (c.name || "").toLowerCase().includes(q) || (c.username || "").toLowerCase().includes(q);
  }) ?? []).slice(0, maxVisible);

  const handleShortlist = async (creatorId: Id<"users">) => {
    if (!user) {
      router.push("/(auth)/sign-in");
      return;
    }
    try {
      await shortlist({ creatorId });
    } catch (e) {
      console.error(e);
    }
  };

  const handleSendOffer = (creatorId: string) => {
    if (!user) {
      if (Platform.OS !== "web") Alert.alert("Sign In", "Please sign in to send offers.");
      router.push("/(auth)/sign-in");
      return;
    }
    // Enforce offer limits for free brands
    if (isFree && brandEntitlement && !brandEntitlement.canSendOffer) {
      if (Platform.OS !== "web") Alert.alert("Offer Limit", "Free tier allows 3 offers/month. Upgrade to Brand Pro for unlimited offers.");
      return;
    }
    router.push(`/brand/promote/${creatorId}`);
  };

  const renderCreator = ({ item }: { item: EligibleCreator }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        {item.image ? (
          <Image source={{ uri: item.image }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarPlaceholder]}>
            <Text style={styles.avatarText}>{getInitials(item.name)}</Text>
          </View>
        )}
        <View style={styles.cardInfo}>
          <View style={styles.nameRow}>
            <Text style={styles.cardName} numberOfLines={1}>{item.name || "Creator"}</Text>
            {item.isVerified && <Ionicons name="checkmark-circle" size={14} color={Colors.primary} />}
          </View>
          <Text style={styles.cardHandle}>@{item.username || "creator"}</Text>
          <View style={styles.eligibleBadge}>
            <Ionicons name="shield-checkmark" size={10} color={Colors.accent} />
            <Text style={styles.eligibleBadgeText}>Brand Eligible</Text>
          </View>
        </View>
        <TouchableOpacity style={styles.shortlistBtn} onPress={() => handleShortlist(item._id)}>
          <Ionicons name="bookmark-outline" size={18} color="#adadb8" />
        </TouchableOpacity>
      </View>

      <View style={styles.metricsRow}>
        <View style={styles.metric}>
          <Text style={styles.metricValue}>{item.followersCount >= 1000 ? `${(item.followersCount / 1000).toFixed(1)}K` : item.followersCount}</Text>
          <Text style={styles.metricLabel}>Followers</Text>
        </View>
        <View style={styles.metricDivider} />
        <View style={styles.metric}>
          <Text style={styles.metricValue}>{item.avgViewers}</Text>
          <Text style={styles.metricLabel}>Avg Viewers</Text>
        </View>
        <View style={styles.metricDivider} />
        <View style={styles.metric}>
          <Text style={styles.metricValue}>{item.streamsCount}</Text>
          <Text style={styles.metricLabel}>Streams/30d</Text>
        </View>
        {item.minBrandOffer > 0 && (
          <>
            <View style={styles.metricDivider} />
            <View style={styles.metric}>
              <Text style={styles.metricValue}>${(item.minBrandOffer / 100).toFixed(0)}+</Text>
              <Text style={styles.metricLabel}>Min Offer</Text>
            </View>
          </>
        )}
      </View>

      <View style={styles.cardActions}>
        <TouchableOpacity style={styles.viewProfileBtn} onPress={() => router.push(`/user/${item._id}`)}>
          <Text style={styles.viewProfileText}>View Profile</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.sendOfferBtn} onPress={() => handleSendOffer(item._id)}>
          <Ionicons name="send" size={14} color="#fff" />
          <Text style={styles.sendOfferText}>Send Offer</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.replace("/(tabs)")}
          style={styles.backBtn}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Ionicons name="chevron-back" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Discover Creators</Text>
        <TouchableOpacity onPress={() => setShowFilters(!showFilters)} style={styles.filterBtn}>
          <Ionicons name="options" size={20} color={showFilters ? Colors.accent : "#adadb8"} />
        </TouchableOpacity>
      </View>

      {/* Positioning Banner */}
      <View style={styles.positioningBanner}>
        <Ionicons name="globe-outline" size={16} color={Colors.accent} />
        <Text style={styles.positioningText}>
          Pulse connects brands with eligible live creators in emerging markets.
        </Text>
      </View>

      {/* Brand Plan CTA */}
      {isFree && user && (
        <TouchableOpacity
          style={styles.brandPlanBanner}
          onPress={() => router.push("/brand/subscribe")}
        >
          <Ionicons name="diamond" size={16} color={Colors.accent} />
          <Text style={styles.brandPlanText}>
            Showing top {maxVisible} creators · <Text style={{ color: Colors.accent, fontWeight: "800" }}>Upgrade to Brand Pro</Text> for full access
          </Text>
          <Ionicons name="chevron-forward" size={16} color={Colors.accent} />
        </TouchableOpacity>
      )}

      {/* Search */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={18} color="#6b6b7b" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search eligible creators..."
          placeholderTextColor={Colors.textDim}
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch("")}>
            <Ionicons name="close-circle" size={18} color="#6b6b7b" />
          </TouchableOpacity>
        )}
      </View>

      {/* Filters */}
      {showFilters && (
        <View style={styles.filtersPanel}>
          <Text style={styles.filterLabel}>Sort By</Text>
          <View style={styles.sortRow}>
            {SORT_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt.key}
                style={[styles.sortChip, sortBy === opt.key && styles.sortChipActive]}
                onPress={() => setSortBy(opt.key)}
              >
                <Text style={[styles.sortChipText, sortBy === opt.key && styles.sortChipTextActive]}>{opt.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity style={styles.toggleRow} onPress={() => setLiveOnly(!liveOnly)}>
            <Text style={styles.filterLabel}>Live Now Only</Text>
            <View style={[styles.toggle, liveOnly && styles.toggleOn]}>
              <View style={[styles.toggleKnob, liveOnly && styles.toggleKnobOn]} />
            </View>
          </TouchableOpacity>
        </View>
      )}

      {creators === undefined ? (
        <View style={styles.center}><ActivityIndicator color={Colors.primary} /></View>
      ) : (
        <FlatList
          data={filtered}
          renderItem={renderCreator}
          keyExtractor={(item: EligibleCreator) => item._id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <Ionicons name="people-outline" size={32} color={Colors.textDim} />
              </View>
              <Text style={styles.emptyTitle}>No eligible creators yet</Text>
              <Text style={styles.emptySub}>Creators unlock brand access after meeting streaming requirements.</Text>
            </View>
          }
          ListHeaderComponent={
            <View>
              {filtered.length > 0 && (
                <Text style={styles.resultCount}>{filtered.length} eligible creator{filtered.length !== 1 ? "s" : ""}</Text>
              )}
              <View style={styles.executionHint}>
                <Ionicons name="layers-outline" size={14} color={Colors.accent} />
                <Text style={styles.executionHintText}>
                  Offers execute in-platform — overlay, pinned link, and shoutout during live streams.
                </Text>
              </View>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: {
    flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.bgCard,
    justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: Colors.border,
  },
  headerTitle: { flex: 1, textAlign: "center", color: Colors.text, fontSize: 16, fontWeight: "700", letterSpacing: 0.3 },
  filterBtn: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.bgCard,
    justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: Colors.border,
  },
  positioningBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(245,180,0,0.06)",
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(245,180,0,0.1)",
  },
  positioningText: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  executionHint: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.bgElevated,
    borderRadius: Radius.sm,
    padding: 10,
    gap: 8,
    marginBottom: 12,
  },
  executionHintText: {
    flex: 1,
    color: Colors.textDim,
    fontSize: 11,
    lineHeight: 16,
  },
  searchContainer: {
    flexDirection: "row", alignItems: "center", backgroundColor: Colors.bgCard, marginHorizontal: 12,
    marginVertical: 10, borderRadius: Radius.sm, paddingHorizontal: 12, paddingVertical: 10,
    borderWidth: 1, borderColor: Colors.border, gap: 8,
  },
  searchInput: { flex: 1, color: Colors.text, fontSize: 14 },
  filtersPanel: { paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: Colors.border },
  filterLabel: { color: Colors.textDim, fontSize: 11, fontWeight: "700", textTransform: "uppercase", marginBottom: 6, letterSpacing: 0.5 },
  sortRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 12 },
  sortChip: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.sm, backgroundColor: Colors.bgCard,
    borderWidth: 1, borderColor: Colors.border,
  },
  sortChipActive: { backgroundColor: Colors.primarySoft, borderColor: Colors.primary },
  sortChipText: { color: Colors.textDim, fontSize: 12, fontWeight: "600" },
  sortChipTextActive: { color: Colors.primary },
  toggleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  toggle: {
    width: 40, height: 22, borderRadius: 11, backgroundColor: Colors.bgElevated, justifyContent: "center", paddingHorizontal: 2,
  },
  toggleOn: { backgroundColor: Colors.success },
  toggleKnob: { width: 18, height: 18, borderRadius: 9, backgroundColor: Colors.textDim },
  toggleKnobOn: { backgroundColor: "#fff", alignSelf: "flex-end" as const },
  listContent: { padding: 12 },
  resultCount: { color: Colors.textDim, fontSize: 12, fontWeight: "600", marginBottom: 8 },
  card: {
    backgroundColor: Colors.bgCard, borderRadius: Radius.lg, padding: 16, marginBottom: 10,
    borderWidth: 1, borderColor: Colors.border,
  },
  cardHeader: { flexDirection: "row" as const, alignItems: "center" as const, marginBottom: 14 },
  avatar: { width: 48, height: 48, borderRadius: 24, marginRight: 12, borderWidth: 2, borderColor: Colors.borderHolo },
  avatarPlaceholder: { backgroundColor: Colors.bgElevated, justifyContent: "center" as const, alignItems: "center" as const },
  avatarText: { color: Colors.textSecondary, fontSize: 16, fontWeight: "700" as const },
  cardInfo: { flex: 1 },
  nameRow: { flexDirection: "row" as const, alignItems: "center" as const, gap: 4 },
  cardName: { color: Colors.text, fontSize: 15, fontWeight: "700" as const },
  cardHandle: { color: Colors.textDim, fontSize: 12 },
  eligibleBadge: {
    flexDirection: "row" as const, alignItems: "center" as const, backgroundColor: "rgba(245,180,0,0.1)",
    paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, gap: 4, alignSelf: "flex-start" as const, marginTop: 4,
  },
  eligibleBadgeText: { color: Colors.accent, fontSize: 10, fontWeight: "700" as const },
  shortlistBtn: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.bgElevated,
    justifyContent: "center" as const, alignItems: "center" as const,
  },
  metricsRow: {
    flexDirection: "row" as const, backgroundColor: Colors.bg, borderRadius: Radius.sm, padding: 12, marginBottom: 14,
  },
  metric: { flex: 1, alignItems: "center" as const },
  metricDivider: { width: 1, backgroundColor: Colors.border },
  metricValue: { color: Colors.text, fontSize: 14, fontWeight: "700" as const },
  metricLabel: { color: Colors.textDim, fontSize: 10, marginTop: 2 },
  cardActions: { flexDirection: "row" as const, gap: 8 },
  viewProfileBtn: {
    flex: 1, paddingVertical: 10, borderRadius: Radius.sm, backgroundColor: Colors.bgElevated,
    alignItems: "center" as const, borderWidth: 1, borderColor: Colors.border,
  },
  viewProfileText: { color: Colors.text, fontSize: 13, fontWeight: "600" as const },
  sendOfferBtn: {
    flex: 1, flexDirection: "row" as const, paddingVertical: 10, borderRadius: Radius.sm,
    backgroundColor: Colors.primary, alignItems: "center" as const, justifyContent: "center" as const, gap: 6,
  },
  sendOfferText: { color: "#fff", fontSize: 13, fontWeight: "600" as const },
  emptyState: { alignItems: "center" as const, paddingVertical: 60, paddingHorizontal: 30 },
  emptyIcon: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: Colors.bgCard,
    justifyContent: "center" as const, alignItems: "center" as const, marginBottom: 14,
    borderWidth: 1, borderColor: Colors.border,
  },
  emptyTitle: { color: Colors.text, fontSize: 16, fontWeight: "700" as const, marginBottom: 6 },
  emptySub: { color: Colors.textDim, fontSize: 13, textAlign: "center" as const, lineHeight: 19 },
  brandPlanBanner: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    backgroundColor: "rgba(245,180,0,0.06)",
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(245,180,0,0.1)",
  },
  brandPlanText: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
});
