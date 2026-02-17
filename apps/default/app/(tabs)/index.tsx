import {
  View,
  Text,
  FlatList,
  Image,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Dimensions,
  Animated,
  Platform,
} from "react-native";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import StreamCard, { Stream, StreamCardSkeleton } from "@/components/StreamCard";
import { Colors } from "@/lib/theme";
import { Id } from "@/convex/_generated/dataModel";
import * as Haptics from "expo-haptics";

const { width } = Dimensions.get("window");

interface Creator {
  _id: Id<"users">;
  name?: string;
  image?: string;
  username?: string | null;
  isVerified?: boolean;
  isBrandEligible?: boolean;
  followersCount?: number;
  avgViewers?: number;
}

const CATEGORIES = [
  { name: "Just Chatting", emoji: "💬", color: "#E10600" },
  { name: "Gaming", emoji: "🎮", color: "#7B61FF" },
  { name: "Music", emoji: "🎵", color: "#FF2D78" },
  { name: "Creative", emoji: "🎨", color: "#FFB703" },
  { name: "Sports", emoji: "⚽", color: "#00E68A" },
  { name: "Travel", emoji: "✈️", color: "#00F0FF" },
  { name: "Tech", emoji: "💻", color: "#8B5CF6" },
  { name: "Others", emoji: "🔮", color: "#F472B6" },
];

function getInitials(name?: string): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.charAt(0).toUpperCase();
}

// Scanning pulse indicator
function ScanPulse({ color = Colors.primary }: { color?: string }) {
  const ring1 = useRef(new Animated.Value(0)).current;
  const ring2 = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop1 = Animated.loop(
      Animated.sequence([
        Animated.timing(ring1, { toValue: 1, duration: 1200, useNativeDriver: true }),
        Animated.timing(ring1, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    );
    const loop2 = Animated.loop(
      Animated.sequence([
        Animated.delay(400),
        Animated.timing(ring2, { toValue: 1, duration: 1200, useNativeDriver: true }),
        Animated.timing(ring2, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    );
    loop1.start();
    loop2.start();
    return () => { loop1.stop(); loop2.stop(); };
  }, [ring1, ring2]);

  return (
    <View style={{ width: 20, height: 20, justifyContent: "center", alignItems: "center", marginRight: 8 }}>
      <Animated.View
        style={{
          position: "absolute",
          width: 20,
          height: 20,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: color,
          opacity: ring1.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
          transform: [{ scale: ring1.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.2] }) }],
        }}
      />
      <Animated.View
        style={{
          position: "absolute",
          width: 20,
          height: 20,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: color,
          opacity: ring2.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
          transform: [{ scale: ring2.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.2] }) }],
        }}
      />
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />
    </View>
  );
}

