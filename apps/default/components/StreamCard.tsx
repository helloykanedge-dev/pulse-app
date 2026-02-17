import React, { useEffect, useRef } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  DimensionValue,
  ViewStyle,
  Animated,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Id } from "@/convex/_generated/dataModel";
import { Colors } from "@/lib/theme";

export interface Stream {
  _id: Id<"streams">;
  title?: string;
  status?: string;
  thumbnailUrl?: string;
  viewerCount?: number;
  creator?: {
    name?: string;
    image?: string;
  } | null;
  category?: string;
}

interface StreamCardProps {
  stream: Stream;
  width?: DimensionValue;
  style?: ViewStyle;
  variant?: "default" | "hero" | "compact";
}

function getInitials(name?: string): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.charAt(0).toUpperCase();
}

function formatViewers(count: number): string {
  if (count >= 1000) return (count / 1000).toFixed(1).replace(/\.0$/, "") + "K";
  return String(count);
}

export default function StreamCard({ stream, width, style, variant = "default" }: StreamCardProps) {
  const router = useRouter();
  const isLive = stream.status === "live";
  const isStarting = stream.status === "starting";
  const isActive = isLive || isStarting;
  const cardWidth: DimensionValue = width || 280;
  const creatorName = stream.creator?.name || "Creator";
  const creatorImage = stream.creator?.image;
  const viewers = stream.viewerCount || 0;

  // Pulsing animations
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const scanAnim = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!isActive) return;
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 0.15, duration: 800, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      ])
    );
    const glow = Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, { toValue: 1, duration: 1500, useNativeDriver: true }),
        Animated.timing(glowAnim, { toValue: 0, duration: 1500, useNativeDriver: true }),
      ])
    );
    // Scanline sweep
    const scan = Animated.loop(
      Animated.timing(scanAnim, { toValue: 1, duration: 3000, useNativeDriver: true })
    );
    pulse.start();
    glow.start();
    scan.start();
    return () => { pulse.stop(); glow.stop(); scan.stop(); };
  }, [isActive, pulseAnim, glowAnim, scanAnim]);

  const isHero = variant === "hero";

  return (
    <TouchableOpacity
      style={[styles.card, { width: cardWidth }, isHero && styles.heroCard, style]}
      onPress={() => router.push(`/stream/${stream._id}`)}
      activeOpacity={0.9}
    >
      {/* Holographic glow border for live */}
      {isLive && (
        <Animated.View
          style={[
            styles.glowBorder,
            {
              opacity: glowAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [0.12, 0.35],
              }),
            },
          ]}
        />
      )}

      <View style={[styles.thumbnailContainer, isHero && styles.heroThumbnail]}>
        {stream.thumbnailUrl ? (
          <Image source={{ uri: stream.thumbnailUrl }} style={styles.thumbnail} resizeMode="cover" />
        ) : (
          <LinearGradient
            colors={isLive ? ["#0c0412", "#080818", "#04050a"] : ["#080a14", "#060810", "#04050a"]}
            style={styles.thumbnail}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={styles.placeholderContent}>
              {/* Grid lines */}
              <View style={styles.gridOverlay}>
                {[0, 1, 2].map((i) => (
                  <View key={`h${i}`} style={[styles.gridLine, { top: `${25 + i * 25}%` }]} />
                ))}
                {[0, 1, 2].map((i) => (
                  <View key={`v${i}`} style={[styles.gridLineV, { left: `${25 + i * 25}%` }]} />
                ))}
              </View>
              <View style={[styles.placeholderIcon, isLive && styles.placeholderIconLive]}>
                <Ionicons
                  name="radio"
                  size={isHero ? 30 : 22}
                  color={isLive ? Colors.primary : Colors.cyan}
                />
              </View>
            </View>
          </LinearGradient>
        )}

        {/* Bottom gradient */}
        <LinearGradient
          colors={["transparent", "rgba(4,5,10,0.5)", "rgba(4,5,10,0.95)"] as const}
          style={styles.bottomGradient}
        />

        {/* Scanline effect for live */}
        {isLive && (
          <Animated.View
            style={[
              styles.scanline,
              {
                transform: [{
                  translateY: scanAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-10, 200],
                  }),
                }],
              },
            ]}
          />
        )}

        {/* Top badges */}
        <View style={styles.badgeRow}>
          {isLive && (
            <View style={styles.liveBadge}>
              <Animated.View style={[styles.liveDot, { opacity: pulseAnim }]} />
              <Text style={styles.liveText}>LIVE</Text>
            </View>
          )}
          {isStarting && (
            <View style={styles.startingBadge}>
              <Animated.View style={[styles.liveDot, { opacity: pulseAnim }]} />
              <Text style={styles.liveText}>STARTING</Text>
            </View>
          )}
          {!isActive && (
            <View style={styles.upcomingBadge}>
              <Ionicons name="time-outline" size={9} color={Colors.cyan} />
              <Text style={styles.upcomingText}>UPCOMING</Text>
            </View>
          )}

          {isActive && viewers > 0 && (
            <View style={styles.viewerBadge}>
              <Ionicons name="eye" size={10} color={Colors.cyan} />
              <Text style={styles.viewerText}>{formatViewers(viewers)}</Text>
            </View>
          )}
        </View>

        {/* Bottom info overlay */}
        <View style={styles.bottomOverlay}>
          <View style={styles.bottomLeft}>
            {stream.category && (
              <View style={styles.categoryPill}>
                <Text style={styles.categoryText}>{stream.category}</Text>
              </View>
            )}
            <Text style={[styles.overlayTitle, isHero && styles.heroTitle]} numberOfLines={isHero ? 2 : 1}>
              {stream.title || "Untitled Stream"}
            </Text>
          </View>
        </View>
      </View>

      {/* Creator info */}
      <View style={styles.infoContainer}>
        <View style={[styles.avatarRing, isLive && styles.avatarRingLive]}>
          {creatorImage ? (
            <Image source={{ uri: creatorImage }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarPlaceholder]}>
              <Text style={styles.avatarInitial}>{getInitials(creatorName)}</Text>
            </View>
          )}
        </View>
        <View style={styles.textContainer}>
          <Text style={styles.creatorName} numberOfLines={1}>{creatorName}</Text>
          {isActive && viewers > 0 && (
            <Text style={styles.viewerSubtext}>{formatViewers(viewers)} watching</Text>
          )}
        </View>
        {isLive && (
          <View style={styles.watchBtn}>
            <Text style={styles.watchBtnText}>ENTER</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

// Skeleton loader
export function StreamCardSkeleton({ width, style }: { width?: DimensionValue; style?: ViewStyle }) {
  const shimmerAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, { toValue: 1, duration: 1200, useNativeDriver: true }),
        Animated.timing(shimmerAnim, { toValue: 0, duration: 1200, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [shimmerAnim]);

  const opacity = shimmerAnim.interpolate({ inputRange: [0, 1], outputRange: [0.08, 0.2] });

  return (
    <View style={[styles.card, { width: width || 280 }, style]}>
      <Animated.View style={[styles.thumbnailContainer, { backgroundColor: "#0a0c14", opacity }]} />
      <View style={styles.infoContainer}>
        <Animated.View style={[styles.avatar, { backgroundColor: "#0a0c14", opacity }]} />
        <View style={styles.textContainer}>
          <Animated.View style={{ width: "70%", height: 10, borderRadius: 5, backgroundColor: "#0a0c14", opacity }} />
          <Animated.View style={{ width: "45%", height: 8, borderRadius: 4, backgroundColor: "#0a0c14", opacity, marginTop: 6 }} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: "relative",
  },
  heroCard: {},
  glowBorder: {
    position: "absolute",
    top: -2,
    left: -2,
    right: -2,
    bottom: -2,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    zIndex: -1,
  },
  thumbnailContainer: {
    width: "100%",
    aspectRatio: 16 / 9,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: Colors.bgCard,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  heroThumbnail: {
    aspectRatio: 4 / 3,
    borderRadius: 20,
  },
  thumbnail: {
    width: "100%",
    height: "100%",
  },
  placeholderContent: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  gridOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  gridLine: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: "rgba(0,240,255,0.03)",
  },
  gridLineV: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: "rgba(0,240,255,0.03)",
  },
  placeholderIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: Colors.cyanSoft,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(0,240,255,0.12)",
  },
  placeholderIconLive: {
    backgroundColor: Colors.primarySoft,
    borderColor: "rgba(225,6,0,0.15)",
  },
  bottomGradient: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: "65%",
  },
  scanline: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: "rgba(0,240,255,0.08)",
    shadowColor: Colors.cyan,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  badgeRow: {
    position: "absolute",
    top: 10,
    left: 10,
    right: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
    gap: 5,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 12,
    elevation: 6,
  },
  liveDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#fff",
  },
  liveText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.5,
  },
  startingBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.accent,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
    gap: 5,
    shadowColor: Colors.accent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
  },
  upcomingBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,240,255,0.08)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    gap: 4,
    borderWidth: 1,
    borderColor: "rgba(0,240,255,0.15)",
  },
  upcomingText: {
    color: Colors.cyan,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
  },
  viewerBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(4,5,10,0.7)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    gap: 4,
    borderWidth: 1,
    borderColor: "rgba(0,240,255,0.1)",
  },
  viewerText: {
    color: Colors.cyan,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  bottomOverlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    padding: 12,
  },
  bottomLeft: {
    gap: 6,
  },
  categoryPill: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(0,240,255,0.08)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: "rgba(0,240,255,0.12)",
  },
  categoryText: {
    color: Colors.cyan,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  overlayTitle: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.3,
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  infoContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 2,
  },
  avatarRing: {
    borderRadius: 18,
    padding: 1.5,
    borderWidth: 1.5,
    borderColor: Colors.border,
    marginRight: 10,
  },
  avatarRingLive: {
    borderColor: Colors.cyan,
    shadowColor: Colors.cyan,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
  },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Colors.bgCard,
  },
  avatarPlaceholder: {
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.bgElevated,
  },
  avatarInitial: {
    color: Colors.cyan,
    fontSize: 12,
    fontWeight: "800",
  },
  textContainer: {
    flex: 1,
    justifyContent: "center",
  },
  creatorName: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  viewerSubtext: {
    color: Colors.textDim,
    fontSize: 11,
    marginTop: 1,
    letterSpacing: 0.2,
  },
  watchBtn: {
    backgroundColor: "transparent",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: Colors.primary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
  },
  watchBtnText: {
    color: Colors.primary,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1.5,
  },
});
