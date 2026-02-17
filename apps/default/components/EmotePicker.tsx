import React, { useState, useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity, TextInput, ScrollView, Animated, Easing } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Colors } from "@/lib/theme";

// Emote data type
interface Emote {
  name: string;
  shortcode: string;
  emoji: string;
  type: string;
  locked: boolean;
  tierRequired: string;
  packName: string;
  keywords?: string[];
}

interface EmotePickerProps {
  emotes: {
    free: Emote[];
    pulsePack: Emote[];
    isSubscriber: boolean;
  };
  onSelectEmote: (emote: Emote) => void;
  onSubscribe?: () => void;
  onClose: () => void;
}

type TabKey = "reactions" | "pulse_pack";

function AnimatedEmote({ emoji }: { emoji: string }) {
  const bounceAnim = React.useRef(new Animated.Value(1)).current;

  React.useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(bounceAnim, { toValue: 1.15, duration: 400, easing: Easing.ease, useNativeDriver: true }),
        Animated.timing(bounceAnim, { toValue: 1, duration: 400, easing: Easing.ease, useNativeDriver: true }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [bounceAnim]);

  return (
    <Animated.Text style={[styles.emoteEmoji, { transform: [{ scale: bounceAnim }] }]}>
      {emoji}
    </Animated.Text>
  );
}

