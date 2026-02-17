import { View, Text, Image, TouchableOpacity, StyleSheet, ScrollView, FlatList, Alert, Linking, Platform, Modal, Pressable } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Id } from "@/convex/_generated/dataModel";
import { Colors } from "@/lib/theme";
import { useState } from "react";
import { CommunityTab } from "@/components/CommunityTab";

function getInitials(name?: string | null): string {
  if (!name) return "?";
  return name.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2);
}

export default function UserProfileScreen() {
  const { id } = useLocalSearchParams();
  const userId = (typeof id === "string" ? id : id?.[0]) as Id<"users">;
  const router = useRouter();

  const currentUser = useQuery(api.users.getCurrentUser);
  const user = useQuery(api.users.get, { userId });
  const clips = useQuery(api.clips.listByCreator, { creatorId: userId });
  const streams = useQuery(api.streams.listByCreator, { creatorId: userId });
  
  const isFollowingData = useQuery(api.follows.isFollowing, { creatorId: userId });
  const isFollowing = isFollowingData?.following ?? false;
  const followStreak = isFollowingData?.streak ?? 0;
  const follow = useMutation(api.follows.follow);
  const unfollow = useMutation(api.follows.unfollow);
  const subscribe = useMutation(api.subscriptions.subscribe);
  const isSubscriberData = useQuery(api.subscriptions.checkSubscription, { creatorId: userId });
  const isSubscriber = isSubscriberData?.isSubscribed ?? false;
  const subTier = isSubscriberData?.tier ?? null;
  const subscriberCount = useQuery(api.subscriptions.getSubscriberCount, { creatorId: userId });
  const isFounder = useQuery(api.community.isFoundingSupporter, { creatorId: userId });
  const reportUser = useMutation(api.users.reportUser);
  const blockUser = useMutation(api.users.blockUser);
  
  // Reminders
  const isReminderSet = useQuery(api.reminders.isSet, { creatorId: userId });
  const toggleReminder = useMutation(api.reminders.toggle);

  const isOwner = currentUser && user && currentUser._id === user._id;
  const isCreatorRole = user?.role === "creator" || user?.role === "admin";

  const [showSubModal, setShowSubModal] = useState(false);
  const [activeTab, setActiveTab] = useState<"streams" | "clips" | "about" | "community">("streams");

  const handleFollow = async () => {
    if (!currentUser) {
      router.push("/(auth)/sign-in");
      return;
    }
    if (isFollowing) {
      await unfollow({ creatorId: userId });
    } else {
      await follow({ creatorId: userId });
    }
  };

  const handleSubscribe = async () => {
    if (!currentUser) {
      router.push("/(auth)/sign-in");
      return;
    }
    setShowSubModal(true);
  };

  const confirmSubscribe = async () => {
    try {
      await subscribe({ creatorId: userId, tier: "core_monthly" });
      setShowSubModal(false);
      if (Platform.OS !== "web") {
        Alert.alert("Welcome!", "You're now a Pulse Supporter 🎉");
      }
    } catch {
      if (Platform.OS !== "web") {
        Alert.alert("Error", "Failed to subscribe");
      }
    }
  };

  const handleToggleReminder = async () => {
    if (!currentUser) {
      router.push("/(auth)/sign-in");
      return;
    }
    if (!user) return;
    try {
      const isSet = await toggleReminder({ creatorId: userId });
      if (Platform.OS !== "web") {
        Alert.alert(
          isSet ? "Reminder Set" : "Reminder Removed", 
          isSet ? `You'll be notified when ${user.name} goes live.` : "You won't be notified anymore."
        );
      }
    } catch {
      if (Platform.OS !== "web") Alert.alert("Error", "Failed to update reminder.");
    }
  };

  const handleBlock = async () => {
    if (!currentUser) return;
    if (Platform.OS !== "web") {
      Alert.alert("Block User", "Are you sure?", [
        { text: "Cancel", style: "cancel" },
        {
          text: "Block", style: "destructive",
          onPress: async () => {
            try {
              await blockUser({ blockedUserId: userId });
              router.replace("/(tabs)");
            } catch {
              Alert.alert("Error", "Failed to block user.");
            }
          },
        },
      ]);
    }
  };

  const handleReport = async () => {
    if (!currentUser) return;
    if (Platform.OS !== "web") {
      Alert.alert("Report User", "Report for inappropriate behavior?", [
        { text: "Cancel", style: "cancel" },
        {
          text: "Report",
          onPress: async () => {
            try {
              await reportUser({ reportedUserId: userId, reason: "Inappropriate Content", description: "Reported via app" });
              Alert.alert("Report Submitted", "Thank you for your report.");
            } catch {
              Alert.alert("Error", "Failed to submit report.");
            }
          },
        },
      ]);
    }
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <Text style={styles.loadingText}>Loading profile...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const recentStreams = (streams || []).slice(0, 5);
  const recentClips = (clips || []).slice(0, 6);

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBackBtn}>
          <Ionicons name="chevron-back" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerName} numberOfLines={1}>
          {user.username ? `@${user.username}` : user.name || "Profile"}
        </Text>
        {!isOwner ? (
          <TouchableOpacity
            style={styles.headerBackBtn}
            onPress={() => {
              if (Platform.OS !== "web") {
                Alert.alert("Options", "", [
                  { text: "Report User", onPress: handleReport },
                  { text: "Block User", onPress: handleBlock, style: "destructive" },
                  { text: "Cancel", style: "cancel" },
                ]);
              }
            }}
          >
            <Ionicons name="ellipsis-horizontal" size={18} color="#adadb8" />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 36 }} />
        )}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Avatar + Name */}
        <View style={styles.profileHeader}>
          {user.image ? (
            <Image source={{ uri: user.image }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarInitials}>{getInitials(user.name)}</Text>
            </View>
          )}
          <View style={styles.nameRow}>
            <Text style={styles.name}>{user.name}</Text>
            {user.isVerified && <Ionicons name="checkmark-circle" size={16} color={Colors.primary} />}
            {user.isBrandEligible && <Ionicons name="shield-checkmark" size={16} color={Colors.accent} />}
            {isFounder && (
              <View style={styles.founderBadgeInline}>
                <Text style={styles.founderBadgeInlineText}>⭐ Founding Supporter</Text>
              </View>
            )}
          </View>
          <Text style={styles.handle}>@{user.username || user.email?.split("@")[0]}</Text>
        </View>

        {/* Bio */}
        {user.bio ? <Text style={styles.bio}>{user.bio}</Text> : null}

        {/* Stats — PUBLIC SAFE: follower count + subscriber count ONLY */}
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{user.followersCount || 0}</Text>
            <Text style={styles.statLabel}>Followers</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={styles.statValue}>{subscriberCount || 0}</Text>
            <Text style={styles.statLabel}>Subscribers</Text>
          </View>
          {followStreak > 0 && !isOwner && (
            <>
              <View style={styles.statDivider} />
              <View style={styles.stat}>
                <View style={styles.streakBadge}>
                  <Ionicons name="flame" size={14} color="#FFB703" />
                  <Text style={styles.streakValue}>{followStreak}</Text>
                </View>
                <Text style={styles.statLabel}>Streak</Text>
              </View>
            </>
          )}
        </View>

        {/* Social Links */}
        {user.socialLinks && Object.values(user.socialLinks).some(Boolean) && (
          <View style={styles.socialRow}>
            {user.socialLinks?.instagram ? (
              <TouchableOpacity style={styles.socialPill} onPress={() => Linking.openURL(`https://instagram.com/${user.socialLinks?.instagram}`)}>
                <Ionicons name="logo-instagram" size={16} color="#adadb8" />
              </TouchableOpacity>
            ) : null}
            {user.socialLinks?.tiktok ? (
              <TouchableOpacity style={styles.socialPill} onPress={() => Linking.openURL(`https://tiktok.com/@${user.socialLinks?.tiktok}`)}>
                <Ionicons name="logo-tiktok" size={16} color="#adadb8" />
              </TouchableOpacity>
            ) : null}
            {user.socialLinks?.twitter ? (
              <TouchableOpacity style={styles.socialPill} onPress={() => Linking.openURL(`https://x.com/${user.socialLinks?.twitter}`)}>
                <Ionicons name="logo-twitter" size={16} color="#adadb8" />
              </TouchableOpacity>
            ) : null}
            {user.socialLinks?.youtube ? (
              <TouchableOpacity style={styles.socialPill} onPress={() => Linking.openURL(user.socialLinks?.youtube || "")}>
                <Ionicons name="logo-youtube" size={16} color="#adadb8" />
              </TouchableOpacity>
            ) : null}
            {user.socialLinks?.website ? (
              <TouchableOpacity style={styles.socialPill} onPress={() => Linking.openURL(user.socialLinks?.website?.startsWith("http") ? user.socialLinks.website : `https://${user.socialLinks?.website}`)}>
                <Ionicons name="globe-outline" size={16} color="#adadb8" />
              </TouchableOpacity>
            ) : null}
          </View>
        )}

        {/* Action Buttons — PERMISSION AWARE */}
        <View style={styles.actionRow}>
          {isOwner ? (
            <TouchableOpacity style={styles.editBtn} onPress={() => router.push("/edit-profile")}>
              <Ionicons name="create-outline" size={16} color="#efeff1" />
              <Text style={styles.editBtnText}>Edit Profile</Text>
            </TouchableOpacity>
          ) : (
            <>
              <TouchableOpacity
                style={[styles.followBtn, isFollowing && styles.followingBtn]}
                onPress={handleFollow}
              >
                <Text style={styles.followBtnText}>
                  {isFollowing ? "Following" : "Follow"}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.iconBtn, isReminderSet && styles.iconBtnActive]}
                onPress={handleToggleReminder}
              >
                <Ionicons name={isReminderSet ? "notifications" : "notifications-outline"} size={18} color={isReminderSet ? "#FFB703" : "#adadb8"} />
              </TouchableOpacity>
              {isCreatorRole && !isSubscriber && (
                <TouchableOpacity style={styles.subscribeBtn} onPress={handleSubscribe}>
                  <Ionicons name="flash" size={14} color={Colors.accent} />
                  <Text style={styles.subscribeBtnText}>Subscribe</Text>
                  <Text style={styles.subscribeBtnHint}>HD + Pack</Text>
                </TouchableOpacity>
              )}
            </>
          )}
        </View>
        {/* Helper text under subscribe */}
        {isCreatorRole && !isOwner && !isSubscriber && (
          <Text style={styles.subscribeHelperText}>
            Support this creator and unlock exclusive perks.
          </Text>
        )}

        {/* Subscriber Perks Preview — PUBLIC, shows what you unlock */}
        {isCreatorRole && !isOwner && !isSubscriber && (
          <View style={styles.perksCard}>
            <View style={styles.perksHeader}>
              <View style={styles.perksIconWrap}>
                <Ionicons name="flash" size={14} color={Colors.accent} />
              </View>
              <Text style={styles.perksTitle}>Subscriber Perks</Text>
            </View>
            {[
              { icon: "videocam", label: "HD Unlock", desc: "720p streaming quality", color: "#4CAF50" },
              { icon: "happy", label: "Pulse Pack", desc: "32 exclusive emotes & memes", color: Colors.accent },
              { icon: "shield-checkmark", label: "Supporter Badge", desc: "Visible in live chat", color: "#7C4DFF" },
              { icon: "chatbubbles", label: "Exclusive Chat Access", desc: "Subscriber-only chat (if enabled)", color: "#00BCD4" },
              { icon: "cut", label: "Clip Streams", desc: "Save live moments with watermark", color: "#FF5722" },
              { icon: "lock-open", label: "Members-Only Streams", desc: "Access exclusive content", color: "#2196F3" },
            ].map((perk, i) => (
              <View key={i} style={styles.perkRow}>
                <View style={[styles.perkIconBg, { backgroundColor: `${perk.color}15` }]}>
                  <Ionicons name={perk.icon as never} size={14} color={perk.color} />
                </View>
                <View style={styles.perkTextCol}>
                  <Text style={styles.perkLabel}>{perk.label}</Text>
                  <Text style={styles.perkDesc}>{perk.desc}</Text>
                </View>
              </View>
            ))}
            <TouchableOpacity style={styles.perksSubscribeBtn} onPress={handleSubscribe}>
              <Ionicons name="flash" size={16} color="#fff" />
              <Text style={styles.perksSubscribeBtnText}>Subscribe Now — $4.99/mo</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Active subscriber badge */}
        {isSubscriber && !isOwner && (
          <View style={styles.subscribedBadge}>
            <View style={styles.subscribedBadgeIcon}>
              <Ionicons name="flash" size={14} color="#000" />
            </View>
            <View>
              <Text style={styles.subscribedBadgeText}>
                {subTier === "pro_monthly" ? "Pulse Pro" : "Pulse Supporter"}
              </Text>
              <Text style={styles.subscribedBadgeSub}>
                {subTier === "pro_monthly"
                  ? "All perks · Animated badge · Name glow"
                  : "HD · Pulse Pack · Community · Badge active"}
              </Text>
            </View>
            {isFounder && (
              <View style={styles.founderBadgeInline}>
                <Text style={styles.founderBadgeInlineText}>⭐ Founding Supporter</Text>
              </View>
            )}
          </View>
        )}

        {/* ─── Profile Tabs ─── */}
        {isCreatorRole && (
          <View style={styles.tabBar}>
            {(
              [
                { key: "streams" as const, label: "Streams", icon: "videocam" as const },
                { key: "clips" as const, label: "Clips", icon: "cut" as const },
                { key: "about" as const, label: "About", icon: "person" as const },
                { key: "community" as const, label: "Community", icon: "people" as const },
              ] as const
            ).map((tab) => (
              <TouchableOpacity
                key={tab.key}
                style={[styles.tabItem, activeTab === tab.key && styles.tabItemActive]}
                onPress={() => setActiveTab(tab.key)}
              >
                <Ionicons
                  name={tab.icon}
                  size={16}
                  color={activeTab === tab.key ? Colors.accent : "#555"}
                />
                {tab.key === "community" && !isSubscriber && !isOwner && (
                  <Ionicons name="lock-closed" size={8} color="#555" style={{ marginLeft: 2 }} />
                )}
                <Text
                  style={[
                    styles.tabLabel,
                    activeTab === tab.key && styles.tabLabelActive,
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* ─── Tab Content ─── */}
        {activeTab === "streams" && (
          <>
            {recentStreams.length > 0 ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Recent Streams</Text>
                {recentStreams.map((stream) => (
                  <TouchableOpacity key={stream._id} style={styles.streamItem} onPress={() => router.push(`/stream/${stream._id}`)}>
                    <View style={styles.streamItemLeft}>
                      <View style={[styles.streamDot, { backgroundColor: stream.status === "live" ? Colors.primary : "#333" }]} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.streamItemTitle} numberOfLines={1}>{stream.title || "Untitled"}</Text>
                        <Text style={styles.streamItemMeta}>{stream.category || "No category"} · {stream.viewerCount || 0} viewers</Text>
                      </View>
                    </View>
                    <Text style={[styles.streamItemStatus, stream.status === "live" && { color: Colors.primary }]}>
                      {stream.status === "live" ? "LIVE" : stream.status === "ended" ? "Ended" : stream.status}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              <View style={styles.emptyState}>
                <View style={styles.emptyIcon}>
                  <Ionicons name="videocam-off-outline" size={28} color="#4a4a5a" />
                </View>
                <Text style={styles.emptyTitle}>No streams yet</Text>
                <Text style={styles.emptySub}>This creator hasn't streamed yet</Text>
              </View>
            )}
          </>
        )}

        {activeTab === "clips" && (
          <>
            {recentClips.length > 0 ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Clips</Text>
                <FlatList
                  data={recentClips}
                  horizontal
                  renderItem={({ item }) => (
                    <View style={styles.clipCard}>
                      <View style={styles.clipThumb}>
                        <Ionicons name="play-circle" size={24} color="rgba(255,255,255,0.6)" />
                      </View>
                      <Text style={styles.clipTitle} numberOfLines={1}>{item.title}</Text>
                      <Text style={styles.clipViews}>{item.views || 0} views</Text>
                    </View>
                  )}
                  keyExtractor={(item) => item._id}
                  showsHorizontalScrollIndicator={false}
                />
              </View>
            ) : (
              <View style={styles.emptyState}>
                <View style={styles.emptyIcon}>
                  <Ionicons name="cut-outline" size={28} color="#4a4a5a" />
                </View>
                <Text style={styles.emptyTitle}>No clips yet</Text>
                <Text style={styles.emptySub}>Subscribers can clip live moments</Text>
              </View>
            )}
          </>
        )}

        {activeTab === "about" && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>About</Text>
            <Text style={styles.aboutBio}>{user.bio || "No bio yet."}</Text>
            {(user as any).category && (
              <View style={styles.aboutRow}>
                <Ionicons name="folder-open" size={14} color="#666" />
                <Text style={styles.aboutRowText}>{(user as any).category}</Text>
              </View>
            )}
            <View style={styles.aboutRow}>
              <Ionicons name="calendar" size={14} color="#666" />
              <Text style={styles.aboutRowText}>
                Joined {new Date(user._creationTime).toLocaleDateString()}
              </Text>
            </View>
          </View>
        )}

        {activeTab === "community" && (
          <CommunityTab
            creatorId={userId}
            isOwner={!!isOwner}
            isSubscribed={isSubscriber}
            creatorName={user.name || "Creator"}
            onSubscribe={handleSubscribe}
          />
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* ─── Subscription Modal ─── */}
      <SubscriptionModal
        visible={showSubModal}
        onClose={() => setShowSubModal(false)}
        onSubscribe={confirmSubscribe}
        creatorName={user.name || "this creator"}
      />
    </SafeAreaView>
  );
}

// ─── Subscription Modal Component ───
function SubscriptionModal({
  visible,
  onClose,
  onSubscribe,
  creatorName,
}: {
  visible: boolean;
  onClose: () => void;
  onSubscribe: (tier?: string) => void;
  creatorName: string;
}) {
  const [selectedTier, setSelectedTier] = useState<"supporter" | "pro">("supporter");

  const SUPPORTER_PERKS = [
    { icon: "people" as const, label: "Private Community access", color: Colors.accent },
    { icon: "videocam" as const, label: "HD streaming unlock", color: "#4CAF50" },
    { icon: "flash" as const, label: "Pulse Pack emotes & memes", color: Colors.accent },
    { icon: "shield-checkmark" as const, label: "Supporter badge in chat", color: "#7C4DFF" },
    { icon: "cut" as const, label: "Clip live moments", color: "#FF5722" },
    { icon: "lock-open" as const, label: "Members-only streams", color: "#2196F3" },
    { icon: "chatbubble" as const, label: "Priority chat highlight", color: "#00BCD4" },
  ];

  const PRO_PERKS = [
    { icon: "star" as const, label: "Everything in Supporter", color: Colors.accent },
    { icon: "sparkles" as const, label: "Animated Pro badge in chat", color: "#E040FB" },
    { icon: "color-wand" as const, label: "Name glow effect in chat", color: "#FF6D00" },
    { icon: "time" as const, label: "Early access to streams", color: "#00E5FF" },
    { icon: "happy" as const, label: "Exclusive Pro emotes", color: "#76FF03" },
    { icon: "images" as const, label: "Creator custom sticker pack", color: "#FF4081" },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide">
      <Pressable style={modalStyles.overlay} onPress={onClose}>
        <Pressable style={modalStyles.content} onPress={(e) => e.stopPropagation()}>
          <View style={modalStyles.handle} />
          <Text style={modalStyles.title}>Power {creatorName}'s Stream</Text>
          <Text style={modalStyles.subtitle}>Join the community. Get status. Support the creator.</Text>

          {/* Tier selector */}
          <View style={modalStyles.tierRow}>
            <TouchableOpacity
              style={[modalStyles.tierCard, selectedTier === "supporter" && modalStyles.tierCardActive]}
              onPress={() => setSelectedTier("supporter")}
            >
              <Ionicons name="flash" size={18} color={selectedTier === "supporter" ? Colors.accent : "#666"} />
              <Text style={[modalStyles.tierName, selectedTier === "supporter" && modalStyles.tierNameActive]}>Supporter</Text>
              <Text style={[modalStyles.tierPrice, selectedTier === "supporter" && modalStyles.tierPriceActive]}>$4.99/mo</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[modalStyles.tierCard, selectedTier === "pro" && modalStyles.tierCardActivePro]}
              onPress={() => setSelectedTier("pro")}
            >
              <View style={modalStyles.proLabelWrap}>
                <Text style={modalStyles.proLabel}>MOST POPULAR</Text>
              </View>
              <Ionicons name="diamond" size={18} color={selectedTier === "pro" ? "#E040FB" : "#666"} />
              <Text style={[modalStyles.tierName, selectedTier === "pro" && { color: "#E040FB" }]}>Pro</Text>
              <Text style={[modalStyles.tierPrice, selectedTier === "pro" && { color: "#E040FB" }]}>$9.99/mo</Text>
            </TouchableOpacity>
          </View>

          {/* Perks list */}
          <ScrollView style={modalStyles.perksScroll} showsVerticalScrollIndicator={false}>
            {(selectedTier === "supporter" ? SUPPORTER_PERKS : PRO_PERKS).map((perk, i) => (
              <View key={i} style={modalStyles.perkRow}>
                <View style={[modalStyles.perkIcon, { backgroundColor: `${perk.color}15` }]}>
                  <Ionicons name={perk.icon} size={14} color={perk.color} />
                </View>
                <Text style={modalStyles.perkLabel}>{perk.label}</Text>
              </View>
            ))}
          </ScrollView>

          <TouchableOpacity
            style={[modalStyles.subBtn, selectedTier === "pro" && modalStyles.subBtnPro]}
            onPress={() => onSubscribe(selectedTier)}
          >
            <Ionicons name={selectedTier === "pro" ? "diamond" : "flash"} size={16} color="#fff" />
            <Text style={modalStyles.subBtnText}>
              Become a {selectedTier === "pro" ? "Pulse Pro" : "Pulse Supporter"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={onClose} style={modalStyles.cancelBtn}>
            <Text style={modalStyles.cancelText}>Maybe later</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const modalStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "flex-end" },
  content: {
    backgroundColor: "#1a1a1e", borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, paddingBottom: 36, maxHeight: "80%",
  },
  handle: {
    width: 36, height: 4, borderRadius: 2, backgroundColor: "#333",
    alignSelf: "center", marginBottom: 16,
  },
  title: { color: "#fff", fontSize: 20, fontWeight: "800", textAlign: "center" },
  subtitle: { color: "#888", fontSize: 13, textAlign: "center", marginTop: 4, marginBottom: 20 },
  tierRow: { flexDirection: "row", gap: 10, marginBottom: 20 },
  tierCard: {
    flex: 1, borderRadius: 14, padding: 16, alignItems: "center",
    backgroundColor: "#141417", borderWidth: 1.5, borderColor: "#2a2a30",
  },
  tierCardActive: { borderColor: Colors.accent, backgroundColor: "rgba(255,183,3,0.06)" },
  tierCardActivePro: { borderColor: "#E040FB", backgroundColor: "rgba(224,64,251,0.06)" },
  tierName: { color: "#888", fontSize: 14, fontWeight: "700", marginTop: 6 },
  tierNameActive: { color: Colors.accent },
  tierPrice: { color: "#555", fontSize: 12, fontWeight: "600", marginTop: 2 },
  tierPriceActive: { color: Colors.accent },
  proLabelWrap: {
    position: "absolute", top: -8,
    backgroundColor: "#E040FB", borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2,
  },
  proLabel: { color: "#fff", fontSize: 8, fontWeight: "800", letterSpacing: 0.5 },
  perksScroll: { maxHeight: 200, marginBottom: 20 },
  perkRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  perkIcon: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  perkLabel: { color: "#ccc", fontSize: 13, flex: 1 },
  subBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    backgroundColor: Colors.primary, borderRadius: 14, paddingVertical: 16,
  },
  subBtnPro: { backgroundColor: "#7C4DFF" },
  subBtnText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  cancelBtn: { alignItems: "center", paddingVertical: 12 },
  cancelText: { color: "#555", fontSize: 13 },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0e0e10" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { color: "#6b6b7b", fontSize: 14 },
  header: {
    flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: "#1a1a1e",
  },
  headerBackBtn: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.08)",
    justifyContent: "center", alignItems: "center",
  },
  headerName: { flex: 1, textAlign: "center", color: "#efeff1", fontSize: 16, fontWeight: "700" },
  scrollContent: { paddingHorizontal: 16, paddingTop: 16 },
  profileHeader: { alignItems: "center", marginBottom: 12 },
  avatar: {
    width: 80, height: 80, borderRadius: 40, marginBottom: 12,
    borderWidth: 2, borderColor: Colors.primary,
  },
  avatarFallback: { backgroundColor: Colors.primary, justifyContent: "center", alignItems: "center" },
  avatarInitials: { color: "#fff", fontSize: 28, fontWeight: "700" },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 2 },
  name: { fontSize: 20, fontWeight: "bold", color: "#efeff1" },
  handle: { color: "#6b6b7b", fontSize: 13 },
  bio: { color: "#adadb8", fontSize: 13, lineHeight: 18, textAlign: "center", marginBottom: 12, paddingHorizontal: 12 },
  statsRow: {
    flexDirection: "row", backgroundColor: "#141417", borderRadius: 12, padding: 14,
    marginBottom: 12, borderWidth: 1, borderColor: "#1a1a1e",
  },
  stat: { flex: 1, alignItems: "center" },
  statDivider: { width: 1, backgroundColor: "#1f1f23" },
  statValue: { fontSize: 16, fontWeight: "bold", color: "#efeff1" },
  statLabel: { fontSize: 11, color: "#4a4a5a", marginTop: 2 },
  streakBadge: { flexDirection: "row", alignItems: "center", gap: 3 },
  streakValue: { color: "#FFB703", fontSize: 16, fontWeight: "bold" },
  socialRow: { flexDirection: "row", justifyContent: "center", gap: 8, marginBottom: 12 },
  socialPill: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: "#141417",
    justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: "#1a1a1e",
  },
  actionRow: { flexDirection: "row", justifyContent: "center", gap: 8, marginBottom: 16 },
  editBtn: {
    flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#1f1f23",
    paddingHorizontal: 24, paddingVertical: 10, borderRadius: 12,
  },
  editBtnText: { color: "#efeff1", fontSize: 14, fontWeight: "600" },
  followBtn: {
    backgroundColor: Colors.primary, paddingHorizontal: 28, paddingVertical: 10, borderRadius: 12,
  },
  followingBtn: { backgroundColor: "#1f1f23" },
  followBtnText: { color: "#fff", fontWeight: "700", fontSize: 14 },
  iconBtn: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: "#1f1f23",
    justifyContent: "center", alignItems: "center",
  },
  iconBtnActive: { backgroundColor: "rgba(255,183,3,0.15)", borderWidth: 1, borderColor: "rgba(255,183,3,0.3)" },
  subscribeBtn: {
    flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "rgba(255,183,3,0.1)",
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12,
    borderWidth: 1, borderColor: "rgba(255,183,3,0.3)",
  },
  subscribeBtnText: { color: Colors.accent, fontWeight: "700", fontSize: 13 },
  subscribeBtnHint: { color: "rgba(255,183,3,0.6)", fontSize: 10, fontWeight: "600", marginLeft: 2 },
  subscribeHelperText: {
    color: "#4a4a5a", fontSize: 11, textAlign: "center", marginBottom: 14, marginTop: -8,
  },
  perksCard: {
    backgroundColor: "#141417", borderRadius: 16, padding: 18, marginBottom: 16,
    borderWidth: 1, borderColor: "rgba(255,183,3,0.12)",
  },
  perksHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 },
  perksIconWrap: {
    width: 28, height: 28, borderRadius: 10, backgroundColor: "rgba(255,183,3,0.12)",
    alignItems: "center", justifyContent: "center",
  },
  perksTitle: { color: Colors.accent, fontSize: 15, fontWeight: "700" },
  perkRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 7 },
  perkIconBg: {
    width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center",
  },
  perkTextCol: { flex: 1 },
  perkLabel: { color: "#efeff1", fontSize: 13, fontWeight: "600" },
  perkDesc: { color: "#4a4a5a", fontSize: 11, marginTop: 1 },
  perkText: { color: "#adadb8", fontSize: 13 },
  perksSubscribeBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    backgroundColor: Colors.primary, borderRadius: 12, paddingVertical: 13,
    gap: 8, marginTop: 14,
  },
  perksSubscribeBtnText: { color: "#fff", fontWeight: "700", fontSize: 14 },
  subscribedBadge: {
    flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: "rgba(255,183,3,0.08)", borderRadius: 14, padding: 14, marginBottom: 16,
    borderWidth: 1, borderColor: "rgba(255,183,3,0.15)",
  },
  subscribedBadgeIcon: {
    width: 30, height: 30, borderRadius: 15, backgroundColor: Colors.accent,
    alignItems: "center", justifyContent: "center",
  },
  subscribedBadgeText: { color: Colors.accent, fontSize: 14, fontWeight: "700" },
  subscribedBadgeSub: { color: "#4a4a5a", fontSize: 11, marginTop: 2 },
  section: { marginBottom: 16 },
  sectionTitle: {
    fontSize: 11, fontWeight: "700", color: "#4a4a5a", textTransform: "uppercase",
    letterSpacing: 0.5, marginBottom: 8,
  },
  streamItem: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    backgroundColor: "#141417", borderRadius: 10, padding: 12, marginBottom: 3,
    borderWidth: 1, borderColor: "#1a1a1e",
  },
  streamItemLeft: { flexDirection: "row", alignItems: "center", flex: 1, gap: 8 },
  streamDot: { width: 7, height: 7, borderRadius: 4 },
  streamItemTitle: { color: "#efeff1", fontSize: 13, fontWeight: "600" },
  streamItemMeta: { color: "#4a4a5a", fontSize: 11, marginTop: 1 },
  streamItemStatus: { color: "#6b6b7b", fontSize: 11, fontWeight: "600" },
  clipCard: { width: 140, marginRight: 10 },
  clipThumb: {
    width: 140, height: 80, backgroundColor: "#1f1f23", borderRadius: 8, marginBottom: 6,
    justifyContent: "center", alignItems: "center",
  },
  clipTitle: { color: "#efeff1", fontSize: 12, fontWeight: "600" },
  clipViews: { color: "#4a4a5a", fontSize: 11 },
  emptyState: { alignItems: "center", paddingVertical: 40 },
  emptyIcon: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: "#141417",
    justifyContent: "center", alignItems: "center", marginBottom: 12,
  },
  emptyTitle: { color: "#efeff1", fontSize: 15, fontWeight: "700", marginBottom: 4 },
  emptySub: { color: "#4a4a5a", fontSize: 13 },
  // Tab bar
  tabBar: {
    flexDirection: "row", backgroundColor: "#141417", borderRadius: 14, padding: 3,
    marginBottom: 16, borderWidth: 1, borderColor: "#1a1a1e",
  },
  tabItem: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 4, paddingVertical: 10, borderRadius: 11,
  },
  tabItemActive: { backgroundColor: "#1f1f23" },
  tabLabel: { color: "#555", fontSize: 11, fontWeight: "600" },
  tabLabelActive: { color: Colors.accent },
  // Founder badge inline
  founderBadgeInline: {
    marginLeft: "auto",
    backgroundColor: "rgba(255,183,3,0.12)", borderRadius: 8,
    paddingHorizontal: 8, paddingVertical: 3,
  },
  founderBadgeInlineText: { color: Colors.accent, fontSize: 10, fontWeight: "700" },
  // About tab
  aboutBio: { color: "#ccc", fontSize: 14, lineHeight: 20, marginBottom: 12 },
  aboutRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  aboutRowText: { color: "#888", fontSize: 13 },
  // Leaderboard styles
  leaderboard: {
    backgroundColor: "#141417", borderRadius: 16, padding: 18, marginBottom: 16,
    borderWidth: 1, borderColor: "rgba(255,183,3,0.12)",
  },
  leaderboardHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 },
  leaderboardIconWrap: {
    width: 28, height: 28, borderRadius: 10, backgroundColor: "rgba(255,183,3,0.12)",
    alignItems: "center", justifyContent: "center",
  },
  leaderboardTitle: { color: Colors.accent, fontSize: 15, fontWeight: "700" },
  leaderboardRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 7 },
  leaderboardRank: { color: "#FFB703", fontSize: 16, fontWeight: "bold" },
  leaderboardName: { color: "#efeff1", fontSize: 13, fontWeight: "600" },
  leaderboardScore: { color: "#4a4a5a", fontSize: 11 },
});
