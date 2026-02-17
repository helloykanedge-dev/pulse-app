import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  TextInput, ActivityIndicator, Platform, Modal, Image,
  KeyboardAvoidingView, Pressable,
} from "react-native";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Colors, Radius, Spacing, Typography } from "@/lib/theme";
import * as Haptics from "expo-haptics";
import { Id } from "@/convex/_generated/dataModel";

const haptic = () => {
  if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
};

interface CommunityTabProps {
  creatorId: Id<"users">;
  isCreator?: boolean;
  isOwner?: boolean;
  isSubscribed?: boolean;
  creatorName?: string;
  onSubscribe?: () => void;
}

export function CommunityTab({ creatorId, isCreator, isOwner, isSubscribed: isSubscribedProp, creatorName, onSubscribe }: CommunityTabProps) {
  const posts = useQuery(api.community.getPosts, { creatorId });
  const createPost = useMutation(api.community.createPost);
  const likePost = useMutation(api.community.likePost);
  const votePoll = useMutation(api.community.votePoll);
  const togglePin = useMutation(api.community.togglePin);

  const [showCompose, setShowCompose] = useState(false);
  const [composeContent, setComposeContent] = useState("");
  const [composeType, setComposeType] = useState<"text" | "poll" | "announcement">("text");
  const [pollOptions, setPollOptions] = useState(["", ""]);

  const isSubscribed = isSubscribedProp ?? posts?.[0]?.isSubscribed ?? !!isOwner;
  const canCreate = !!isOwner || !!isCreator;

  const handlePost = async () => {
    if (!composeContent.trim()) return;
    haptic();
    try {
      await createPost({
        creatorId,
        type: composeType,
        content: composeContent.trim(),
        pollOptions: composeType === "poll" ? pollOptions.filter(o => o.trim()) : undefined,
        isPinned: composeType === "announcement",
      });
      setComposeContent("");
      setPollOptions(["", ""]);
      setShowCompose(false);
    } catch (e) {
      console.error("Post error:", e);
    }
  };

  const handleLike = async (postId: Id<"communityPosts">) => {
    haptic();
    try { await likePost({ postId }); } catch (e) { console.error(e); }
  };

  const handleVote = async (postId: Id<"communityPosts">, index: number) => {
    haptic();
    try { await votePoll({ postId, optionIndex: index }); } catch (e) { console.error(e); }
  };

  const handlePin = async (postId: Id<"communityPosts">) => {
    haptic();
    try { await togglePin({ postId }); } catch (e) { console.error(e); }
  };

  if (posts === undefined) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="small" color={Colors.cyan} />
      </View>
    );
  }

  // Non-subscriber preview
  if (!isSubscribed) {
    return (
      <View style={styles.lockedContainer}>
        <View style={styles.lockedIcon}>
          <Ionicons name="lock-closed" size={28} color={Colors.accent} />
        </View>
        <Text style={styles.lockedTitle}>Subscriber Community</Text>
        <Text style={styles.lockedDesc}>
          Subscribe to join {creatorName ? `${creatorName}'s` : "this creator's"} community — posts, polls, announcements, and exclusive content.
        </Text>
        {posts && posts.length > 0 && (
          <View style={styles.previewCard}>
            <View style={styles.previewBlur}>
              <Text style={styles.previewHint}>
                {posts.length} post{posts.length !== 1 ? "s" : ""} available
              </Text>
            </View>
          </View>
        )}
        {onSubscribe && (
          <TouchableOpacity style={styles.subscribeCtaBtn} onPress={onSubscribe}>
            <Ionicons name="flash" size={16} color="#fff" />
            <Text style={styles.subscribeCtaText}>Subscribe to Join</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Compose button for creator */}
      {canCreate && (
        <TouchableOpacity style={styles.composeBtn} onPress={() => setShowCompose(true)}>
          <Ionicons name="add-circle" size={18} color={Colors.accent} />
          <Text style={styles.composeBtnText}>New Post</Text>
        </TouchableOpacity>
      )}

      <FlatList
        data={posts}
        keyExtractor={(item) => item._id}
        renderItem={({ item }) => (
          <View style={[styles.postCard, item.isPinned && styles.postPinned]}>
            {item.isPinned && (
              <View style={styles.pinnedBadge}>
                <Ionicons name="pin" size={12} color={Colors.accent} />
                <Text style={styles.pinnedText}>Pinned</Text>
              </View>
            )}

            <View style={styles.postHeader}>
              {item.authorImage ? (
                <Image source={{ uri: item.authorImage }} style={styles.postAvatar} />
              ) : (
                <View style={[styles.postAvatar, styles.postAvatarPlaceholder]}>
                  <Ionicons name="person" size={14} color={Colors.textDim} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.postAuthor}>{item.authorName ?? "Creator"}</Text>
                <Text style={styles.postTime}>
                  {getTimeAgo(item._creationTime)}
                </Text>
              </View>
              {item.type === "announcement" && (
                <View style={styles.announcementBadge}>
                  <Ionicons name="megaphone" size={10} color={Colors.warning} />
                </View>
              )}
              {isCreator && (
                <TouchableOpacity onPress={() => handlePin(item._id)} style={styles.pinBtn}>
                  <Ionicons name={item.isPinned ? "pin" : "pin-outline"} size={16} color={Colors.textDim} />
                </TouchableOpacity>
              )}
            </View>

            <Text style={styles.postContent}>{item.content}</Text>

            {item.type === "poll" && item.pollOptions && item.pollVotes && (
              <View style={styles.pollContainer}>
                {item.pollOptions.map((opt, i) => {
                  const total = item.pollVotes!.reduce((a, b) => a + b, 0);
                  const pct = total > 0 ? Math.round((item.pollVotes![i] / total) * 100) : 0;
                  return (
                    <TouchableOpacity
                      key={i}
                      style={styles.pollOption}
                      onPress={() => handleVote(item._id, i)}
                    >
                      <View style={[styles.pollBar, { width: `${pct}%` as any }]} />
                      <Text style={styles.pollOptionText}>{opt}</Text>
                      <Text style={styles.pollPct}>{pct}%</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {item.type === "image" && item.imageUrl && (
              <Image source={{ uri: item.imageUrl }} style={styles.postImage} />
            )}

            <View style={styles.postActions}>
              <TouchableOpacity style={styles.postAction} onPress={() => handleLike(item._id)}>
                <Ionicons name="heart-outline" size={16} color={Colors.textSecondary} />
                <Text style={styles.postActionText}>{item.likesCount ?? 0}</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="chatbubbles-outline" size={32} color={Colors.textDim} />
            <Text style={styles.emptyText}>No posts yet</Text>
            {isCreator && <Text style={styles.emptyHint}>Create your first community post!</Text>}
          </View>
        }
      />

      {/* Compose Modal */}
      <Modal visible={showCompose} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <Pressable style={styles.modalDismiss} onPress={() => setShowCompose(false)} />
          <View style={styles.composeModal}>
            <View style={styles.composeHeader}>
              <Text style={styles.composeTitle}>New Post</Text>
              <TouchableOpacity onPress={() => setShowCompose(false)}>
                <Ionicons name="close" size={22} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.typeRow}>
              {(["text", "poll", "announcement"] as const).map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[styles.typeChip, composeType === t && styles.typeChipActive]}
                  onPress={() => setComposeType(t)}
                >
                  <Text style={[styles.typeChipText, composeType === t && styles.typeChipTextActive]}>
                    {t === "text" ? "Text" : t === "poll" ? "Poll" : "📢 Announcement"}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              style={styles.composeInput}
              placeholder={composeType === "poll" ? "Poll question..." : "What's on your mind?"}
              placeholderTextColor={Colors.textDim}
              value={composeContent}
              onChangeText={setComposeContent}
              multiline
            />

            {composeType === "poll" && (
              <View style={styles.pollInputs}>
                {pollOptions.map((opt, i) => (
                  <TextInput
                    key={i}
                    style={styles.pollInput}
                    placeholder={`Option ${i + 1}`}
                    placeholderTextColor={Colors.textDim}
                    value={opt}
                    onChangeText={(text) => {
                      const newOpts = [...pollOptions];
                      newOpts[i] = text;
                      setPollOptions(newOpts);
                    }}
                  />
                ))}
                {pollOptions.length < 6 && (
                  <TouchableOpacity
                    style={styles.addOptionBtn}
                    onPress={() => setPollOptions([...pollOptions, ""])}
                  >
                    <Ionicons name="add" size={16} color={Colors.cyan} />
                    <Text style={styles.addOptionText}>Add option</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            <TouchableOpacity
              style={[styles.postBtn, !composeContent.trim() && { opacity: 0.5 }]}
              onPress={handlePost}
              disabled={!composeContent.trim()}
            >
              <Text style={styles.postBtnText}>Post</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function getTimeAgo(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return `${Math.floor(days / 7)}w ago`;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loading: { flex: 1, justifyContent: "center", alignItems: "center", paddingVertical: 40 },

  lockedContainer: { alignItems: "center", paddingVertical: 40, paddingHorizontal: 24 },
  lockedIcon: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: "rgba(255,183,3,0.08)",
    alignItems: "center", justifyContent: "center", marginBottom: 14,
  },
  lockedTitle: { ...Typography.h2, color: Colors.text, marginBottom: 8 },
  lockedDesc: { ...Typography.body, color: Colors.textSecondary, textAlign: "center", lineHeight: 20 },
  previewCard: {
    backgroundColor: Colors.bgCard, borderRadius: Radius.md, padding: 16,
    marginTop: 16, width: "100%", borderWidth: 1, borderColor: Colors.border,
  },
  previewBlur: { alignItems: "center" },
  previewHint: { ...Typography.caption, color: Colors.textDim },

  subscribeCtaBtn: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: Colors.primary, borderRadius: Radius.full,
    paddingHorizontal: 24, paddingVertical: 14, marginTop: 16,
  },
  subscribeCtaText: { ...Typography.h3, color: "#fff" },

  composeBtn: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: Colors.bgCard, borderRadius: Radius.md,
    padding: Spacing.md, margin: Spacing.md,
    borderWidth: 1, borderColor: Colors.border,
  },
  composeBtnText: { ...Typography.body, color: Colors.accent },

  postCard: {
    backgroundColor: Colors.bgCard, borderRadius: Radius.lg,
    padding: Spacing.md, marginHorizontal: Spacing.md,
    marginBottom: Spacing.sm, borderWidth: 1, borderColor: Colors.border,
  },
  postPinned: { borderColor: "rgba(255,183,3,0.15)" },
  pinnedBadge: {
    flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 8,
  },
  pinnedText: { ...Typography.micro, color: Colors.accent },

  postHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  postAvatar: { width: 32, height: 32, borderRadius: 16 },
  postAvatarPlaceholder: { backgroundColor: Colors.bgElevated, alignItems: "center", justifyContent: "center" },
  postAuthor: { ...Typography.body, color: Colors.text, fontWeight: "700" },
  postTime: { ...Typography.micro, color: Colors.textDim },
  announcementBadge: {
    width: 24, height: 24, borderRadius: 12,
    backgroundColor: "rgba(255,183,3,0.1)", alignItems: "center", justifyContent: "center",
  },
  pinBtn: { padding: 4 },

  postContent: { ...Typography.body, color: Colors.text, lineHeight: 20, marginBottom: 10 },

  pollContainer: { gap: 6, marginBottom: 10 },
  pollOption: {
    flexDirection: "row", alignItems: "center", overflow: "hidden",
    backgroundColor: Colors.bgElevated, borderRadius: Radius.sm, padding: 10,
    position: "relative",
  },
  pollBar: {
    position: "absolute", left: 0, top: 0, bottom: 0,
    backgroundColor: "rgba(0,230,230,0.08)", borderRadius: Radius.sm,
  },
  pollOptionText: { ...Typography.body, color: Colors.text, flex: 1, zIndex: 1 },
  pollPct: { ...Typography.caption, color: Colors.textSecondary, zIndex: 1 },

  postImage: { width: "100%", height: 200, borderRadius: Radius.md, marginBottom: 10 },

  postActions: { flexDirection: "row", gap: 16 },
  postAction: { flexDirection: "row", alignItems: "center", gap: 4 },
  postActionText: { ...Typography.caption, color: Colors.textSecondary },

  emptyState: { alignItems: "center", paddingVertical: 40, gap: 8 },
  emptyText: { ...Typography.body, color: Colors.textDim },
  emptyHint: { ...Typography.caption, color: Colors.textSecondary },

  modalOverlay: { flex: 1, justifyContent: "flex-end" },
  modalDismiss: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)" },
  composeModal: {
    backgroundColor: Colors.bg, borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl, padding: Spacing.xl,
    maxHeight: "70%",
  },
  composeHeader: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    marginBottom: 16,
  },
  composeTitle: { ...Typography.h2, color: Colors.text },

  typeRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
  typeChip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: Radius.full,
    backgroundColor: Colors.bgCard, borderWidth: 1, borderColor: Colors.border,
  },
  typeChipActive: { backgroundColor: "rgba(255,183,3,0.08)", borderColor: Colors.accent },
  typeChipText: { ...Typography.caption, color: Colors.textSecondary },
  typeChipTextActive: { color: Colors.accent },

  composeInput: {
    backgroundColor: Colors.bgCard, borderRadius: Radius.md,
    padding: Spacing.md, color: Colors.text, minHeight: 80,
    borderWidth: 1, borderColor: Colors.border,
    textAlignVertical: "top",
  },

  pollInputs: { marginTop: 12, gap: 6 },
  pollInput: {
    backgroundColor: Colors.bgCard, borderRadius: Radius.sm,
    padding: 10, color: Colors.text, borderWidth: 1, borderColor: Colors.border,
  },
  addOptionBtn: {
    flexDirection: "row", alignItems: "center", gap: 4, padding: 8,
  },
  addOptionText: { ...Typography.caption, color: Colors.cyan },

  postBtn: {
    backgroundColor: Colors.accent, borderRadius: Radius.full,
    paddingVertical: 14, alignItems: "center", marginTop: 16,
  },
  postBtnText: { ...Typography.h3, color: Colors.textOnAccent },
});
