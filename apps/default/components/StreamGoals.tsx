import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Colors } from "@/lib/theme";

interface StreamGoalsProps {
  streamId: Id<"streams">;
  creatorId: Id<"users">;
}

export default function StreamGoals({ creatorId }: StreamGoalsProps) {
  const creator = useQuery(api.users.getPublic, { userId: creatorId });
  const subsTotal = useQuery(api.subscriptions.getCreatorTotal, { creatorId }) || 0;

  if (!creator) return null;

  const subGoal = creator.subscriberGoal;
  if (!subGoal) return null;

  return (
    <View style={styles.container}>
      {subGoal > 0 && (
        <View style={styles.goalBar}>
          <Text style={styles.goalLabel}>⭐ Subs: {subsTotal} / {subGoal}</Text>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.min((subsTotal / subGoal) * 100, 100)}%`, backgroundColor: Colors.primary }]} />
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  goalBar: {
    backgroundColor: "rgba(0,0,0,0.5)",
    borderRadius: 8,
    padding: 8,
  },
  goalLabel: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "600",
    marginBottom: 4,
  },
  track: {
    height: 3,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 2,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: 2,
  },
});
