import {
  View,
  Text,
  FlatList,
  Image,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Animated,
  Platform,
} from "react-native";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState, useRef, useEffect } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { Id } from "@/convex/_generated/dataModel";
import { Colors, Radius } from "@/lib/theme";
import * as Haptics from "expo-haptics";

interface Stream {
  _id: Id<"streams">;
  title?: string;
  creatorName?: string;
  creatorId?: Id<"users">;
  creatorImage?: string;
  viewers?: number;
  category?: string;
  thumbnailUrl?: string;
  status?: string;
}

interface Creator {
  _id: Id<"users">;
  name?: string;
  image?: string;
}

const CATEGORIES = [
  { name: "All", emoji: "◎" },
  { name: "Just Chatting", emoji: "💬" },
  { name: "Gaming", emoji: "🎮" },
  { name: "Music", emoji: "🎵" },
  { name: "Creative", emoji: "🎨" },
  { name: "Sports", emoji: "⚽" },
  { name: "Travel", emoji: "✈️" },
  { name: "Tech", emoji: "💻" },
  { name: "Others", emoji: "🔮" },
];

function getInitials(name?: string): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.charAt(0).toUpperCase();
}

function formatViewers(count: number): string {
  if (count >= 1000) return (count / 1000).toFixed(1).replace(/\.0$/, "") + "K";
  return String(count);
}

function SkeletonCard() {
  const shimmer = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, { toValue: 1, duration: 1200, useNativeDriver: true }),
        Animated.timing(shimmer, { toValue: 0, duration: 1200, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [shimmer]);
  const opacity = shimmer.interpolate({ inputRange: [0, 1], outputRange: [0.06, 0.15] });

  return (
    <View style={styles.streamCard}>
      <Animated.View style={[styles.thumbnailContainer, { backgroundColor: "#0a0c14", opacity }]} />
      <View style={styles.streamInfo}>
        <Animated.View style={[styles.creatorAvatar, { backgroundColor: "#0a0c14", opacity }]} />
        <View style={styles.streamMeta}>
          <Animated.View style={{ width: "65%", height: 11, borderRadius: 3, backgroundColor: "#0a0c14", opacity, marginBottom: 6 }} />
          <Animated.View style={{ width: "40%", height: 9, borderRadius: 3, backgroundColor: "#0a0c14", opacity }} />
        </View>
      </View>
    </View>
  );
}

function SkeletonCreator() {
  const shimmer = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, { toValue: 1, duration: 1200, useNativeDriver: true }),
        Animated.timing(shimmer, { toValue: 0, duration: 1200, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [shimmer]);
  const opacity = shimmer.interpolate({ inputRange: [0, 1], outputRange: [0.06, 0.15] });

  return (
    <View style={styles.offlineCreator}>
      <Animated.View style={[styles.offlineAvatar, { backgroundColor: "#0a0c14", opacity }]} />
      <Animated.View style={{ width: 48, height: 8, borderRadius: 3, backgroundColor: "#0a0c14", opacity, marginTop: 4 }} />
    </View>
  );
}

