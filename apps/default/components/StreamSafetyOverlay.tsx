import { View, Text, StyleSheet, TouchableOpacity, Platform } from "react-native";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Ionicons } from "@expo/vector-icons";
import { Colors } from "@/lib/theme";
import { Id } from "@/convex/_generated/dataModel";
import * as Haptics from "expo-haptics";

interface StreamSafetyOverlayProps {
  streamId: Id<"streams">;
  isCreator: boolean;
  onEndStream?: () => void;
}

export function StreamSafetyOverlay({ streamId, isCreator, onEndStream }: StreamSafetyOverlayProps) {
  const warnings = useQuery(api.streams.getInfraWarnings, { streamId });
  const acknowledge = useMutation(api.streams.acknowledgeWarning);

  const unacked = (warnings ?? []).filter((w: any) => !w.acknowledged);
  if (!isCreator || unacked.length === 0) return null;

  const haptic = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  const hasSuggestEnd = unacked.some((w: any) => w.type === "no_viewers");

  return (
    <View style={s.container}>
      {unacked.map((warning: any) => (
        <View
          key={warning._id}
          style={[
            s.warningCard,
            warning.type === "no_viewers" && s.warningCardUrgent,
          ]}
        >
          <Ionicons
            name={warning.type === "no_viewers" ? "warning" : "information-circle"}
            size={16}
            color={warning.type === "no_viewers" ? Colors.accent : Colors.cyan}
          />
          <Text style={s.warningText}>{warning.message}</Text>
          <TouchableOpacity
            onPress={() => { haptic(); acknowledge({ warningId: warning._id }); }}
            style={s.dismissBtn}
          >
            <Ionicons name="close" size={14} color="#888" />
          </TouchableOpacity>
        </View>
      ))}

      {hasSuggestEnd && onEndStream && (
        <TouchableOpacity
          style={s.endStreamBtn}
          onPress={() => {
            haptic();
            onEndStream();
          }}
          activeOpacity={0.85}
        >
          <Ionicons name="stop-circle" size={14} color="#fff" />
          <Text style={s.endStreamBtnText}>END STREAM</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6,
  },
  warningCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "rgba(0,240,255,0.08)",
    borderRadius: 10,
    padding: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: "rgba(0,240,255,0.12)",
  },
  warningCardUrgent: {
    backgroundColor: "rgba(255,183,3,0.1)",
    borderColor: "rgba(255,183,3,0.2)",
  },
  warningText: {
    flex: 1,
    fontSize: 11,
    color: Colors.textSecondary,
    lineHeight: 16,
    fontWeight: "600",
  },
  dismissBtn: {
    padding: 2,
  },
  endStreamBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary,
    borderRadius: 8,
    paddingVertical: 10,
    gap: 6,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
  },
  endStreamBtnText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1.5,
  },
});
