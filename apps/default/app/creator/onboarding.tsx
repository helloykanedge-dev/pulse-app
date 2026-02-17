import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Colors, Radius, Spacing, CardStyles } from "@/lib/theme";
import { ScreenHeader } from "@/components/ScreenHeader";

interface ChecklistItem {
  key: string;
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  route: string;
  isComplete: boolean;
}

export default function CreatorOnboardingScreen() {
  const user = useQuery(api.users.getCurrentUser);
  const router = useRouter();

  const hasProfile = !!(user?.name && user?.bio);
  const hasSocials = !!(user?.socialLinks && Object.values(user.socialLinks).some(Boolean));
  const hasAvatar = !!user?.image;

  const checklist: ChecklistItem[] = [
    {
      key: "profile",
      title: "Set up your profile",
      description: "Add your display name, bio, and profile photo",
      icon: "person-circle",
      route: "/edit-profile",
      isComplete: hasProfile && hasAvatar,
    },
    {
      key: "socials",
      title: "Add social links",
      description: "Connect your Instagram, TikTok, YouTube, etc.",
      icon: "share-social",
      route: "/edit-profile",
      isComplete: hasSocials,
    },
    {
      key: "stream",
      title: "Go live for the first time",
      description: "Start your first stream and build your audience",
      icon: "videocam",
      route: "/creator/go-live",
      isComplete: !!user?.onboardingChecklist?.firstStream,
    },
    {
      key: "follower",
      title: "Get your first follower",
      description: "Share your profile link to attract viewers",
      icon: "heart",
      route: `/user/${user?._id || ""}`,
      isComplete: (user?.followersCount || 0) > 0,
    },
    {
      key: "subscriber",
      title: "Get your first subscriber",
      description: "Offer exclusive content to earn recurring revenue",
      icon: "star",
      route: "/creator/go-live",
      isComplete: !!user?.onboardingChecklist?.firstSubscriber,
    },
  ];

  const completedCount = checklist.filter((item) => item.isComplete).length;
  const progress = completedCount / checklist.length;

  return (
    <SafeAreaView style={styles.container}>
      <ScreenHeader title="Getting Started" />

      <ScrollView contentContainerStyle={styles.content}>
        {/* Progress */}
        <View style={styles.progressCard}>
          <View style={styles.progressTop}>
            <Text style={styles.progressTitle}>Your Progress</Text>
            <Text style={styles.progressCount}>{completedCount}/{checklist.length}</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
          </View>
          <Text style={styles.progressSubtext}>
            {completedCount === checklist.length 
              ? "🎉 You're all set! Time to grow your audience." 
              : "Complete these steps to set yourself up for success."}
          </Text>
        </View>

        {/* Checklist */}
        {checklist.map((item, index) => (
          <TouchableOpacity
            key={item.key}
            style={[styles.checkItem, item.isComplete && styles.checkItemComplete]}
            onPress={() => {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              if (!item.isComplete) router.push(item.route as any);
            }}
          >
            <View style={[styles.checkCircle, item.isComplete && styles.checkCircleDone]}>
              {item.isComplete ? (
                <Ionicons name="checkmark" size={16} color={Colors.text} />
              ) : (
                <Text style={styles.checkNumber}>{index + 1}</Text>
              )}
            </View>
            <View style={styles.checkContent}>
              <Text style={[styles.checkTitle, item.isComplete && styles.checkTitleDone]}>
                {item.title}
              </Text>
              <Text style={styles.checkDesc}>{item.description}</Text>
            </View>
            {!item.isComplete && (
              <Ionicons name="chevron-forward" size={18} color={Colors.textDim} />
            )}
          </TouchableOpacity>
        ))}

        {/* Tips */}
        <View style={styles.tipsCard}>
          <Ionicons name="bulb" size={20} color={Colors.accent} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.tipsTitle}>Creator Tips</Text>
            <Text style={styles.tipsText}>• Stream consistently to build your audience</Text>
            <Text style={styles.tipsText}>• Engage with chat to keep viewers coming back</Text>
            <Text style={styles.tipsText}>• Share your stream link on social media</Text>
            <Text style={styles.tipsText}>• Enable brand placements to earn extra revenue</Text>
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
  content: {
    padding: Spacing.lg,
  },
  progressCard: {
    backgroundColor: Colors.bgCard,
    borderRadius: CardStyles.borderRadius,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  progressTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  progressTitle: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: "700",
  },
  progressCount: {
    color: Colors.primary,
    fontSize: 16,
    fontWeight: "700",
  },
  progressTrack: {
    height: 6,
    backgroundColor: Colors.bgElevated,
    borderRadius: 3,
    overflow: "hidden",
    marginBottom: 10,
  },
  progressFill: {
    height: "100%",
    backgroundColor: Colors.primary,
    borderRadius: 3,
  },
  progressSubtext: {
    color: Colors.textMuted,
    fontSize: 13,
  },
  checkItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.bgCard,
    borderRadius: Radius.md,
    padding: 14,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  checkItemComplete: {
    opacity: 0.6,
  },
  checkCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.bgElevated,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },
  checkCircleDone: {
    backgroundColor: Colors.primary,
  },
  checkNumber: {
    color: Colors.textMuted,
    fontWeight: "700",
    fontSize: 14,
  },
  checkContent: {
    flex: 1,
  },
  checkTitle: {
    color: Colors.text,
    fontWeight: "600",
    fontSize: 14,
    marginBottom: 2,
  },
  checkTitleDone: {
    textDecorationLine: "line-through",
    color: Colors.textMuted,
  },
  checkDesc: {
    color: Colors.textDim,
    fontSize: 12,
  },
  tipsCard: {
    flexDirection: "row",
    backgroundColor: Colors.accentSoft,
    borderRadius: Radius.md,
    padding: Spacing.lg,
    marginTop: Spacing.lg,
    borderWidth: 1,
    borderColor: "rgba(245,180,0,0.1)",
  },
  tipsTitle: {
    color: Colors.accent,
    fontWeight: "700",
    fontSize: 14,
    marginBottom: 8,
  },
  tipsText: {
    color: Colors.textSecondary,
    fontSize: 12,
    lineHeight: 20,
  },
});
