import { View, Text, StyleSheet, TouchableOpacity, FlatList, ActivityIndicator, Platform, ScrollView, Alert } from "react-native";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { authClient } from "@/lib/auth-client";
import { Doc, Id } from "@/convex/_generated/dataModel";
import { useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Colors, Radius } from "@/lib/theme";

export default function AdminDashboard() {
  const user = useQuery(api.users.getCurrentUser);
  const router = useRouter();
  const creators = useQuery(api.users.listCreators);
  const pendingRequests = useQuery(api.admin.listCreatorRequests);
  const pendingApplications = useQuery(api.admin.getPendingApplications);
  const approveCreator = useMutation(api.admin.approveCreator);
  const approveApplication = useMutation(api.admin.approveCreatorApplication);
  const rejectApplication = useMutation(api.admin.rejectCreatorApplication);
  const upgradeTier = useMutation(api.admin.upgradeCreatorTier);
  const assignBrandEligible = useMutation(api.admin.assignBrandEligible);
  const toggleFeatured = useMutation(api.admin.toggleFeatured);
  const toggleVerified = useMutation(api.admin.toggleVerified);
  const runMigrations = useMutation(api.admin.runMigrations);
  const wipeTestData = useMutation(api.users.adminWipeTestData);
  const [wiping, setWiping] = useState(false);
  const [activeTab, setActiveTab] = useState<"applications" | "creators" | "tools">("applications");

  const handleSignOut = async () => {
    await authClient.signOut();
    router.replace("/");
  };

  const handleRunMigrations = async () => {
    try {
      const result = await runMigrations();
      alert(result);
    } catch (err) {
      console.error(err);
      alert("Migration failed");
    }
  };

  const handleWipeData = async () => {
    setWiping(true);
    try {
      await wipeTestData();
      if (Platform.OS !== "web") {
        Alert.alert("Done", "All test data wiped. You can now create a fresh account.");
      }
      // After wipe, sign out since user record is deleted
      await authClient.signOut();
      router.replace("/");
    } catch (err) {
      console.error(err);
      if (Platform.OS !== "web") {
        Alert.alert("Error", "Wipe failed");
      }
    } finally {
      setWiping(false);
    }
  };

  if (user === undefined) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.loadingText}>Loading...</Text>
      </SafeAreaView>
    );
  }

  if (!user || user.role !== "admin") {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.accessDeniedContainer}>
          <Text style={styles.accessDeniedTitle}>Access Denied</Text>
          <Text style={styles.accessDeniedText}>You do not have permission to view this page.</Text>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => router.replace("/")}
          >
            <Text style={styles.backButtonText}>Go Home</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const handleApprove = async (creatorId: string) => {
    try {
      await approveCreator({ userId: creatorId as Id<"users"> });
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleBrand = async (userId: Id<"users">, currentStatus: boolean) => {
    await assignBrandEligible({ userId, isEligible: !currentStatus });
  };

  const handleToggleFeatured = async (userId: Id<"users">, currentStatus: boolean) => {
    await toggleFeatured({ userId, isFeatured: !currentStatus });
  };

  const handleToggleVerified = async (userId: Id<"users">, currentStatus: boolean) => {
    await toggleVerified({ userId, isVerified: !currentStatus });
  };

  const handleApproveApplication = async (userId: Id<"users">, tier: string) => {
    try {
      await approveApplication({ userId, tier });
    } catch (err) {
      console.error(err);
    }
  };

  const handleRejectApplication = async (userId: Id<"users">) => {
    if (Platform.OS !== "web") {
      Alert.prompt?.("Rejection Reason", "Why was this application rejected?", [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reject",
          style: "destructive",
          onPress: async (reason?: string) => {
            await rejectApplication({ userId, reason: reason || undefined });
          },
        },
      ]);
    } else {
      const reason = prompt("Rejection reason (optional):");
      await rejectApplication({ userId, reason: reason || undefined });
    }
  };

  const handleUpgradeTier = async (userId: Id<"users">, newTier: string) => {
    try {
      await upgradeTier({ userId, tier: newTier });
    } catch (err) {
      console.error(err);
    }
  };

  const renderCreator = ({ item }: { item: Doc<"users"> }) => (
    <View style={styles.creatorCard}>
      <View style={styles.creatorInfo}>
        <Text style={styles.creatorName}>{item.name}</Text>
        <Text style={styles.creatorEmail}>{item.email}</Text>
        <View style={styles.badges}>
          {item.isVerified && <Text style={styles.badge}>✓ Verified</Text>}
          {item.isBrandEligible && <Text style={[styles.badge, { backgroundColor: "rgba(255,183,3,0.15)", color: Colors.accent }]}>Brand</Text>}
          {item.isFeatured && <Text style={[styles.badge, { backgroundColor: "rgba(0,240,255,0.15)", color: Colors.cyan }]}>Featured</Text>}
          {item.creatorTier && (
            <Text style={[styles.badge, { backgroundColor: "rgba(225,6,0,0.15)", color: Colors.primary }]}>
              {(item.creatorTier || "starter").toUpperCase()}
            </Text>
          )}
        </View>
      </View>
      <View style={styles.actions}>
        <TouchableOpacity 
          style={[styles.actionButton, item.isVerified ? styles.activeButton : styles.inactiveButton]}
          onPress={() => handleToggleVerified(item._id, !!item.isVerified)}
        >
          <Text style={styles.actionText}>Verify</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.actionButton, item.isBrandEligible ? styles.activeButton : styles.inactiveButton]}
          onPress={() => handleToggleBrand(item._id, !!item.isBrandEligible)}
        >
          <Text style={styles.actionText}>Brand</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.actionButton, item.isFeatured ? styles.activeButton : styles.inactiveButton]}
          onPress={() => handleToggleFeatured(item._id, !!item.isFeatured)}
        >
          <Text style={styles.actionText}>Feature</Text>
        </TouchableOpacity>
      </View>
      {/* Tier Upgrade */}
      <View style={styles.tierRow}>
        {["starter", "approved", "pro"].map((tier) => (
          <TouchableOpacity
            key={tier}
            style={[
              styles.tierBtn,
              item.creatorTier === tier && styles.tierBtnActive,
            ]}
            onPress={() => handleUpgradeTier(item._id, tier)}
          >
            <Text style={[styles.tierBtnText, item.creatorTier === tier && styles.tierBtnTextActive]}>
              {tier.toUpperCase()}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const renderApplication = ({ item }: { item: {
    _id: Id<"users">;
    name: string;
    email: string;
    creatorApplicationDate?: number;
    creatorApplicationSocials?: {
      instagram?: string;
      tiktok?: string;
      twitter?: string;
      youtube?: string;
    };
    creatorApplicationNote?: string;
  } }) => {
    const socials = item.creatorApplicationSocials || {};
    const hasSocials = !!(socials.instagram || socials.tiktok || socials.twitter || socials.youtube);

    return (
      <View style={styles.applicationCard}>
        <View style={styles.applicationHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.creatorName}>{item.name}</Text>
            <Text style={styles.creatorEmail}>{item.email}</Text>
            {item.creatorApplicationDate && (
              <Text style={styles.applicationDate}>
                Applied {new Date(item.creatorApplicationDate).toLocaleDateString()}
              </Text>
            )}
          </View>
        </View>

        {/* Social accounts */}
        {hasSocials && (
          <View style={styles.socialsBox}>
            <Text style={styles.socialsLabel}>LINKED SOCIALS</Text>
            {socials.instagram && (
              <View style={styles.socialItem}>
                <Ionicons name="logo-instagram" size={14} color="#E1306C" />
                <Text style={styles.socialText}>@{socials.instagram}</Text>
              </View>
            )}
            {socials.tiktok && (
              <View style={styles.socialItem}>
                <Ionicons name="logo-tiktok" size={14} color="#fff" />
                <Text style={styles.socialText}>@{socials.tiktok}</Text>
              </View>
            )}
            {socials.twitter && (
              <View style={styles.socialItem}>
                <Ionicons name="logo-twitter" size={14} color="#1DA1F2" />
                <Text style={styles.socialText}>@{socials.twitter}</Text>
              </View>
            )}
            {socials.youtube && (
              <View style={styles.socialItem}>
                <Ionicons name="logo-youtube" size={14} color="#FF0000" />
                <Text style={styles.socialText}>{socials.youtube}</Text>
              </View>
            )}
          </View>
        )}

        {/* Application note */}
        {item.creatorApplicationNote && (
          <View style={styles.noteBox}>
            <Text style={styles.noteLabel}>NOTE</Text>
            <Text style={styles.noteText}>{item.creatorApplicationNote}</Text>
          </View>
        )}

        {/* Actions */}
        <View style={styles.applicationActions}>
          <TouchableOpacity
            style={styles.approveBtn}
            onPress={() => handleApproveApplication(item._id, "starter")}
          >
            <Ionicons name="checkmark-circle" size={14} color="#fff" />
            <Text style={styles.approveBtnText}>APPROVE (STARTER)</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.rejectBtn}
            onPress={() => handleRejectApplication(item._id)}
          >
            <Ionicons name="close-circle" size={14} color={Colors.primary} />
            <Text style={styles.rejectBtnText}>REJECT</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Admin Dashboard</Text>
          <TouchableOpacity onPress={handleSignOut} style={styles.signOutButton}>
            <Text style={styles.signOutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>

        {/* Tab selector */}
        <View style={styles.tabRow}>
          {(["applications", "creators", "tools"] as const).map((tab) => (
            <TouchableOpacity
              key={tab}
              style={[styles.tab, activeTab === tab && styles.tabActive]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
                {tab === "applications" ? `APPLICATIONS${pendingApplications?.length ? ` (${pendingApplications.length})` : ""}` : tab.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Applications Tab */}
        {activeTab === "applications" && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Creator Applications</Text>
            {pendingApplications === undefined ? (
              <ActivityIndicator color={Colors.cyan} style={{ marginTop: 20 }} />
            ) : pendingApplications.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="checkmark-circle-outline" size={32} color={Colors.textDim} />
                <Text style={styles.emptyText}>No pending applications</Text>
              </View>
            ) : (
              <FlatList
                data={pendingApplications as any[]}
                renderItem={renderApplication}
                keyExtractor={(item) => item._id}
                scrollEnabled={false}
              />
            )}

            {/* Legacy pending requests */}
            {pendingRequests && pendingRequests.length > 0 && (
              <>
                <Text style={[styles.sectionTitle, { marginTop: 20 }]}>Legacy Requests</Text>
                <FlatList
                  data={pendingRequests}
                  renderItem={({ item }: { item: Doc<"users"> }) => (
                    <View style={styles.creatorCard}>
                      <View style={styles.creatorInfo}>
                        <Text style={styles.creatorName}>{item.name}</Text>
                        <Text style={styles.creatorEmail}>{item.email}</Text>
                      </View>
                      <TouchableOpacity
                        style={[styles.actionButton, styles.activeButton]}
                        onPress={() => handleApprove(item._id)}
                      >
                        <Text style={styles.actionText}>Approve</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                  keyExtractor={(item) => item._id}
                  scrollEnabled={false}
                />
              </>
            )}
          </View>
        )}

        {/* Creators Tab */}
        {activeTab === "creators" && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Manage Creators</Text>
            {creators === undefined ? (
              <ActivityIndicator color={Colors.cyan} style={{ marginTop: 20 }} />
            ) : creators.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="people-outline" size={32} color={Colors.textDim} />
                <Text style={styles.emptyText}>No creators yet</Text>
              </View>
            ) : (
              <FlatList
                data={creators}
                renderItem={renderCreator}
                keyExtractor={(item) => item._id}
                scrollEnabled={false}
              />
            )}
          </View>
        )}

        {/* Tools Tab */}
        {activeTab === "tools" && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Admin Tools</Text>
            <View style={styles.toolGrid}>
              <TouchableOpacity onPress={handleRunMigrations} style={[styles.toolBtn, { borderColor: "rgba(255,183,3,0.2)" }]}>
                <Ionicons name="build" size={20} color={Colors.accent} />
                <Text style={styles.toolBtnText}>Run Migrations</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleWipeData}
                disabled={wiping}
                style={[styles.toolBtn, { borderColor: "rgba(225,6,0,0.2)" }]}
              >
                {wiping ? (
                  <ActivityIndicator color={Colors.primary} size="small" />
                ) : (
                  <>
                    <Ionicons name="trash" size={20} color={Colors.primary} />
                    <Text style={[styles.toolBtnText, { color: Colors.primary }]}>Wipe All Data</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}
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
    padding: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: Colors.text,
    letterSpacing: 2,
  },
  tabRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 16,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radius.sm,
    backgroundColor: Colors.bgCard,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tabActive: {
    backgroundColor: "rgba(0,240,255,0.08)",
    borderColor: Colors.cyan,
  },
  tabText: {
    fontSize: 9,
    fontWeight: "800",
    color: Colors.textDim,
    letterSpacing: 1,
  },
  tabTextActive: {
    color: Colors.cyan,
  },
  listContent: {
    padding: 16,
  },
  creatorCard: {
    backgroundColor: Colors.bgCard,
    padding: 14,
    borderRadius: Radius.md,
    marginBottom: 10,
    marginHorizontal: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  creatorInfo: {
    flex: 1,
    marginBottom: 8,
  },
  creatorName: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 2,
  },
  creatorEmail: {
    color: Colors.textDim,
    fontSize: 12,
    marginBottom: 4,
  },
  badges: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
    marginTop: 4,
  },
  badge: {
    backgroundColor: "rgba(0,240,255,0.08)",
    color: Colors.textSecondary,
    fontSize: 9,
    fontWeight: "800",
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 4,
    overflow: "hidden",
    letterSpacing: 0.5,
  },
  actions: {
    flexDirection: "row",
    gap: 6,
    marginBottom: 8,
  },
  actionButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  activeButton: {
    backgroundColor: Colors.primary,
  },
  inactiveButton: {
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  actionText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 10,
    letterSpacing: 0.5,
  },
  tierRow: {
    flexDirection: "row",
    gap: 6,
  },
  tierBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: "rgba(255,255,255,0.04)",
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tierBtnActive: {
    backgroundColor: "rgba(0,240,255,0.1)",
    borderColor: Colors.cyan,
  },
  tierBtnText: {
    fontSize: 9,
    fontWeight: "800",
    color: Colors.textDim,
    letterSpacing: 1,
  },
  tierBtnTextActive: {
    color: Colors.cyan,
  },
  // Application cards
  applicationCard: {
    backgroundColor: Colors.bgCard,
    padding: 16,
    borderRadius: Radius.lg,
    marginBottom: 12,
    marginHorizontal: 16,
    borderWidth: 1,
    borderColor: Colors.borderHolo,
  },
  applicationHeader: {
    flexDirection: "row",
    marginBottom: 12,
  },
  applicationDate: {
    fontSize: 10,
    color: Colors.textDim,
    marginTop: 4,
    fontWeight: "600",
  },
  socialsBox: {
    backgroundColor: "rgba(0,240,255,0.03)",
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  socialsLabel: {
    fontSize: 9,
    fontWeight: "900",
    color: Colors.textDim,
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  socialItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  },
  socialText: {
    fontSize: 13,
    color: Colors.text,
    fontWeight: "600",
  },
  noteBox: {
    backgroundColor: "rgba(255,183,3,0.04)",
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "rgba(255,183,3,0.1)",
  },
  noteLabel: {
    fontSize: 9,
    fontWeight: "900",
    color: Colors.textDim,
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  noteText: {
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  applicationActions: {
    flexDirection: "row",
    gap: 8,
  },
  approveBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.success,
    borderRadius: 8,
    paddingVertical: 10,
    gap: 6,
  },
  approveBtnText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1,
  },
  rejectBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(225,6,0,0.08)",
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 4,
    borderWidth: 1,
    borderColor: "rgba(225,6,0,0.15)",
  },
  rejectBtnText: {
    color: Colors.primary,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "900",
    color: Colors.text,
    marginLeft: 16,
    marginBottom: 12,
    letterSpacing: 1,
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 32,
    gap: 8,
  },
  emptyText: {
    color: Colors.textDim,
    fontSize: 13,
    fontWeight: "600",
  },
  toolGrid: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
  },
  toolBtn: {
    flex: 1,
    backgroundColor: Colors.bgCard,
    borderRadius: 12,
    padding: 20,
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  toolBtnText: {
    color: Colors.text,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  accessDeniedContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  accessDeniedTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: Colors.primary,
    marginBottom: 16,
  },
  accessDeniedText: {
    fontSize: 16,
    color: Colors.textSecondary,
    textAlign: "center",
    marginBottom: 24,
  },
  backButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: Radius.sm,
  },
  backButtonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 16,
  },
  loadingText: {
    color: Colors.text,
    textAlign: "center",
    marginTop: 20,
  },
  signOutButton: {
    backgroundColor: Colors.bgCard,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  signOutText: {
    color: Colors.textSecondary,
    fontWeight: "bold",
    fontSize: 12,
  },
  approveButton: {
    backgroundColor: Colors.primary,
  },
});
