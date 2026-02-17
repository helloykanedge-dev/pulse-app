import {
  View,
  Text,
  FlatList,
  Image,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Platform,
} from "react-native";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Doc } from "@/convex/_generated/dataModel";
import { Colors, Radius } from "@/lib/theme";
import { ScreenHeader } from "@/components/ScreenHeader";
import { EmptyState } from "@/components/EmptyState";

export default function BrandBrowseScreen() {
  const creators = useQuery(api.users.listBrandEligible);
  const router = useRouter();
  const user = useQuery(api.users.getCurrentUser);

  const handleRequest = (creatorId: string) => {
    if (!user) {
      if (Platform.OS !== "web") {
        Alert.alert(
          "Sign In Required",
          "Please sign in to send sponsorship requests."
        );
      }
      router.push("/(auth)/sign-in");
      return;
    }
    router.push(`/brand/promote/${creatorId}`);
  };

  const renderCreator = ({ item }: { item: Doc<"users"> }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Image
          source={{ uri: item.image || "https://via.placeholder.com/100" }}
          style={styles.avatar}
        />
        <View style={styles.info}>
          <Text style={styles.name}>{item.name}</Text>
          <View style={styles.statsRow}>
            <Ionicons name="people" size={14} color={Colors.textDim} />
            <Text style={styles.statText}>
              {item.followersCount || 0} followers
            </Text>
          </View>
          <View style={styles.statsRow}>
            <Ionicons name="videocam" size={14} color={Colors.textDim} />
            <Text style={styles.statText}>Frequent Streamer</Text>
          </View>
        </View>
      </View>

      <View style={styles.metricsGrid}>
        <View style={styles.metricItem}>
          <Text style={styles.metricValue}>High</Text>
          <Text style={styles.metricLabel}>Engagement</Text>
        </View>
        <View style={styles.metricItem}>
          <Text style={styles.metricValue}>98%</Text>
          <Text style={styles.metricLabel}>Reliability</Text>
        </View>
        <View style={styles.metricItem}>
          <Text style={styles.metricValue}>
            ${((item.minBrandOffer || 0) / 100).toFixed(0)}+
          </Text>
          <Text style={styles.metricLabel}>Min Offer</Text>
        </View>
      </View>

      <TouchableOpacity
        style={styles.requestButton}
        onPress={() => handleRequest(item._id)}
      >
        <Text style={styles.requestButtonText}>Send Promotion Request</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScreenHeader title="Brand Eligible Creators" />

      <FlatList
        data={creators}
        renderItem={renderCreator}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <EmptyState
            icon="people-outline"
            title="No eligible creators yet"
            subtitle="Creators unlock brand access after meeting requirements."
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  listContent: {
    padding: 16,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.card,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginRight: 12,
  },
  info: {
    flex: 1,
  },
  name: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 4,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  statText: {
    color: Colors.accent,
    fontSize: 12,
    fontWeight: "600",
  },
  metricsGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: Colors.bg,
    borderRadius: Radius.sm,
    padding: 12,
    marginBottom: 16,
  },
  metricItem: {
    alignItems: "center",
  },
  metricValue: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 4,
  },
  metricLabel: {
    color: Colors.textDim,
    fontSize: 12,
  },
  requestButton: {
    backgroundColor: Colors.accent,
    height: 48,
    borderRadius: Radius.button,
    alignItems: "center",
    justifyContent: "center",
  },
  requestButtonText: {
    color: "#000",
    fontWeight: "bold",
    fontSize: 14,
  },
});
