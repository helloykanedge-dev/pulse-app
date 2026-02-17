import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Colors } from "@/lib/theme";

interface ChatMessage {
  _id: string;
  content?: string;
  type?: string;
  subTier?: string;
  createdAt?: number;
  isMuted?: boolean;
  user: {
    _id: string;
    name?: string;
    image?: string;
    isVerified?: boolean;
    isBrandEligible?: boolean;
    isSubscriber?: boolean;
    isCreator?: boolean;
    isTopGifter?: boolean;
    tier?: string;
  } | null;
}

export function ChatBubble({ msg }: { msg: ChatMessage }) {
  if (msg.isMuted) return null;

  // System messages (join/leave/etc)
  if (msg.type === "system") {
    return (
      <View style={s.systemMsg}>
        <Text style={s.systemMsgText}>{msg.content}</Text>
      </View>
    );
  }

  // Sub celebration banner
  if (msg.type === "sub_celebration") {
    const isPro = msg.subTier === "pro_monthly";
    return (
      <View style={[s.celebration, isPro && s.celebrationPro]}>
        <Text style={s.celebrationEmoji}>{isPro ? "💎" : "🔥"}</Text>
        <View style={{ flex: 1 }}>
          <Text style={[s.celebrationName, isPro && { color: "#B388FF" }]}>
            {msg.user?.name || "Someone"}
          </Text>
          <Text style={s.celebrationMsg}>
            {isPro ? "just joined as a Pulse Pro!" : "just became a Pulse Supporter!"}
          </Text>
        </View>
      </View>
    );
  }

  // Sticker messages (premium packs)
  if (msg.type === "sticker" || msg.type === "sponsored_sticker") {
    const isSponsored = msg.type === "sponsored_sticker";
    const isEmoji = (msg.content?.length ?? 0) <= 4 && /[\p{Emoji}]/u.test(msg.content ?? "");
    return (
      <View style={[s.bubble, s.stickerBubble, isSponsored && s.sponsoredStickerBubble]}>
        <View style={s.badges}>
          {msg.user?.isCreator && (
            <View style={[s.badge, { backgroundColor: Colors.primary }]}>
              <Ionicons name="mic" size={8} color="#fff" />
            </View>
          )}
          {msg.user?.tier === "pro_monthly" && (
            <View style={[s.badge, { backgroundColor: "#7C4DFF" }]}>
              <Text style={s.badgeText}>PRO</Text>
            </View>
          )}
          {msg.user?.isSubscriber && msg.user?.tier !== "pro_monthly" && (
            <View style={[s.badge, { backgroundColor: Colors.accent }]}>
              <Ionicons name="flash" size={8} color="#000" />
            </View>
          )}
        </View>
        <Text
          style={[
            s.username,
            msg.user?.isCreator && { color: Colors.primary },
            msg.user?.isSubscriber && msg.user?.tier !== "pro_monthly" && { color: Colors.accent },
            msg.user?.tier === "pro_monthly" && { color: "#B388FF" },
          ]}
        >
          {msg.user?.name || "User"}
        </Text>
        {isEmoji ? (
          <Text style={s.stickerEmoji}>{msg.content}</Text>
        ) : (
          <View style={[s.stickerChip, isSponsored && s.sponsoredStickerChip]}>
            {isSponsored && <Ionicons name="megaphone" size={9} color={Colors.accent} style={{ marginRight: 3 }} />}
            <Text style={[s.stickerText, isSponsored && { color: Colors.accent }]}>
              {msg.content}
            </Text>
          </View>
        )}
      </View>
    );
  }

  const isPulsePack = msg.type === "meme";
  const isSub = msg.user?.isSubscriber;
  const isCreator = msg.user?.isCreator;
  const isPro = msg.user?.tier === "pro_monthly";
  const isTopGifter = msg.user?.isTopGifter;

  return (
    <View style={[s.bubble, isSub && s.subBubble]}>
      {/* Badges */}
      <View style={s.badges}>
        {isCreator && (
          <View style={[s.badge, { backgroundColor: Colors.primary }]}>
            <Ionicons name="mic" size={8} color="#fff" />
          </View>
        )}
        {isPro && (
          <View style={[s.badge, { backgroundColor: "#7C4DFF" }]}>
            <Text style={s.badgeText}>PRO</Text>
          </View>
        )}
        {isSub && !isPro && (
          <View style={[s.badge, { backgroundColor: Colors.accent }]}>
            <Ionicons name="flash" size={8} color="#000" />
          </View>
        )}
        {msg.user?.isVerified && (
          <Ionicons name="checkmark-circle" size={12} color={Colors.accent} style={{ marginRight: 2 }} />
        )}
        {isTopGifter && <Text style={{ fontSize: 10, marginRight: 2 }}>👑</Text>}
      </View>

      {/* Username */}
      <Text
        style={[
          s.username,
          isCreator && { color: Colors.primary },
          isSub && !isPro && { color: Colors.accent },
          isPro && { color: "#B388FF", textShadowColor: "rgba(179,136,255,0.5)", textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 6 },
        ]}
      >
        {msg.user?.name || "User"}
      </Text>

      {/* Content */}
      {isPulsePack ? (
        <View style={s.memeChip}>
          <Text style={s.memeText}>{msg.content}</Text>
        </View>
      ) : (
        <Text style={s.content}>{msg.content}</Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  systemMsg: {
    paddingVertical: 4,
    paddingHorizontal: 12,
  },
  systemMsgText: {
    color: "#888",
    fontSize: 11,
    fontStyle: "italic",
  },
  celebration: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,183,3,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,183,3,0.25)",
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginVertical: 4,
    marginHorizontal: 8,
    gap: 8,
  },
  celebrationPro: {
    backgroundColor: "rgba(124,77,255,0.12)",
    borderColor: "rgba(124,77,255,0.25)",
  },
  celebrationEmoji: {
    fontSize: 20,
  },
  celebrationName: {
    color: Colors.accent,
    fontWeight: "700",
    fontSize: 13,
  },
  celebrationMsg: {
    color: "#aaa",
    fontSize: 11,
  },
  bubble: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    paddingVertical: 3,
    paddingHorizontal: 10,
    gap: 3,
  },
  subBubble: {
    backgroundColor: "rgba(255,183,3,0.06)",
    borderRadius: 8,
    marginHorizontal: 4,
    marginVertical: 1,
  },
  badges: {
    flexDirection: "row",
    alignItems: "center",
    marginRight: 4,
  },
  badge: {
    borderRadius: 8,
    width: 16,
    height: 16,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 2,
  },
  badgeText: {
    color: "#fff",
    fontSize: 7,
    fontWeight: "800",
  },
  username: {
    color: "#aaa",
    fontSize: 12,
    fontWeight: "700",
    marginRight: 4,
  },
  content: {
    color: "#e0e0e0",
    fontSize: 13,
  },
  memeChip: {
    backgroundColor: "rgba(255,183,3,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,183,3,0.3)",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  memeText: {
    color: Colors.accent,
    fontSize: 13,
    fontWeight: "800",
  },
  stickerBubble: {
    backgroundColor: "rgba(255, 255, 255, 0.03)",
    borderRadius: 10,
    marginHorizontal: 4,
    marginVertical: 2,
    paddingVertical: 5,
  },
  sponsoredStickerBubble: {
    backgroundColor: "rgba(245, 180, 0, 0.05)",
    borderWidth: 1,
    borderColor: "rgba(245, 180, 0, 0.1)",
  },
  stickerEmoji: {
    fontSize: 24,
  },
  stickerChip: {
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    flexDirection: "row",
    alignItems: "center",
  },
  sponsoredStickerChip: {
    backgroundColor: "rgba(245, 180, 0, 0.1)",
    borderColor: "rgba(245, 180, 0, 0.2)",
  },
  stickerText: {
    color: "#ddd",
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
});
