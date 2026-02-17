import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Platform,
  Linking,
} from "react-native";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { authClient } from "@/lib/auth-client";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Id } from "@/convex/_generated/dataModel";
import { Colors } from "@/lib/theme";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";

const BUILD_VERSION = "v1.0.0-mvp";

export default function ProfileScreen() {
  const user = useQuery(api.users.getCurrentUser);
  const router = useRouter();
  const subscriberCount = useQuery(
    api.subscriptions.getCreatorTotal,
    user ? { creatorId: user._id } : "skip"
  );
  const deleteAccount = useMutation(api.users.deleteAccount);

  const streamLimits = useQuery(
    api.users.getCreatorStreamLimits,
    user?.role === "creator" ? {} : "skip"
  );

  const storageUrl = useQuery(
    api.files.getUrl,
    user?.image && !user.image.startsWith("http")
      ? { storageId: user.image as Id<"_storage"> }
      : "skip"
  );
  const displayImage = storageUrl || user?.image;
  const isCreator = user?.role === "creator" || user?.role === "admin";

  const sponsorships = useQuery(api.sponsorships.listForCreator, isCreator ? {} : "skip");
  const pendingCount = sponsorships?.filter((s) => s.status === "pending").length || 0;

  const recentStreams = useQuery(
    api.streams.listByCreator,
    isCreator && user ? { creatorId: user._id } : "skip"
  );

  const haptic = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleSignOut = async () => {
    try {
      await authClient.signOut();
    } catch (error) {
      console.error("Sign out error:", error);
    }
  };

  const openSocialLink = (type: string, value: string) => {
    let url = value;
    if (type === "instagram") url = `https://instagram.com/${value}`;
    else if (type === "tiktok") url = `https://tiktok.com/@${value}`;
    else if (type === "twitter") url = `https://x.com/${value}`;
    else if (type === "youtube" && !value.startsWith("http")) url = `https://youtube.com/${value}`;
    else if (type === "website" && !value.startsWith("http")) url = `https://${value}`;
    Linking.openURL(url).catch(() => {});
  };

  const handleDeleteAccount = async () => {
    if (Platform.OS !== "web") {
      Alert.alert(
        "Delete Account",
        "This will permanently delete your account and all associated data. This action cannot be undone.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Delete My Account",
            style: "destructive",
            onPress: async () => {
              try {
                await deleteAccount({});
                await authClient.signOut();
              } catch (e) {
                console.error("Delete account error:", e);
                Alert.alert("Error", "Failed to delete account. Please try again.");
              }
            },
          },
        ]
      );
    } else {
      // Web fallback
      if (confirm("This will permanently delete your account and all data. Continue?")) {
        try {
          await deleteAccount({});
          await authClient.signOut();
        } catch (e) {
          console.error("Delete account error:", e);
        }
      }
    }
  };

  if (user === undefined) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.centerContainer}>
          <ActivityIndicator color={Colors.cyan} />
        </View>
      </SafeAreaView>
    );
  }

  if (user === null) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.centerContainer}>
          <View style={styles.authCard}>
            <LinearGradient
              colors={["rgba(0,240,255,0.06)", "rgba(225,6,0,0.04)", "transparent"]}
              style={styles.authGradient}
            />
            <View style={styles.authIconRing}>
              <View style={styles.authIconInner}>
                <Ionicons name="flash" size={24} color={Colors.primary} />
              </View>
            </View>
            <Text style={styles.authTitle}>JOIN PULSE</Text>
            <Text style={styles.authSubtitle}>
              Enter the next generation of live streaming
            </Text>
            <TouchableOpacity
              style={styles.signInButton}
              onPress={() => router.push("/(auth)/sign-in")}
              activeOpacity={0.85}
            >
              <Text style={styles.signInButtonText}>CONNECT</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push("/(auth)/sign-up")}
              style={{ marginTop: 16 }}
            >
              <Text style={styles.createAccountText}>Create account</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const hasSocials = user.socialLinks && Object.values(user.socialLinks).some(Boolean);
  const limitedStreams = recentStreams?.slice(0, 3) || [];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>PROFILE</Text>
          <View style={styles.headerLine} />
          <TouchableOpacity
            onPress={() => { haptic(); router.push("/edit-profile"); }}
            style={styles.editBtn}
            activeOpacity={0.8}
          >
            <Ionicons name="create-outline" size={15} color={Colors.cyan} />
          </TouchableOpacity>
        </View>

        {/* Profile Card */}
        <View style={styles.profileCard}>
          <LinearGradient
            colors={["rgba(0,240,255,0.05)", "rgba(225,6,0,0.03)", "transparent"]}
            style={styles.profileCardGradient}
          />
          <View style={styles.profileRow}>
            <View style={styles.avatarRing}>
              <Image
                source={{ uri: displayImage || "https://via.placeholder.com/56" }}
                style={styles.avatar}
              />
            </View>
            <View style={styles.profileText}>
              <View style={styles.nameRow}>
                <Text style={styles.name} numberOfLines={1}>
                  {user.name}
                </Text>
                {user.isVerified && (
                  <Ionicons name="checkmark-circle" size={14} color={Colors.cyan} style={{ marginLeft: 4 }} />
                )}
                {user.isBrandEligible && (
                  <Ionicons name="shield-checkmark" size={13} color={Colors.accent} style={{ marginLeft: 3 }} />
                )}
              </View>
              <Text style={styles.username}>
                @{user.username || user.email?.split("@")[0]}
              </Text>
            </View>
          </View>

          {user.bio ? <Text style={styles.bio}>{user.bio}</Text> : null}

          {/* Stats */}
          <View style={styles.statsRow}>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{user.followersCount || 0}</Text>
              <Text style={styles.statLabel}>FOLLOWERS</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.stat}>
              <Text style={styles.statValue}>{subscriberCount || 0}</Text>
              <Text style={styles.statLabel}>SUBSCRIBERS</Text>
            </View>
          </View>

          {/* Socials */}
          {hasSocials && (
            <View style={styles.socialRow}>
              {user.socialLinks?.instagram ? (
                <TouchableOpacity style={styles.socialPill} onPress={() => openSocialLink("instagram", user.socialLinks!.instagram!)}>
                  <Ionicons name="logo-instagram" size={14} color={Colors.textSecondary} />
                </TouchableOpacity>
              ) : null}
              {user.socialLinks?.tiktok ? (
                <TouchableOpacity style={styles.socialPill} onPress={() => openSocialLink("tiktok", user.socialLinks!.tiktok!)}>
                  <Ionicons name="logo-tiktok" size={14} color={Colors.textSecondary} />
                </TouchableOpacity>
              ) : null}
              {user.socialLinks?.twitter ? (
                <TouchableOpacity style={styles.socialPill} onPress={() => openSocialLink("twitter", user.socialLinks!.twitter!)}>
                  <Ionicons name="logo-twitter" size={14} color={Colors.textSecondary} />
                </TouchableOpacity>
              ) : null}
              {user.socialLinks?.youtube ? (
                <TouchableOpacity style={styles.socialPill} onPress={() => openSocialLink("youtube", user.socialLinks!.youtube!)}>
                  <Ionicons name="logo-youtube" size={14} color={Colors.textSecondary} />
                </TouchableOpacity>
              ) : null}
              {user.socialLinks?.website ? (
                <TouchableOpacity style={styles.socialPill} onPress={() => openSocialLink("website", user.socialLinks!.website!)}>
                  <Ionicons name="globe-outline" size={14} color={Colors.textSecondary} />
                </TouchableOpacity>
              ) : null}
            </View>
          )}
        </View>

        {/* Become Creator CTA */}
        {!isCreator && (
          <View style={styles.creatorCta}>
            <LinearGradient
              colors={["rgba(225,6,0,0.06)", "rgba(0,240,255,0.03)", "transparent"]}
              style={styles.creatorCtaGradient}
            >
              <View style={styles.creatorCtaIcon}>
                <Ionicons name="videocam" size={22} color={Colors.primary} />
              </View>

              {/* Pending */}
              {user.isCreatorRequestPending || (user as any).creatorApplicationStatus === "pending" ? (
                <>
                  <Text style={styles.creatorCtaTitle}>APPLICATION PENDING</Text>
                  <Text style={styles.creatorCtaSubtitle}>
                    We're reviewing your creator application. You'll be notified once approved.
                  </Text>
                  <View style={[styles.creatorCtaBtn, { backgroundColor: Colors.textDim, opacity: 0.6 }]}>
                    <Ionicons name="time" size={14} color="#FFF" />
                    <Text style={styles.creatorCtaBtnText}>UNDER REVIEW</Text>
                  </View>
                </>
              ) : (user as any).creatorApplicationStatus === "rejected" ? (
                <>
                  <Text style={styles.creatorCtaTitle}>REAPPLY AS CREATOR</Text>
                  <Text style={styles.creatorCtaSubtitle}>
                    {(user as any).creatorApplicationNote || "Your previous application wasn't approved. You can reapply with updated info."}
                  </Text>
                  <TouchableOpacity
                    style={styles.creatorCtaBtn}
                    activeOpacity={0.85}
                    onPress={() => { haptic(); router.push("/creator/apply"); }}
                  >
                    <Ionicons name="refresh" size={14} color="#FFF" />
                    <Text style={styles.creatorCtaBtnText}>REAPPLY</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <Text style={styles.creatorCtaTitle}>BECOME A CREATOR</Text>
                  <Text style={styles.creatorCtaSubtitle}>
                    Go live, build your community, earn from supporters and brand deals.
                  </Text>
                  <TouchableOpacity
                    style={styles.creatorCtaBtn}
                    activeOpacity={0.85}
                    onPress={() => { haptic(); router.push("/creator/apply"); }}
                  >
                    <Ionicons name="flash" size={14} color="#FFF" />
                    <Text style={styles.creatorCtaBtnText}>APPLY NOW</Text>
                  </TouchableOpacity>
                </>
              )}
            </LinearGradient>
          </View>
        )}

        {/* Creator Tools */}
        {isCreator && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>CREATOR TOOLS</Text>

            {/* Creator Tier + Streaming Limits */}
            {streamLimits && (
              <View style={styles.tierBanner}>
                <View style={styles.tierBannerHeader}>
                  <View style={styles.tierPill}>
                    <Ionicons
                      name={streamLimits.tier === "starter" ? "flash-outline" : streamLimits.tier === "pro" ? "star" : "shield-checkmark"}
                      size={12}
                      color={streamLimits.tier === "pro" ? Colors.accent : Colors.cyan}
                    />
                    <Text style={[styles.tierPillText, streamLimits.tier === "pro" && { color: Colors.accent }]}>
                      {(streamLimits.tier || "starter").toUpperCase()} TIER
                    </Text>
                  </View>
                  {streamLimits.tier === "starter" && (
                    <Text style={styles.tierUpgradeHint}>
                      Stream more? Contact admin to upgrade.
                    </Text>
                  )}
                </View>
                <View style={styles.limitBar}>
                  <View
                    style={[
                      styles.limitBarFill,
                      {
                        width: `${Math.min(100, (streamLimits.usedMinutes / streamLimits.maxMinutes) * 100)}%`,
                        backgroundColor:
                          streamLimits.usedMinutes / streamLimits.maxMinutes > 0.8
                            ? Colors.primary
                            : Colors.cyan,
                      },
                    ]}
                  />
                </View>
                <Text style={styles.limitText}>
                  {Math.floor(streamLimits.usedMinutes / 60)}h {streamLimits.usedMinutes % 60}m used / {Math.floor(streamLimits.maxMinutes / 60)}h daily limit
                </Text>
              </View>
            )}

            <View style={styles.creatorValueBanner}>
              <Ionicons name="flash" size={14} color={Colors.accent} />
              <Text style={styles.creatorValueText}>
                Pulse helps you earn from subscribers and brand placements — built for emerging markets.
              </Text>
            </View>
            <MenuItem icon="videocam" iconColor={Colors.primary} label="Go Live" onPress={() => { haptic(); router.push("/creator/go-live"); }} />
            <MenuItem icon="cash" iconColor={Colors.success} label="Earnings" onPress={() => { haptic(); router.push("/creator/earnings"); }} />
            <MenuItem icon="briefcase" iconColor={Colors.accent} label="Brand Deals" badge={pendingCount} onPress={() => { haptic(); router.push("/creator/sponsorships"); }} />
            <MenuItem icon="shield-checkmark" iconColor={Colors.accent} label="Brand Eligibility" onPress={() => { haptic(); router.push("/creator/brand-eligibility"); }} />
            <MenuItem icon="diamond" iconColor="#FFB703" label="Creator Pro" onPress={() => { haptic(); router.push("/creator/pro"); }} />
            <MenuItem icon="analytics" iconColor={Colors.cyan} label="Analytics" onPress={() => { haptic(); router.push("/creator/analytics"); }} />
            <MenuItem icon="happy" iconColor={Colors.cyan} label="Custom Memes" onPress={() => { haptic(); router.push("/creator/memes"); }} />
            <MenuItem icon="rocket" iconColor={Colors.cyan} label="Getting Started" onPress={() => { haptic(); router.push("/creator/onboarding"); }} />
          </View>
        )}

        {/* Recent Streams */}
        {isCreator && limitedStreams.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>RECENT BROADCASTS</Text>
            {limitedStreams.map((stream) => (
              <TouchableOpacity
                key={stream._id}
                style={styles.streamItem}
                onPress={() => router.push(`/stream/${stream._id}`)}
                activeOpacity={0.85}
              >
                <View style={styles.streamItemLeft}>
                  <View style={[styles.streamDot, stream.status === "live" && styles.streamDotLive]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.streamItemTitle} numberOfLines={1}>
                      {stream.title || "Untitled"}
                    </Text>
                    <Text style={styles.streamItemMeta}>
                      {stream.category || "No category"} · {stream.viewerCount || 0} viewers
                    </Text>
                  </View>
                </View>
                <Text style={[styles.streamStatus, stream.status === "live" && styles.streamStatusLive]}>
                  {stream.status === "live" ? "LIVE" : stream.status === "ended" ? "ENDED" : (stream.status || "").toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Account */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>ACCOUNT</Text>
          <MenuItem icon="person-outline" iconColor={Colors.textMuted} label="Public Profile" onPress={() => { haptic(); router.push(`/user/${user._id}`); }} />
          <MenuItem icon="log-out-outline" iconColor={Colors.textMuted} label="Sign Out" onPress={handleSignOut} />
          <MenuItem
            icon="trash-outline"
            iconColor={Colors.primary}
            label="Delete Account"
            onPress={handleDeleteAccount}
          />
        </View>

        {/* Legal */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>LEGAL</Text>
          <MenuItem icon="document-text-outline" iconColor={Colors.textDim} label="Terms of Service" onPress={() => router.push("/legal/terms")} />
          <MenuItem icon="lock-closed-outline" iconColor={Colors.textDim} label="Privacy Policy" onPress={() => router.push("/legal/privacy")} />
          <MenuItem icon="shield-checkmark-outline" iconColor={Colors.textDim} label="Community Guidelines" onPress={() => router.push("/legal/community-guidelines")} />
        </View>

        <View style={styles.buildRow}>
          <Text style={styles.buildText}>PULSE {BUILD_VERSION}</Text>
        </View>

        <View style={{ height: 28 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function MenuItem({
  icon, iconColor, label, badge, onPress,
}: {
  icon: string; iconColor: string; label: string; badge?: number; onPress: () => void;
}) {
  return (
    <TouchableOpacity style={styles.menuItem} onPress={onPress} activeOpacity={0.85}>
      <View style={[styles.menuIcon, { borderColor: iconColor + "20" }]}>
        <Ionicons name={icon as never} size={14} color={iconColor} />
      </View>
      <Text style={styles.menuText}>{label}</Text>
      {badge && badge > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}
      <Ionicons name="chevron-forward" size={12} color={Colors.textDim} />
    </TouchableOpacity>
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
    paddingHorizontal: 32,
  },
  authCard: {
    width: "100%",
    alignItems: "center",
    padding: 36,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.borderHolo,
    backgroundColor: Colors.bgCard,
    overflow: "hidden",
    position: "relative",
  },
  authGradient: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 160,
  },
  authIconRing: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: "rgba(225,6,0,0.2)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 18,
  },
  authIconInner: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: Colors.primarySoft,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
  },
  authTitle: {
    color: Colors.text,
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: 3,
  },
  authSubtitle: {
    color: Colors.textDim,
    fontSize: 13,
    marginTop: 8,
    marginBottom: 28,
    textAlign: "center",
  },
  signInButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 48,
    paddingVertical: 14,
    borderRadius: 8,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
  },
  signInButtonText: {
    color: "#fff",
    fontWeight: "900",
    fontSize: 14,
    letterSpacing: 2,
  },
  createAccountText: {
    color: Colors.textDim,
    fontSize: 13,
    fontWeight: "600",
  },
  scrollContent: {
    paddingHorizontal: 18,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 6,
    paddingBottom: 16,
    gap: 10,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: Colors.text,
    letterSpacing: 3,
  },
  headerLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.borderHolo,
  },
  editBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: Colors.bgCard,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.borderHolo,
  },
  // Profile card
  profileCard: {
    backgroundColor: Colors.bgCard,
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.borderHolo,
    overflow: "hidden",
    position: "relative",
  },
  profileCardGradient: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 80,
  },
  profileRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  avatarRing: {
    borderRadius: 30,
    padding: 2,
    borderWidth: 1.5,
    borderColor: Colors.cyan,
    marginRight: 14,
    shadowColor: Colors.cyan,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: Colors.bgElevated,
  },
  profileText: {
    flex: 1,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  name: {
    fontSize: 18,
    fontWeight: "900",
    color: Colors.text,
    letterSpacing: 0.5,
  },
  username: {
    fontSize: 12,
    color: Colors.textDim,
    marginTop: 2,
    letterSpacing: 0.3,
  },
  bio: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginBottom: 14,
  },
  statsRow: {
    flexDirection: "row",
    backgroundColor: "rgba(0,240,255,0.03)",
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  stat: {
    flex: 1,
    alignItems: "center",
  },
  statDivider: {
    width: 1,
    backgroundColor: Colors.borderHolo,
  },
  statValue: {
    fontSize: 18,
    fontWeight: "900",
    color: Colors.text,
  },
  statLabel: {
    fontSize: 9,
    color: Colors.textDim,
    marginTop: 2,
    fontWeight: "800",
    letterSpacing: 1,
  },
  socialRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 14,
  },
  socialPill: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: "rgba(0,240,255,0.04)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  // Creator CTA
  creatorCta: {
    borderRadius: 16,
    overflow: "hidden",
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.borderAccent,
  },
  creatorCtaGradient: {
    padding: 24,
    alignItems: "center",
  },
  creatorCtaIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.primarySoft,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "rgba(225,6,0,0.15)",
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 14,
  },
  creatorCtaTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: Colors.text,
    marginBottom: 6,
    letterSpacing: 2,
  },
  creatorCtaSubtitle: {
    fontSize: 12,
    color: Colors.textDim,
    textAlign: "center",
    lineHeight: 18,
    marginBottom: 18,
    paddingHorizontal: 8,
  },
  creatorCtaBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 8,
    gap: 8,
    width: "100%",
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
  },
  creatorCtaBtnText: {
    color: "#FFF",
    fontWeight: "900",
    fontSize: 13,
    letterSpacing: 2,
  },
  // Sections
  section: {
    marginBottom: 14,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: Colors.textDim,
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  creatorValueBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,183,3,0.06)",
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    gap: 8,
    borderWidth: 1,
    borderColor: "rgba(255,183,3,0.12)",
  },
  creatorValueText: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.bgCard,
    borderRadius: 10,
    padding: 13,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  menuIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
    backgroundColor: "rgba(0,240,255,0.03)",
    borderWidth: 1,
  },
  menuText: {
    flex: 1,
    color: Colors.text,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  badge: {
    backgroundColor: Colors.primary,
    borderRadius: 6,
    minWidth: 20,
    height: 20,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 8,
    paddingHorizontal: 6,
  },
  badgeText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "900",
  },
  streamItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: Colors.bgCard,
    borderRadius: 10,
    padding: 13,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  streamItemLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 10,
  },
  streamDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.textDim,
  },
  streamDotLive: {
    backgroundColor: Colors.primary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 6,
  },
  streamItemTitle: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  streamItemMeta: {
    color: Colors.textDim,
    fontSize: 11,
    marginTop: 2,
    letterSpacing: 0.2,
  },
  streamStatus: {
    color: Colors.textDim,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },
  streamStatusLive: {
    color: Colors.primary,
  },
  tierBanner: {
    backgroundColor: Colors.bgCard,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.borderHolo,
  },
  tierBannerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  tierPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,240,255,0.06)",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 4,
    borderWidth: 1,
    borderColor: "rgba(0,240,255,0.12)",
  },
  tierPillText: {
    fontSize: 9,
    fontWeight: "900",
    color: Colors.cyan,
    letterSpacing: 1,
  },
  tierUpgradeHint: {
    fontSize: 10,
    color: Colors.textDim,
    fontWeight: "600",
  },
  limitBar: {
    height: 4,
    backgroundColor: "rgba(0,240,255,0.08)",
    borderRadius: 2,
    overflow: "hidden",
    marginBottom: 6,
  },
  limitBarFill: {
    height: 4,
    borderRadius: 2,
  },
  limitText: {
    fontSize: 10,
    color: Colors.textDim,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  buildRow: {
    alignItems: "center",
    paddingVertical: 8,
    marginTop: 4,
  },
  buildText: {
    color: Colors.textDim,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.5,
  },
});