export default function BrowseScreen() {
  const router = useRouter();
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const liveStreams = useQuery(api.streams.listLive, {});
  const allCreators = useQuery(api.users.listCreators, {});
  const searchResults = useQuery(api.users.searchCreators, { searchTerm: searchQuery });

  const isLoading = liveStreams === undefined;

  const filteredStreams =
    liveStreams?.filter(
      (s: Stream) =>
        (selectedCategory === "All" || s.category === selectedCategory) &&
        (searchQuery === "" ||
          (s.title || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
          s.creatorName?.toLowerCase().includes(searchQuery.toLowerCase()))
    ) || [];

  const liveCreatorIds = new Set(
    liveStreams?.map((s: Stream) => s.creatorId).filter((id): id is Id<"users"> => !!id) || []
  );
  const offlineCreators = allCreators?.filter((c: Creator) => !liveCreatorIds.has(c._id)) || [];

  const haptic = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const renderStreamCard = ({ item }: { item: Stream }) => {
    const creatorName = item.creatorName || "Creator";
    const viewers = item.viewers || 0;

    return (
      <TouchableOpacity
        style={styles.streamCard}
        onPress={() => router.push(`/stream/${item._id}`)}
        activeOpacity={0.9}
      >
        <View style={styles.thumbnailContainer}>
          {item.thumbnailUrl ? (
            <Image source={{ uri: item.thumbnailUrl }} style={styles.thumbnailImg} resizeMode="cover" />
          ) : (
            <LinearGradient
              colors={["#080412", "#060810", "#04050a"]}
              style={styles.thumbnail}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              {/* Subtle grid */}
              <View style={styles.gridOverlay}>
                {[0, 1, 2].map((i) => (
                  <View key={`h${i}`} style={[styles.gridH, { top: `${25 + i * 25}%` }]} />
                ))}
              </View>
              <View style={styles.placeholderIcon}>
                <Ionicons name="radio" size={22} color="rgba(0,240,255,0.12)" />
              </View>
            </LinearGradient>
          )}

          <LinearGradient
            colors={["transparent", "rgba(4,5,10,0.5)", "rgba(4,5,10,0.95)"]}
            style={styles.cardGradient}
          />

          {/* LIVE badge */}
          <View style={[styles.liveBadge, item.status === "starting" && { backgroundColor: Colors.accent }]}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>{item.status === "starting" ? "STARTING" : "LIVE"}</Text>
          </View>

          {/* Viewers */}
          {viewers > 0 && (
            <View style={styles.viewersBadge}>
              <Ionicons name="eye" size={10} color={Colors.cyan} />
              <Text style={styles.viewersText}>{formatViewers(viewers)}</Text>
            </View>
          )}

          {/* Bottom overlay */}
          <View style={styles.cardBottomOverlay}>
            {item.category && (
              <View style={styles.categoryOverlay}>
                <Text style={styles.categoryOverlayText}>{item.category}</Text>
              </View>
            )}
            <Text style={styles.cardTitle} numberOfLines={1}>{item.title || "Untitled"}</Text>
          </View>
        </View>

        <View style={styles.streamInfo}>
          {item.creatorImage ? (
            <Image source={{ uri: item.creatorImage }} style={styles.creatorAvatar} />
          ) : (
            <View style={[styles.creatorAvatar, styles.creatorAvatarPlaceholder]}>
              <Text style={styles.avatarInitial}>{getInitials(creatorName)}</Text>
            </View>
          )}
          <View style={styles.streamMeta}>
            <Text style={styles.streamTitle} numberOfLines={1}>{creatorName}</Text>
            <Text style={styles.creatorName}>{viewers > 0 ? `${formatViewers(viewers)} watching` : "Just went live"}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>BROWSE</Text>
        <View style={styles.headerAccent} />
      </View>

      {/* Search */}
      <View style={[styles.searchContainer, searchFocused && styles.searchContainerFocused]}>
        <Ionicons name="search" size={16} color={searchFocused ? Colors.cyan : "#1e2338"} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search streams & creators..."
          placeholderTextColor="#1e2338"
          value={searchQuery}
          onChangeText={setSearchQuery}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setSearchFocused(false)}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery("")}>
            <Ionicons name="close-circle" size={16} color="#1e2338" />
          </TouchableOpacity>
        )}
      </View>

      {/* Category Pills */}
      <View style={styles.categoryListOuter}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={CATEGORIES}
          contentContainerStyle={styles.categoryList}
          keyExtractor={(item) => item.name}
          renderItem={({ item }) => {
            const active = selectedCategory === item.name;
            return (
              <TouchableOpacity
                style={[styles.catChip, active && styles.catChipActive]}
                onPress={() => {
                  haptic();
                  setSelectedCategory(item.name);
                }}
                activeOpacity={0.85}
              >
                <Text style={styles.catChipEmoji}>{item.emoji}</Text>
                <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                  {item.name}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>

      {/* Main content */}
      {isLoading ? (
        <View style={styles.listContent}>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </View>
      ) : (
        <FlatList
          data={filteredStreams}
          keyExtractor={(item: Stream) => item._id}
          renderItem={renderStreamCard}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            filteredStreams.length > 0 ? (
              <View style={styles.sectionHeader}>
                <View style={styles.sectionDot} />
                <Text style={styles.sectionTitle}>
                  LIVE · {filteredStreams.length}
                </Text>
              </View>
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <View style={styles.emptyIconBg}>
                <Ionicons
                  name={searchQuery ? "search-outline" : "radio-outline"}
                  size={26}
                  color={Colors.cyan}
                />
              </View>
              <Text style={styles.emptyTitle}>
                {searchQuery
                  ? `NO RESULTS FOR "${searchQuery.toUpperCase()}"`
                  : selectedCategory === "All"
                    ? "NO ACTIVE BROADCASTS"
                    : `NO ${selectedCategory.toUpperCase()} STREAMS`}
              </Text>
              <Text style={styles.emptySubtitle}>
                {searchQuery
                  ? "Try a different search query"
                  : "Check back soon — creators go live throughout the day"}
              </Text>
            </View>
          }
          ListFooterComponent={
            <View>
              {searchQuery.length > 0 && searchResults && searchResults.length > 0 && (
                <View style={{ marginBottom: 24 }}>
                  <View style={styles.sectionHeader}>
                    <Text style={[styles.sectionTitle, { color: Colors.textSecondary }]}>
                      FOUND CREATORS
                    </Text>
                  </View>
                  <FlatList
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    data={searchResults}
                    keyExtractor={(item: Creator) => item._id}
                    contentContainerStyle={{ paddingHorizontal: 18 }}
                    renderItem={({ item }: { item: Creator }) => (
                      <TouchableOpacity
                        style={styles.offlineCreator}
                        onPress={() => router.push(`/user/${item._id}`)}
                      >
                        {item.image ? (
                          <Image source={{ uri: item.image }} style={styles.offlineAvatar} />
                        ) : (
                          <View style={[styles.offlineAvatar, styles.offlineAvatarPlaceholder]}>
                            <Text style={styles.offlineAvatarText}>{getInitials(item.name)}</Text>
                          </View>
                        )}
                        <Text style={styles.offlineCreatorName} numberOfLines={1}>
                          {item.name || "Creator"}
                        </Text>
                      </TouchableOpacity>
                    )}
                  />
                </View>
              )}

              {offlineCreators.length > 0 && !searchQuery && (
                <View>
                  <View style={[styles.sectionHeader, { marginTop: 24 }]}>
                    <Text style={[styles.sectionTitle, { color: Colors.textDim }]}>CREATORS</Text>
                  </View>
                  {allCreators === undefined ? (
                    <FlatList
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      data={[1, 2, 3, 4]}
                      keyExtractor={(item) => String(item)}
                      contentContainerStyle={{ paddingHorizontal: 18 }}
                      renderItem={() => <SkeletonCreator />}
                    />
                  ) : (
                    <FlatList
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      data={offlineCreators.slice(0, 10)}
                      keyExtractor={(item: Creator) => item._id}
                      contentContainerStyle={{ paddingHorizontal: 18 }}
                      renderItem={({ item }: { item: Creator }) => (
                        <TouchableOpacity
                          style={styles.offlineCreator}
                          onPress={() => router.push(`/user/${item._id}`)}
                        >
                          {item.image ? (
                            <Image source={{ uri: item.image }} style={styles.offlineAvatar} />
                          ) : (
                            <View style={[styles.offlineAvatar, styles.offlineAvatarPlaceholder]}>
                              <Text style={styles.offlineAvatarText}>{getInitials(item.name)}</Text>
                            </View>
                          )}
                          <Text style={styles.offlineCreatorName} numberOfLines={1}>
                            {item.name || "Creator"}
                          </Text>
                        </TouchableOpacity>
                      )}
                    />
                  )}
                </View>
              )}
              <View style={{ height: 40 }} />
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.bg,
  },
  header: {
    paddingHorizontal: 18,
    paddingTop: 4,
    paddingBottom: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: Colors.text,
    letterSpacing: 3,
  },
  headerAccent: {
    width: 32,
    height: 3,
    backgroundColor: Colors.primary,
    borderRadius: 2,
    marginTop: 6,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.bgCard,
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    marginHorizontal: 18,
    marginTop: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  searchContainerFocused: {
    borderColor: Colors.cyan,
  },
  searchInput: {
    flex: 1,
    color: Colors.text,
    paddingVertical: 10,
    paddingHorizontal: 8,
    fontSize: 14,
  },
  categoryList: {
    paddingHorizontal: 18,
    gap: 8,
  },
  categoryListOuter: {
    zIndex: 2,
    backgroundColor: Colors.bg,
    paddingVertical: 8,
  },
  catChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.sm,
    backgroundColor: Colors.bgCard,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 6,
  },
  catChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  catChipEmoji: {
    fontSize: 14,
  },
  catChipText: {
    color: Colors.textMuted,
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  catChipTextActive: {
    color: "#fff",
    fontWeight: "800",
  },
  listContent: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 30,
    gap: 14,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  sectionDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.primary,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: Colors.text,
    letterSpacing: 1.5,
  },
  streamCard: {
    borderRadius: Radius.md,
    overflow: "hidden",
    backgroundColor: Colors.bgCard,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  thumbnailContainer: {
    width: "100%",
    aspectRatio: 16 / 9,
    backgroundColor: Colors.bgElevated,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  thumbnail: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
  },
  thumbnailImg: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  gridOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  gridH: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: "rgba(0,240,255,0.03)",
  },
  placeholderIcon: {
    opacity: 0.6,
  },
  cardGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  liveBadge: {
    position: "absolute",
    top: 10,
    left: 10,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    gap: 4,
  },
  liveDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#fff",
  },
  liveText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  viewersBadge: {
    position: "absolute",
    top: 10,
    right: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  viewersText: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontWeight: "600",
  },
  cardBottomOverlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    padding: 10,
  },
  categoryOverlay: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(0,0,0,0.5)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 3,
    marginBottom: 4,
  },
  categoryOverlayText: {
    color: Colors.cyan,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  cardTitle: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: "700",
  },
  streamInfo: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    gap: 10,
  },
  streamMeta: {
    flex: 1,
  },
  creatorAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.bgElevated,
  },
  creatorAvatarPlaceholder: {
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.bgElevated,
  },
  avatarInitial: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: "700",
  },
  streamTitle: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 2,
  },
  creatorName: {
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: "600",
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
    paddingHorizontal: 30,
  },
  emptyIconBg: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.bgCard,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  emptyTitle: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1,
    textAlign: "center",
    marginBottom: 8,
  },
  emptySubtitle: {
    color: Colors.textMuted,
    fontSize: 12,
    textAlign: "center",
    lineHeight: 18,
  },
  offlineCreator: {
    alignItems: "center",
    marginRight: 16,
    width: 64,
  },
  offlineAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.bgElevated,
  },
  offlineAvatarPlaceholder: {
    justifyContent: "center",
    alignItems: "center",
  },
  offlineAvatarText: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: "700",
  },
  offlineCreatorName: {
    color: Colors.textMuted,
    fontSize: 10,
    fontWeight: "600",
    marginTop: 6,
    textAlign: "center",
  },
  emptyContainer: {
    flex: 1,
    minHeight: 300,
    justifyContent: "center",
    alignItems: "center",
  },
});
