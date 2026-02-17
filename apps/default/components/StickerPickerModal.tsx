import React, { useState, useCallback, useMemo, useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Pressable,
  ScrollView,
  Animated,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Colors, Radius, Spacing, Typography } from "@/lib/theme";
import * as Haptics from "expo-haptics";

// ─── Types ───
interface Sticker {
  label: string;
  code: string;
  imageUrl?: string;
  isAnimated?: boolean;
}

interface StickerPack {
  id: string;
  name: string;
  type: "platform" | "creator" | "sponsored";
  tierRequired: string;
  isLocked: boolean;
  icon: string;
  stickers: Sticker[];
  isEmpty?: boolean;
  brandName?: string;
  brandLogoUrl?: string;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  onSendSticker: (sticker: Sticker, packType: string, tierRequired: string) => void;
  onSubscribe: () => void;
  creatorId: Id<"users"> | undefined;
  streamId: Id<"streams">;
}

// ─── Animated Sticker Chip ───
function StickerChip({
  sticker,
  onPress,
  isLocked,
  packType,
  isAnimated,
}: {
  sticker: Sticker;
  onPress: () => void;
  isLocked: boolean;
  packType: string;
  isAnimated?: boolean;
}) {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isAnimated) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, { toValue: 1, duration: 1500, useNativeDriver: false }),
          Animated.timing(glowAnim, { toValue: 0, duration: 1500, useNativeDriver: false }),
        ])
      ).start();
    }
  }, [isAnimated]);

  const handlePress = useCallback(() => {
    if (isLocked) return;
    Animated.sequence([
      Animated.timing(scaleAnim, { toValue: 0.9, duration: 60, useNativeDriver: true }),
      Animated.timing(scaleAnim, { toValue: 1, duration: 120, useNativeDriver: true }),
    ]).start();
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    onPress();
  }, [isLocked, onPress]);

  const isEmoji = sticker.label.length <= 4 && /[\p{Emoji}]/u.test(sticker.label);
  const isSponsored = packType === "sponsored";

  const borderColor = isSponsored
    ? "rgba(245, 180, 0, 0.25)"
    : isAnimated
      ? "rgba(123, 97, 255, 0.3)"
      : "rgba(255, 255, 255, 0.06)";

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <TouchableOpacity
        style={[
          styles.stickerChip,
          isEmoji && styles.stickerChipEmoji,
          { borderColor },
          isLocked && styles.stickerChipLocked,
        ]}
        onPress={handlePress}
        activeOpacity={isLocked ? 1 : 0.7}
        disabled={isLocked}
      >
        {isLocked && (
          <View style={styles.stickerLockIcon}>
            <Ionicons name="lock-closed" size={8} color="#555" />
          </View>
        )}
        <Text
          style={[
            isEmoji ? styles.stickerEmojiText : styles.stickerLabelText,
            isLocked && { opacity: 0.35 },
            isSponsored && styles.stickerSponsoredText,
          ]}
          numberOfLines={1}
        >
          {sticker.label}
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ─── Tab Button ───
function PackTab({
  pack,
  isActive,
  onPress,
}: {
  pack: StickerPack;
  isActive: boolean;
  onPress: () => void;
}) {
  const iconName = (
    pack.icon === "flash"
      ? "flash"
      : pack.icon === "diamond"
        ? "diamond"
        : pack.icon === "star"
          ? "star"
          : pack.icon === "megaphone"
            ? "megaphone"
            : "happy-outline"
  ) as keyof typeof Ionicons.glyphMap;

  const iconColor = isActive
    ? pack.type === "sponsored"
      ? Colors.accent
      : pack.tierRequired === "pro"
        ? "#B388FF"
        : Colors.accent
    : "#555";

  return (
    <TouchableOpacity
      style={[styles.packTab, isActive && styles.packTabActive]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Ionicons name={iconName} size={14} color={iconColor} />
      <Text
        style={[
          styles.packTabLabel,
          isActive && { color: "#fff" },
        ]}
        numberOfLines={1}
      >
        {pack.name}
      </Text>
      {pack.isLocked && (
        <Ionicons name="lock-closed" size={9} color="#444" style={{ marginLeft: 2 }} />
      )}
      {pack.type === "sponsored" && (
        <View style={styles.sponsoredBadge}>
          <Text style={styles.sponsoredBadgeText}>AD</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

// ─── Locked Pack Overlay ───
function LockedOverlay({
  tierRequired,
  onSubscribe,
}: {
  tierRequired: string;
  onSubscribe: () => void;
}) {
  const isPro = tierRequired === "pro";

  return (
    <View style={styles.lockedOverlay}>
      <View style={[styles.lockedIconCircle, isPro && { borderColor: "rgba(123, 97, 255, 0.3)" }]}>
        <Ionicons
          name="lock-closed"
          size={24}
          color={isPro ? "#B388FF" : Colors.accent}
        />
      </View>
      <Text style={styles.lockedTitle}>
        {isPro ? "Pro Exclusive Pack" : "Subscriber Pack"}
      </Text>
      <Text style={styles.lockedDesc}>
        {isPro
          ? "Upgrade to Pulse Pro to unlock exclusive stickers"
          : "Subscribe to unlock this sticker pack"}
      </Text>
      <TouchableOpacity
        style={[styles.lockedCTA, isPro && { backgroundColor: "#7C4DFF" }]}
        onPress={() => {
          if (Platform.OS !== "web") {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          }
          onSubscribe();
        }}
        activeOpacity={0.8}
      >
        <Ionicons name={isPro ? "diamond" : "flash"} size={16} color="#fff" />
        <Text style={styles.lockedCTAText}>
          {isPro ? "Go Pro — $9.99/mo" : "Subscribe — $4.99/mo"}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── Empty Pack State ───
function EmptyPackState({ packName }: { packName: string }) {
  return (
    <View style={styles.emptyState}>
      <Ionicons name="albums-outline" size={32} color="#333" />
      <Text style={styles.emptyStateText}>No stickers in {packName} yet</Text>
      <Text style={styles.emptyStateSubtext}>
        The creator hasn't added custom stickers
      </Text>
    </View>
  );
}

// ─── Main Modal ───
export function StickerPickerModal({
  visible,
  onClose,
  onSendSticker,
  onSubscribe,
  creatorId,
  streamId,
}: Props) {
  const [activePackId, setActivePackId] = useState("reactions");

  const packsData = useQuery(
    api.stickers.getPacksForStream,
    creatorId ? { creatorId } : "skip"
  );

  const packs: StickerPack[] = useMemo(
    () => (packsData?.packs as StickerPack[]) ?? [],
    [packsData]
  );

  const activePack = useMemo(
    () => packs.find((p) => p.id === activePackId) ?? packs[0],
    [packs, activePackId]
  );

  // Reset to first tab when modal opens
  useEffect(() => {
    if (visible) setActivePackId("reactions");
  }, [visible]);

  const handleStickerPress = useCallback(
    (sticker: Sticker) => {
      if (!activePack) return;
      onSendSticker(sticker, activePack.type, activePack.tierRequired);
    },
    [activePack, onSendSticker]
  );

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="slide">
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.container} onPress={(e) => e.stopPropagation()}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerHandle} />
            <View style={styles.headerRow}>
              <Text style={styles.headerTitle}>Stickers</Text>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <Ionicons name="close" size={18} color="#666" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Pack Tabs */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.tabBar}
            contentContainerStyle={styles.tabBarContent}
          >
            {packs.map((pack) => (
              <PackTab
                key={pack.id}
                pack={pack}
                isActive={activePackId === pack.id}
                onPress={() => setActivePackId(pack.id)}
              />
            ))}
          </ScrollView>

          {/* Sticker Grid */}
          <View style={styles.gridContainer}>
            {activePack?.isLocked ? (
              <LockedOverlay
                tierRequired={activePack.tierRequired}
                onSubscribe={onSubscribe}
              />
            ) : activePack?.isEmpty ? (
              <EmptyPackState packName={activePack.name} />
            ) : (
              <ScrollView
                contentContainerStyle={styles.gridContent}
                showsVerticalScrollIndicator={false}
              >
                {/* Sponsored brand label */}
                {activePack?.type === "sponsored" && activePack.brandName && (
                  <View style={styles.sponsoredHeader}>
                    <Ionicons name="megaphone" size={12} color={Colors.accent} />
                    <Text style={styles.sponsoredHeaderText}>
                      Sponsored by {activePack.brandName}
                    </Text>
                  </View>
                )}

                <View style={styles.grid}>
                  {(activePack?.stickers ?? []).map((sticker, index) => (
                    <StickerChip
                      key={`${sticker.code}_${index}`}
                      sticker={sticker}
                      onPress={() => handleStickerPress(sticker)}
                      isLocked={activePack?.isLocked ?? false}
                      packType={activePack?.type ?? "platform"}
                      isAnimated={sticker.isAnimated}
                    />
                  ))}
                </View>
              </ScrollView>
            )}
          </View>

          {/* Tier indicator */}
          {activePack && !activePack.isLocked && activePack.tierRequired !== "free" && (
            <View style={styles.tierIndicator}>
              <Ionicons
                name={activePack.tierRequired === "pro" ? "diamond" : "flash"}
                size={11}
                color={activePack.tierRequired === "pro" ? "#B388FF" : Colors.accent}
              />
              <Text style={styles.tierIndicatorText}>
                {activePack.tierRequired === "pro" ? "Pro" : "Subscriber"} pack
              </Text>
            </View>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ─── Styles ───
const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "flex-end",
  },
  container: {
    backgroundColor: Colors.bg,
    borderTopLeftRadius: Radius.xxl,
    borderTopRightRadius: Radius.xxl,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.04)",
    borderBottomWidth: 0,
    maxHeight: "55%",
    minHeight: 340,
    paddingBottom: Platform.OS === "ios" ? 34 : 16,
  },
  header: {
    alignItems: "center",
    paddingTop: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xs,
  },
  headerHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    marginBottom: Spacing.sm,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
  },
  headerTitle: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    alignItems: "center",
    justifyContent: "center",
  },

  // Tab Bar
  tabBar: {
    maxHeight: 40,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.04)",
  },
  tabBarContent: {
    paddingHorizontal: Spacing.md,
    gap: 4,
    alignItems: "center",
  },
  packTab: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.sm,
  },
  packTabActive: {
    backgroundColor: "rgba(255, 255, 255, 0.06)",
  },
  packTabLabel: {
    color: "#555",
    fontSize: 12,
    fontWeight: "600",
  },
  sponsoredBadge: {
    backgroundColor: "rgba(245, 180, 0, 0.15)",
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 3,
    marginLeft: 2,
  },
  sponsoredBadgeText: {
    color: Colors.accent,
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 0.5,
  },

  // Grid
  gridContainer: {
    flex: 1,
    minHeight: 180,
  },
  gridContent: {
    padding: Spacing.md,
    paddingBottom: Spacing.lg,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },

  // Sticker Chips
  stickerChip: {
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.06)",
    borderRadius: Radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 60,
    position: "relative",
  },
  stickerChipEmoji: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    minWidth: 48,
    backgroundColor: "rgba(255, 255, 255, 0.03)",
  },
  stickerChipLocked: {
    opacity: 0.4,
  },
  stickerLockIcon: {
    position: "absolute",
    top: 2,
    right: 2,
  },
  stickerEmojiText: {
    fontSize: 22,
  },
  stickerLabelText: {
    color: "#ddd",
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  stickerSponsoredText: {
    color: Colors.accent,
  },

  // Locked Overlay
  lockedOverlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 12,
  },
  lockedIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "rgba(245, 180, 0, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(245, 180, 0, 0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  lockedTitle: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  lockedDesc: {
    color: "#777",
    fontSize: 13,
    textAlign: "center",
    lineHeight: 18,
  },
  lockedCTA: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: Radius.lg,
    marginTop: 8,
  },
  lockedCTAText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
  },

  // Empty State
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 8,
  },
  emptyStateText: {
    color: "#666",
    fontSize: 14,
    fontWeight: "600",
  },
  emptyStateSubtext: {
    color: "#444",
    fontSize: 12,
    textAlign: "center",
  },

  // Sponsored Header
  sponsoredHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  sponsoredHeaderText: {
    color: Colors.accent,
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.3,
    opacity: 0.7,
  },

  // Tier Indicator
  tierIndicator: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.03)",
  },
  tierIndicatorText: {
    color: "#555",
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
});
