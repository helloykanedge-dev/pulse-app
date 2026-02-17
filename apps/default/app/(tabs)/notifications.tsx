import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Doc } from "@/convex/_generated/dataModel";
import { Colors, Radius } from "@/lib/theme";
import { EmptyState } from "@/components/EmptyState";

export default function NotificationsScreen() {
  const notifications = useQuery(api.notifications.list);
  const markRead = useMutation(api.notifications.markRead);
  const markAllRead = useMutation(api.notifications.markAllRead);
  const router = useRouter();

  const getIcon = (type?: string) => {
    switch (type) {
      case "follow": return "person-add";
      case "tip": return "gift";
      case "brand": 
      case "sponsor_request":
      case "sponsorship_approved":
      case "sponsorship_declined":
      case "sponsorship_countered":
        return "megaphone";
      case "new_subscriber": return "star";
      case "stream": return "videocam";
      default: return "notifications";
    }
  };

  const getColor = (type?: string) => {
    switch (type) {
      case "follow": return Colors.cyan;
      case "tip": return Colors.accent;
      case "brand":
      case "sponsor_request": return Colors.primary;
      case "sponsorship_approved": return Colors.success;
      case "sponsorship_declined": return Colors.danger;
      case "sponsorship_countered": return Colors.accent;
      case "new_subscriber": return Colors.electric;
      case "stream": return Colors.success;
      default: return Colors.textMuted;
    }
  };

  const handlePress = async (notification: Doc<"notifications">) => {
    if (__DEV__) {
      console.log("[Notification tap] type:", notification.type, "data:", JSON.stringify(notification.data), "id:", notification._id);
    }

    if (!notification.isRead) {
      await markRead({ notificationId: notification._id });
    }
    
    if (notification.type === "stream" && notification.data?.streamId) {
      router.push(`/stream/${notification.data.streamId}`);
    } else if (notification.type === "follow" && notification.data?.followerId) {
      router.push(`/user/${notification.data.followerId}`);
    } else if (
      (notification.type === "sponsor_request" ||
       notification.type === "sponsorship_approved" ||
       notification.type === "sponsorship_declined" ||
       notification.type === "sponsorship_countered") &&
      notification.data?.sponsorshipId
    ) {
      router.push({
        pathname: "/creator/sponsor-request-detail",
        params: { id: notification.data.sponsorshipId },
      });
    } else if (
      notification.type === "sponsor_request" ||
      notification.type === "sponsorship_approved" ||
      notification.type === "sponsorship_declined" ||
      notification.type === "sponsorship_countered"
    ) {
      if (__DEV__) {
        console.warn("[Notification tap] No sponsorshipId in data, falling back to inbox");
      }
      router.push("/creator/sponsorships");
    }
  };

  const formatDate = (ts: number) => {
    const d = new Date(ts);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    if (diff < 60000) return "Just now";
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return d.toLocaleDateString();
  };

  const renderItem = ({ item }: { item: Doc<"notifications"> }) => {
    const iconColor = getColor(item.type);
    return (
      <TouchableOpacity 
        style={[styles.item, !item.isRead && styles.unreadItem]}
        onPress={() => handlePress(item)}
        activeOpacity={0.85}
      >
        <View style={[styles.iconContainer, { backgroundColor: iconColor + "12", borderColor: iconColor + "20" }]}>
          <Ionicons name={getIcon(item.type) as keyof typeof Ionicons.glyphMap} size={18} color={iconColor} />
        </View>
        <View style={styles.content}>
          <Text style={[styles.title, !item.isRead && styles.unreadText]}>{item.title || "Notification"}</Text>
          <Text style={styles.body} numberOfLines={2}>{item.body || "You have a new notification"}</Text>
          <Text style={styles.time}>
            {formatDate(item.createdAt || item._creationTime)}
          </Text>
        </View>
        {!item.isRead && <View style={styles.dot} />}
      </TouchableOpacity>
    );
  };

  if (notifications === undefined) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.centerContainer}>
          <ActivityIndicator color={Colors.cyan} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>ALERTS</Text>
        <View style={styles.headerLine} />
        {notifications.length > 0 && (
          <TouchableOpacity onPress={() => markAllRead({})} style={styles.markAllBtn} activeOpacity={0.8}>
            <Text style={styles.markAllRead}>MARK READ</Text>
          </TouchableOpacity>
        )}
      </View>

      {notifications.length === 0 ? (
        <EmptyState
          icon="notifications-off-outline"
          iconColor={Colors.textMuted}
          title="NO NOTIFICATIONS YET"
          subtitle="When someone follows you, tips, or goes live — you'll see it here."
        />
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item._id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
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
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingTop: 4,
    paddingBottom: 14,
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
  markAllBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.sm,
    backgroundColor: Colors.bgCard,
    borderWidth: 1,
    borderColor: Colors.borderHolo,
  },
  markAllRead: {
    color: Colors.cyan,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  item: {
    flexDirection: "row",
    padding: 14,
    borderRadius: Radius.md,
    backgroundColor: Colors.bgCard,
    marginBottom: 6,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  unreadItem: {
    backgroundColor: Colors.bgElevated,
    borderLeftWidth: 3,
    borderLeftColor: Colors.primary,
  },
  iconContainer: {
    width: 38,
    height: 38,
    borderRadius: Radius.sm,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
    borderWidth: 1,
  },
  content: {
    flex: 1,
  },
  title: {
    color: Colors.text,
    fontWeight: "700",
    fontSize: 13,
    marginBottom: 2,
    letterSpacing: 0.2,
  },
  unreadText: {
    fontWeight: "800",
  },
  body: {
    color: Colors.textSecondary,
    fontSize: 12,
    marginBottom: 4,
    lineHeight: 17,
  },
  time: {
    color: Colors.textDim,
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.primary,
    marginLeft: 8,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 4,
  },
});
