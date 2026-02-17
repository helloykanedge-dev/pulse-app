import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Image,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Id } from "@/convex/_generated/dataModel";
import { Colors, Radius } from "@/lib/theme";
import { ScreenHeader } from "@/components/ScreenHeader";

export default function ClipDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const clip = useQuery(api.clips.get, { clipId: id as Id<"clips"> });
  const creator = useQuery(
    api.users.getPublic,
    clip?.creatorId ? { userId: clip.creatorId } : "skip"
  );

  if (clip === undefined) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <ScreenHeader title="Clip" />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!clip) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <ScreenHeader title="Clip" />
        <View style={styles.center}>
          <Ionicons name="film-outline" size={48} color={Colors.muted} />
          <Text style={styles.emptyText}>Clip not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScreenHeader title="Clip" />

      <View style={styles.content}>
        {/* Clip Placeholder */}
        <View style={styles.clipPreview}>
          <Ionicons name="film" size={48} color={Colors.muted} />
          <Text style={styles.clipLabel}>Clip Preview</Text>
          {/* Watermark */}
          <View style={styles.watermark}>
            <Text style={styles.watermarkText}>
              @{creator?.name || "creator"} · Watch live on Pulse
            </Text>
          </View>
        </View>

        {/* Creator Info */}
        <TouchableOpacity
          style={styles.creatorRow}
          onPress={() =>
            creator && router.push(`/user/${creator._id}`)
          }
        >
          <Image
            source={{
              uri: creator?.image || "https://via.placeholder.com/50",
            }}
            style={styles.avatar}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.creatorName}>
              {creator?.name || "Creator"}
            </Text>
            <Text style={styles.creatorSub}>Tap to view profile</Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={20}
            color={Colors.textDim}
          />
        </TouchableOpacity>

        {/* Stream Link */}
        {clip.streamId && (
          <TouchableOpacity
            style={styles.streamLink}
            onPress={() => router.push(`/stream/${clip.streamId}`)}
          >
            <Ionicons
              name="videocam-outline"
              size={20}
              color={Colors.teal}
            />
            <Text style={styles.streamLinkText}>View Original Stream</Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  emptyText: {
    color: Colors.textDim,
    fontSize: 16,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  clipPreview: {
    width: "100%",
    aspectRatio: 16 / 9,
    backgroundColor: Colors.card,
    borderRadius: Radius.card,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    position: "relative",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  clipLabel: {
    color: Colors.muted,
    fontSize: 14,
    marginTop: 8,
  },
  watermark: {
    position: "absolute",
    bottom: 12,
    left: 12,
    backgroundColor: "rgba(0,0,0,0.7)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  watermarkText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "600",
  },
  creatorRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.card,
    borderRadius: Radius.card,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: 12,
  },
  creatorName: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: "bold",
  },
  creatorSub: {
    color: Colors.textDim,
    fontSize: 12,
    marginTop: 2,
  },
  streamLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.card,
    borderRadius: Radius.card,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  streamLinkText: {
    color: Colors.teal,
    fontSize: 14,
    fontWeight: "600",
  },
});