export default function HomeScreen() {
  const liveStreams = useQuery(api.streams.listLive) || [];
  const featuredCreators = useQuery(api.search.getFeaturedCreators) || [];
  const eligibleCreators =
    useQuery(api.eligibility.discoverEligibleCreators, { sortBy: "recommended" }) || [];
  const user = useQuery(api.users.getCurrentUser);
  const router = useRouter();
  const trendingStreams = useQuery(api.streams.listTrending);

  const featuredIds = new Set(featuredCreators.map((c: Creator) => c._id));
  const dedupedEligible = eligibleCreators
    .filter((c: Creator) => !featuredIds.has(c._id))
    .slice(0, 10);

  useEffect(() => {
    if (user && user.role === "admin") {
      router.replace("/admin/dashboard");
    }
  }, [user, router]);

  const haptic = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} bounces>
        {/* ─── Header ─── */}
        <View style={styles.header}>
          <View style={styles.logoRow}>
            <Text style={styles.logo}>PULSE</Text>
            <View style={styles.logoDotOuter}>
              <View style={styles.logoDot} />
            </View>
          </View>
          <View style={styles.statusPill}>
            <View style={styles.statusDot} />
            <Text style={styles.statusText}>ONLINE</Text>
          </View>
        </View>

        {/* ─── Trending ─── */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionIcon}>◈</Text>
            <Text style={styles.sectionTitle}>TRENDING</Text>
            <TouchableOpacity onPress={() => { haptic(); router.push("/(tabs)/browse"); }}>
              <Text style={styles.seeAll}>VIEW ALL →</Text>
            </TouchableOpacity>
          </View>

          {trendingStreams === undefined ? (
            <FlatList
              data={[1, 2, 3]}
              renderItem={() => <StreamCardSkeleton width={width * 0.72} style={{ marginRight: 14 }} />}
              keyExtractor={(item) => String(item)}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalList}
            />
          ) : trendingStreams.length > 0 ? (
            <FlatList
              data={trendingStreams}
              renderItem={({ item, index }: { item: Stream; index: number }) => (
                <StreamCard
                  stream={item}
                  width={index === 0 ? width * 0.8 : width * 0.65}
                  variant={index === 0 ? "hero" : "default"}
                  style={{ marginRight: 14 }}
                />
              )}
              keyExtractor={(item: Stream) => item._id}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalList}
              snapToInterval={width * 0.82}
              decelerationRate="fast"
            />
          ) : null}
        </View>

        {/* ─── Live Now ─── */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <ScanPulse color={Colors.primary} />
            <Text style={styles.sectionTitle}>LIVE NOW</Text>
            {liveStreams.length > 0 && (
              <View style={styles.countBadge}>
                <Text style={styles.countBadgeText}>{liveStreams.length}</Text>
              </View>
            )}
            {liveStreams.length > 0 && (
              <TouchableOpacity onPress={() => { haptic(); router.push("/(tabs)/browse"); }}>
                <Text style={styles.seeAll}>VIEW ALL →</Text>
              </TouchableOpacity>
            )}
          </View>

          {liveStreams.length === 0 ? (
            <View style={styles.emptyLive}>
              <LinearGradient
                colors={["rgba(0,240,255,0.04)", "transparent"]}
                style={styles.emptyLiveGradient}
              >
                <View style={styles.emptyRadar}>
                  <View style={styles.emptyRadarRing} />
                  <View style={styles.emptyRadarInner}>
                    <Ionicons name="radio" size={20} color={Colors.cyan} />
                  </View>
                </View>
                <Text style={styles.emptyLiveTitle}>SCANNING FOR STREAMS</Text>
                <Text style={styles.emptyLiveSubtitle}>
                  No active broadcasts detected. Check back soon.
                </Text>
              </LinearGradient>
            </View>
          ) : (
            <FlatList
              data={liveStreams}
              renderItem={({ item }: { item: Stream }) => (
                <StreamCard stream={item} width={width * 0.75} style={{ marginRight: 14 }} />
              )}
              keyExtractor={(item: Stream) => item._id}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalList}
            />
          )}
        </View>

        {/* ─── Categories ─── */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Ionicons name="grid" size={13} color={Colors.cyan} style={{ marginRight: 8 }} />
            <Text style={styles.sectionTitle}>CATEGORIES</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 18, gap: 10 }}>
            {CATEGORIES.map((cat) => (
              <TouchableOpacity
                key={cat.name}
                style={styles.categoryCard}
                onPress={() => { haptic(); router.push("/(tabs)/browse"); }}
                activeOpacity={0.85}
              >
                <View style={[styles.categoryInner, { borderColor: cat.color + "20" }]}>
                  <View style={[styles.categoryGlowDot, { backgroundColor: cat.color, shadowColor: cat.color }]} />
                  <Text style={styles.categoryEmoji}>{cat.emoji}</Text>
                  <Text style={[styles.categoryName, { color: cat.color }]}>{cat.name}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* ─── Featured Creators ─── */}
        {featuredCreators.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Ionicons name="diamond" size={13} color={Colors.accent} style={{ marginRight: 8 }} />
              <Text style={styles.sectionTitle}>FEATURED</Text>
            </View>
            <FlatList
              data={featuredCreators}
              renderItem={({ item }: { item: Creator }) => (
                <TouchableOpacity
                  style={styles.creatorCard}
                  onPress={() => { haptic(); router.push(`/user/${item._id}`); }}
                  activeOpacity={0.85}
                >
                  <View style={styles.creatorAvatarRing}>
                    {item.image ? (
                      <Image source={{ uri: item.image }} style={styles.creatorAvatar} />
                    ) : (
                      <View style={[styles.creatorAvatar, styles.creatorAvatarPlaceholder]}>
                        <Text style={styles.creatorAvatarText}>{getInitials(item.name)}</Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.creatorNameRow}>
                    <Text style={styles.creatorName} numberOfLines={1}>
                      {item.name || "Creator"}
                    </Text>
                    {item.isVerified && (
                      <Ionicons name="checkmark-circle" size={10} color={Colors.cyan} />
                    )}
                  </View>
                  <Text style={styles.creatorFollowers}>
                    {item.followersCount || 0}
                  </Text>
                </TouchableOpacity>
              )}
              keyExtractor={(item: Creator) => item._id}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalList}
            />
          </View>
        )}

        {/* ─── Brand Eligible ─── */}
        {dedupedEligible.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Ionicons name="shield-checkmark" size={13} color={Colors.accent} style={{ marginRight: 8 }} />
              <Text style={styles.sectionTitle}>BRAND ELIGIBLE</Text>
              <TouchableOpacity onPress={() => { haptic(); router.push("/brand/discover"); }}>
                <Text style={styles.seeAll}>DISCOVER →</Text>
              </TouchableOpacity>
            </View>
            <FlatList
              data={dedupedEligible}
              renderItem={({ item }: { item: Creator }) => (
                <TouchableOpacity
                  style={styles.creatorCard}
                  onPress={() => { haptic(); router.push(`/user/${item._id}`); }}
                  activeOpacity={0.85}
                >
                  <View style={[styles.creatorAvatarRing, styles.creatorAvatarRingGold]}>
                    {item.image ? (
                      <Image source={{ uri: item.image }} style={styles.creatorAvatar} />
                    ) : (
                      <View style={[styles.creatorAvatar, styles.creatorAvatarPlaceholder]}>
                        <Text style={styles.creatorAvatarText}>{getInitials(item.name)}</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.creatorName} numberOfLines={1}>
                    {item.name || "Creator"}
                  </Text>
                  <Text style={styles.creatorFollowers}>
                    {item.followersCount || 0}
                  </Text>
                </TouchableOpacity>
              )}
              keyExtractor={(item: Creator) => item._id}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalList}
            />
          </View>
        )}

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  header: {
    paddingHorizontal: 18,
    paddingTop: 4,
    paddingBottom: 18,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  logo: {
    fontSize: 24,
    fontWeight: "900",
    color: Colors.primary,
    letterSpacing: 6,
  },
  logoDotOuter: {
    marginLeft: 4,
    marginTop: -10,
  },
  logoDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: Colors.primary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 8,
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(0,230,138,0.06)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: "rgba(0,230,138,0.12)",
  },
  statusDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.success,
    shadowColor: Colors.success,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
  },
  statusText: {
    color: Colors.success,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  section: {
    marginBottom: 30,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    marginBottom: 14,
  },
  sectionIcon: {
    fontSize: 14,
    color: Colors.cyan,
    marginRight: 8,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: Colors.textSecondary,
    flex: 1,
    letterSpacing: 1.5,
  },
  seeAll: {
    color: Colors.cyan,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },
  countBadge: {
    backgroundColor: Colors.primarySoft,
    borderRadius: 4,
    minWidth: 22,
    height: 20,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 7,
    marginRight: 10,
    borderWidth: 1,
    borderColor: "rgba(225,6,0,0.15)",
  },
  countBadgeText: {
    color: Colors.primary,
    fontSize: 10,
    fontWeight: "900",
  },
  horizontalList: {
    paddingHorizontal: 18,
  },
  // Empty live state
  emptyLive: {
    marginHorizontal: 18,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Colors.borderHolo,
  },
  emptyLiveGradient: {
    paddingVertical: 44,
    alignItems: "center",
  },
  emptyRadar: {
    width: 60,
    height: 60,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  emptyRadarRing: {
    position: "absolute",
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: "rgba(0,240,255,0.12)",
  },
  emptyRadarInner: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.cyanSoft,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(0,240,255,0.15)",
  },
  emptyLiveTitle: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  emptyLiveSubtitle: {
    color: Colors.textDim,
    fontSize: 12,
    marginTop: 4,
  },
  // Categories
  categoryCard: {
    width: 96,
  },
  categoryInner: {
    paddingVertical: 18,
    paddingHorizontal: 8,
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: Colors.bgCard,
  },
  categoryGlowDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginBottom: 8,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 6,
  },
  categoryEmoji: {
    fontSize: 22,
    marginBottom: 6,
  },
  categoryName: {
    fontSize: 10,
    fontWeight: "800",
    textAlign: "center",
    letterSpacing: 0.3,
  },
  // Creator cards
  creatorCard: {
    alignItems: "center",
    width: 80,
    marginRight: 16,
  },
  creatorAvatarRing: {
    borderRadius: 30,
    padding: 2,
    borderWidth: 1.5,
    borderColor: Colors.borderHolo,
    marginBottom: 6,
  },
  creatorAvatarRingGold: {
    borderColor: Colors.accent,
    shadowColor: Colors.accent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  creatorAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: Colors.bgCard,
  },
  creatorAvatarPlaceholder: {
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.bgElevated,
  },
  creatorAvatarText: {
    color: Colors.cyan,
    fontSize: 16,
    fontWeight: "800",
  },
  creatorNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  creatorName: {
    color: Colors.text,
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
    maxWidth: 70,
    letterSpacing: 0.2,
  },
  creatorFollowers: {
    color: Colors.textDim,
    fontSize: 10,
    marginTop: 1,
    letterSpacing: 0.3,
  },
});