export default function EmotePicker({ emotes, onSelectEmote, onSubscribe, onClose }: EmotePickerProps) {
  const [activeTab, setActiveTab] = useState<TabKey>("reactions");
  const [search, setSearch] = useState("");

  const currentEmotes = activeTab === "reactions" ? emotes.free : emotes.pulsePack;

  const filtered = useMemo(() => {
    if (!search) return currentEmotes;
    const q = search.toLowerCase();
    return currentEmotes.filter((e) =>
      e.name.toLowerCase().includes(q) ||
      e.shortcode.toLowerCase().includes(q) ||
      (e.keywords || []).some((k) => k.includes(q))
    );
  }, [currentEmotes, search]);

  const staticEmotes = filtered.filter((e) => e.type === "static");
  const animatedEmotes = filtered.filter((e) => e.type === "animated");

  const handleSelect = (emote: Emote) => {
    if (emote.locked) {
      onSubscribe?.();
      return;
    }
    onSelectEmote(emote);
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Emotes</Text>
        <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
          <Ionicons name="close" size={18} color="#adadb8" />
        </TouchableOpacity>
      </View>

      {/* Search */}
      <View style={styles.searchRow}>
        <Ionicons name="search" size={14} color="#4a4a5a" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search emotes..."
          placeholderTextColor="#4a4a5a"
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch("")}>
            <Ionicons name="close-circle" size={14} color="#4a4a5a" />
          </TouchableOpacity>
        )}
      </View>

      {/* Tabs */}
      <View style={styles.tabRow}>
        <TouchableOpacity
          style={[styles.tab, activeTab === "reactions" && styles.tabActive]}
          onPress={() => setActiveTab("reactions")}
        >
          <Text style={[styles.tabText, activeTab === "reactions" && styles.tabTextActive]}>Reactions</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === "pulse_pack" && styles.tabActive]}
          onPress={() => setActiveTab("pulse_pack")}
        >
          <View style={styles.tabWithBadge}>
            <Text style={[styles.tabText, activeTab === "pulse_pack" && styles.tabTextActive]}>Pulse Pack</Text>
            {!emotes.isSubscriber && (
              <Ionicons name="lock-closed" size={10} color="#6b6b7b" />
            )}
          </View>
        </TouchableOpacity>
      </View>

      {/* Emote Grid */}
      <ScrollView style={styles.scrollArea} showsVerticalScrollIndicator={false}>
        {/* Sub upsell for locked tab */}
        {activeTab === "pulse_pack" && !emotes.isSubscriber && (
          <TouchableOpacity style={styles.upsellBanner} onPress={onSubscribe}>
            <Ionicons name="star" size={16} color={Colors.accent} />
            <View style={{ flex: 1 }}>
              <Text style={styles.upsellTitle}>Unlock Pulse Pack</Text>
              <Text style={styles.upsellSub}>Subscribe to use 32 exclusive emotes & stickers</Text>
            </View>
            <Ionicons name="chevron-forward" size={14} color={Colors.accent} />
          </TouchableOpacity>
        )}

        {/* Static emotes */}
        {staticEmotes.length > 0 && (
          <>
            {activeTab === "pulse_pack" && animatedEmotes.length > 0 && (
              <Text style={styles.sectionLabel}>Emotes</Text>
            )}
            <View style={styles.emoteGrid}>
              {staticEmotes.map((emote, idx) => (
                <TouchableOpacity
                  key={`${emote.shortcode}-${idx}`}
                  style={[styles.emoteCell, emote.locked && styles.emoteCellLocked]}
                  onPress={() => handleSelect(emote)}
                  activeOpacity={0.6}
                >
                  <Text style={styles.emoteEmoji}>{emote.emoji}</Text>
                  {emote.locked && (
                    <View style={styles.lockOverlay}>
                      <Ionicons name="lock-closed" size={10} color="#fff" />
                    </View>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {/* Animated stickers */}
        {animatedEmotes.length > 0 && (
          <>
            <Text style={styles.sectionLabel}>Animated Stickers</Text>
            <View style={styles.stickerGrid}>
              {animatedEmotes.map((emote, idx) => (
                <TouchableOpacity
                  key={`${emote.shortcode}-${idx}`}
                  style={[styles.stickerCell, emote.locked && styles.emoteCellLocked]}
                  onPress={() => handleSelect(emote)}
                  activeOpacity={0.6}
                >
                  {emote.locked ? (
                    <Text style={styles.stickerEmoji}>{emote.emoji}</Text>
                  ) : (
                    <AnimatedEmote emoji={emote.emoji} />
                  )}
                  <Text style={styles.stickerName} numberOfLines={1}>{emote.name.replace("Pulse ", "")}</Text>
                  {emote.locked && (
                    <View style={styles.lockOverlay}>
                      <Ionicons name="lock-closed" size={10} color="#fff" />
                    </View>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {filtered.length === 0 && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>No emotes found</Text>
          </View>
        )}

        <View style={{ height: 16 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#141417", borderTopLeftRadius: 16, borderTopRightRadius: 16,
    maxHeight: 380, borderWidth: 1, borderColor: "#1a1a1e",
  },
  header: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingHorizontal: 14, paddingTop: 12, paddingBottom: 8,
  },
  headerTitle: { color: "#efeff1", fontSize: 14, fontWeight: "700" },
  closeBtn: {
    width: 28, height: 28, borderRadius: 14, backgroundColor: "#1f1f23",
    justifyContent: "center", alignItems: "center",
  },
  searchRow: {
    flexDirection: "row", alignItems: "center", marginHorizontal: 12, marginBottom: 8,
    backgroundColor: "#0e0e10", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, gap: 6,
  },
  searchInput: { flex: 1, color: "#efeff1", fontSize: 13 },
  tabRow: { flexDirection: "row", paddingHorizontal: 12, gap: 4, marginBottom: 8 },
  tab: {
    paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, backgroundColor: "#0e0e10",
  },
  tabActive: { backgroundColor: "rgba(225,6,0,0.12)" },
  tabText: { color: "#6b6b7b", fontSize: 12, fontWeight: "600" },
  tabTextActive: { color: Colors.primary },
  tabWithBadge: { flexDirection: "row", alignItems: "center", gap: 4 },
  scrollArea: { maxHeight: 260, paddingHorizontal: 12 },
  sectionLabel: {
    color: "#4a4a5a", fontSize: 10, fontWeight: "700", textTransform: "uppercase",
    letterSpacing: 0.5, marginTop: 8, marginBottom: 6,
  },
  upsellBanner: {
    flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: "rgba(255,183,3,0.08)", borderRadius: 10, padding: 12, marginBottom: 10,
    borderWidth: 1, borderColor: "rgba(255,183,3,0.15)",
  },
  upsellTitle: { color: Colors.accent, fontSize: 12, fontWeight: "700" },
  upsellSub: { color: "#6b6b7b", fontSize: 11 },
  emoteGrid: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  emoteCell: {
    width: 44, height: 44, borderRadius: 10, backgroundColor: "#0e0e10",
    justifyContent: "center", alignItems: "center",
  },
  emoteCellLocked: { opacity: 0.4 },
  emoteEmoji: { fontSize: 22 },
  lockOverlay: {
    position: "absolute", bottom: 2, right: 2,
    backgroundColor: "rgba(0,0,0,0.6)", borderRadius: 6, padding: 2,
  },
  stickerGrid: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  stickerCell: {
    width: 72, height: 72, borderRadius: 12, backgroundColor: "#0e0e10",
    justifyContent: "center", alignItems: "center", padding: 4,
  },
  stickerEmoji: { fontSize: 28 },
  stickerName: { color: "#4a4a5a", fontSize: 9, marginTop: 2 },
  emptyState: { alignItems: "center", paddingVertical: 24 },
  emptyText: { color: "#4a4a5a", fontSize: 13 },
});
