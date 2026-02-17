import { View, Text, StyleSheet, Image } from "react-native";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Ionicons } from "@expo/vector-icons";
import { Colors } from "@/lib/theme";
import { Id } from "@/convex/_generated/dataModel";

interface StreamSupportOverlayProps {
  creatorId: Id<"users">;
  streamId: Id<"streams">;
  isCompact?: boolean;
}

export function StreamSupportOverlay({ creatorId, streamId, isCompact }: StreamSupportOverlayProps) {
  const topSupporters = useQuery(api.subscriptions.getTopSupporters, {
    creatorId,
    limit: 3,
  });
  const founderBadge = useQuery(api.subscriptions.getFounderBadge, {
    creatorId,
  });

  if (!topSupporters?.length && !founderBadge?.founderBadgeNumber) return null;

  return (
    <View style={[s.container, isCompact && s.containerCompact]}>
      {/* Founder Badge */}
      {founderBadge?.founderBadgeNumber && founderBadge.isActive && (
        <View style={s.founderBadge}>
          <Ionicons name="diamond" size={10} color={Colors.accent} />
          <Text style={s.founderText}>
            Founder #{founderBadge.founderBadgeNumber}
          </Text>
        </View>
      )}

      {/* Top Supporters */}
      {topSupporters && topSupporters.length > 0 && (
        <View style={s.supportersRow}>
          <View style={s.supportersHeader}>
            <Ionicons name="heart" size={10} color={Colors.primary} />
            <Text style={s.supportersLabel}>TOP SUPPORTERS</Text>
          </View>
          <View style={s.supportersList}>
            {topSupporters.map((supporter, i) => (
              <View key={supporter.userId} style={s.supporterItem}>
                <View style={[s.rankBadge, i === 0 && s.rankGold, i === 1 && s.rankSilver, i === 2 && s.rankBronze]}>
                  <Text style={s.rankText}>{supporter.rank}</Text>
                </View>
                {supporter.image ? (
                  <Image source={{ uri: supporter.image }} style={s.supporterAvatar} />
                ) : (
                  <View style={[s.supporterAvatar, s.supporterAvatarPlaceholder]}>
                    <Ionicons name="person" size={10} color={Colors.textDim} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <View style={s.supporterNameRow}>
                    <Text style={s.supporterName} numberOfLines={1}>
                      {supporter.name}
                    </Text>
                    {supporter.founderBadgeNumber && (
                      <View style={s.miniFounderBadge}>
                        <Ionicons name="diamond" size={7} color={Colors.accent} />
                      </View>
                    )}
                    {supporter.isSubscriber && (
                      <View style={s.miniSubBadge}>
                        <Text style={s.miniSubText}>
                          {supporter.tier === "pro_monthly" ? "PRO" : "SUB"}
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text style={s.supporterAmount}>
                    ${supporter.totalTipped.toFixed(0)} this month
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

export function SupportGoalBar({
  creatorId,
  goal,
}: {
  creatorId: Id<"users">;
  goal: number;
}) {
  const supportProgress = useQuery(api.supportEconomy.getStreamSupportProgress, {
    creatorId,
  });

  // Use backend support goal if available, fall back to passed goal
  const goalAmount = supportProgress?.goalAmount ?? goal * 100; // convert to cents
  const currentAmount = supportProgress?.currentAmount ?? 0;
  const label = supportProgress?.label ?? "SUPPORT GOAL";

  const goalDollars = goalAmount / 100;
  const currentDollars = currentAmount / 100;
  const progress = goalDollars > 0 ? Math.min(1, currentDollars / goalDollars) : 0;

  if (goalDollars <= 0 && goal <= 0) return null;

  return (
    <View style={s.goalContainer}>
      <View style={s.goalHeader}>
        <Ionicons name="trending-up" size={12} color={Colors.accent} />
        <Text style={s.goalLabel}>{label}</Text>
        <Text style={s.goalAmount}>
          ${currentDollars.toFixed(0)} / ${goalDollars.toFixed(0)}
        </Text>
      </View>
      <View style={s.goalBar}>
        <View
          style={[
            s.goalBarFill,
            { width: `${progress * 100}%` },
            progress >= 1 && s.goalBarComplete,
          ]}
        />
      </View>
      {progress >= 1 && (
        <Text style={s.goalComplete}>🎉 Goal reached!</Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  containerCompact: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  founderBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(255,183,3,0.12)",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignSelf: "flex-start",
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "rgba(255,183,3,0.2)",
  },
  founderText: {
    fontSize: 10,
    fontWeight: "900",
    color: Colors.accent,
    letterSpacing: 0.5,
  },
  supportersRow: {
    backgroundColor: "rgba(0,0,0,0.4)",
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
  },
  supportersHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 8,
  },
  supportersLabel: {
    fontSize: 8,
    fontWeight: "900",
    color: Colors.textDim,
    letterSpacing: 1.5,
  },
  supportersList: {
    gap: 6,
  },
  supporterItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  rankBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "rgba(255,255,255,0.08)",
    justifyContent: "center",
    alignItems: "center",
  },
  rankGold: {
    backgroundColor: "rgba(255,183,3,0.2)",
    borderWidth: 1,
    borderColor: "rgba(255,183,3,0.3)",
  },
  rankSilver: {
    backgroundColor: "rgba(192,192,192,0.15)",
    borderWidth: 1,
    borderColor: "rgba(192,192,192,0.2)",
  },
  rankBronze: {
    backgroundColor: "rgba(205,127,50,0.15)",
    borderWidth: 1,
    borderColor: "rgba(205,127,50,0.2)",
  },
  rankText: {
    fontSize: 9,
    fontWeight: "900",
    color: Colors.text,
  },
  supporterAvatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.bgElevated,
  },
  supporterAvatarPlaceholder: {
    justifyContent: "center",
    alignItems: "center",
  },
  supporterNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  supporterName: {
    fontSize: 11,
    fontWeight: "700",
    color: Colors.text,
    maxWidth: 80,
  },
  miniFounderBadge: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "rgba(255,183,3,0.15)",
    justifyContent: "center",
    alignItems: "center",
  },
  miniSubBadge: {
    backgroundColor: "rgba(0,240,255,0.12)",
    borderRadius: 3,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  miniSubText: {
    fontSize: 7,
    fontWeight: "900",
    color: Colors.cyan,
    letterSpacing: 0.5,
  },
  supporterAmount: {
    fontSize: 9,
    color: Colors.textDim,
    fontWeight: "600",
  },
  // Support Goal Bar
  goalContainer: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  goalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 6,
  },
  goalLabel: {
    fontSize: 8,
    fontWeight: "900",
    color: Colors.textDim,
    letterSpacing: 1.5,
    flex: 1,
  },
  goalAmount: {
    fontSize: 10,
    fontWeight: "800",
    color: Colors.accent,
  },
  goalBar: {
    height: 5,
    backgroundColor: "rgba(255,183,3,0.1)",
    borderRadius: 3,
    overflow: "hidden",
  },
  goalBarFill: {
    height: 5,
    backgroundColor: Colors.accent,
    borderRadius: 3,
  },
  goalBarComplete: {
    backgroundColor: Colors.success,
  },
  goalComplete: {
    fontSize: 10,
    color: Colors.success,
    fontWeight: "700",
    marginTop: 4,
    textAlign: "center",
  },
});
