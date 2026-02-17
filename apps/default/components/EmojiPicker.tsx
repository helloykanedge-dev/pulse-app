import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Modal, Pressable } from "react-native";
import { useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Colors } from "@/lib/theme";

const EMOJI_CATEGORIES: { label: string; icon: string; emojis: string[] }[] = [
  {
    label: "Smileys",
    icon: "happy-outline",
    emojis: [
      "😀", "😂", "🤣", "😍", "🥰", "😎", "🤩", "😘", "😭", "😢",
      "🥺", "😤", "😡", "🤯", "😱", "🤗", "😏", "🙄", "😴", "🤮",
      "🤑", "🤠", "😇", "🥳", "😈", "💀", "🤡", "👻", "😵", "🫠",
    ],
  },
  {
    label: "Gestures",
    icon: "hand-left-outline",
    emojis: [
      "👍", "👎", "👏", "🙌", "🤝", "✌️", "🤞", "🤘", "🤙", "💪",
      "👊", "✊", "🫶", "❤️", "🔥", "💯", "⭐", "✨", "💎", "🏆",
      "🎯", "🎉", "🎊", "🥇", "🏅", "👑", "💰", "💵", "🎁", "🙏",
    ],
  },
  {
    label: "Reactions",
    icon: "flash-outline",
    emojis: [
      "🔥", "❤️", "💜", "💙", "💚", "🧡", "💛", "🖤", "🤍", "💔",
      "💥", "💫", "⚡", "🌟", "💢", "💤", "🎵", "🎶", "🫡", "🫣",
      "🫢", "😮‍💨", "🤌", "💅", "🍿", "👀", "😤", "🥶", "🥵", "💀",
    ],
  },
  {
    label: "Nigeria",
    icon: "flag-outline",
    emojis: [
      "🇳🇬", "🦅", "🌍", "🥘", "🍛", "🍲", "🎭", "🪘", "🏴", "💚",
      "🤍", "🙏", "💪", "🔥", "💯", "⚡", "🎉", "🥳", "🏆", "👑",
    ],
  },
];

interface EmojiPickerProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (emoji: string) => void;
}

export function EmojiPicker({ visible, onClose, onSelect }: EmojiPickerProps) {
  const [activeCategory, setActiveCategory] = useState("Smileys");

  const currentEmojis = EMOJI_CATEGORIES.find((c) => c.label === activeCategory)?.emojis ?? EMOJI_CATEGORIES[0].emojis;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.container} onPress={(e) => e.stopPropagation()}>
          <View style={styles.header}>
            <View style={styles.handle} />
            <View style={styles.headerRow}>
              <Text style={styles.title}>Emoji</Text>
              <TouchableOpacity onPress={onClose} style={styles.doneBtn}>
                <Text style={styles.doneBtnText}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Category tabs */}
          <View style={styles.categoryRow}>
            {EMOJI_CATEGORIES.map((cat) => (
              <TouchableOpacity
                key={cat.label}
                style={[styles.categoryTab, activeCategory === cat.label && styles.categoryTabActive]}
                onPress={() => setActiveCategory(cat.label)}
              >
                <Ionicons
                  name={cat.icon as keyof typeof Ionicons.glyphMap}
                  size={18}
                  color={activeCategory === cat.label ? Colors.primary : "#555"}
                />
                <Text style={[styles.categoryLabel, activeCategory === cat.label && styles.categoryLabelActive]}>
                  {cat.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Emoji grid */}
          <ScrollView
            style={styles.emojiScroll}
            contentContainerStyle={styles.emojiGrid}
            showsVerticalScrollIndicator={false}
          >
            {currentEmojis.map((emoji) => (
              <TouchableOpacity
                key={emoji}
                style={styles.emojiButton}
                onPress={() => {
                  onSelect(emoji);
                }}
              >
                <Text style={styles.emoji}>{emoji}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  container: {
    backgroundColor: "#141417",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 24,
    maxHeight: 380,
    borderWidth: 1,
    borderColor: "#1f1f23",
    borderBottomWidth: 0,
  },
  header: {
    paddingBottom: 4,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#333",
    alignSelf: "center",
    marginTop: 10,
    marginBottom: 8,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  title: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  doneBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: "rgba(225,6,0,0.15)",
    borderRadius: 12,
  },
  doneBtnText: {
    color: Colors.primary,
    fontSize: 13,
    fontWeight: "700",
  },
  categoryRow: {
    flexDirection: "row",
    paddingHorizontal: 8,
    marginBottom: 6,
    gap: 2,
  },
  categoryTab: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 8,
    borderRadius: 10,
    gap: 2,
  },
  categoryTabActive: {
    backgroundColor: "rgba(225,6,0,0.08)",
  },
  categoryLabel: {
    fontSize: 9,
    color: "#555",
    fontWeight: "600",
  },
  categoryLabelActive: {
    color: Colors.primary,
  },
  emojiScroll: {
    maxHeight: 240,
  },
  emojiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 8,
    gap: 2,
  },
  emojiButton: {
    width: "12.5%",
    aspectRatio: 1,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 8,
  },
  emoji: {
    fontSize: 24,
  },
  emojiBtn: {
    width: "12.5%",
    aspectRatio: 1,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 8,
  },
  emojiText: {
    fontSize: 24,
  },
});
