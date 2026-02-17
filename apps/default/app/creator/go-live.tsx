import React, { useState } from "react";
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, Alert, Platform, Switch, ActivityIndicator } from "react-native";
import * as Clipboard from 'expo-clipboard';
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useRouter } from "expo-router";
import { Id } from "@/convex/_generated/dataModel";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors, Radius } from "@/lib/theme";
import { ScreenHeader } from "@/components/ScreenHeader";

const CATEGORIES = [
  { name: "Just Chatting", icon: "chatbubbles" as const },
  { name: "Gaming", icon: "game-controller" as const },
  { name: "Music", icon: "musical-notes" as const },
  { name: "Creative", icon: "color-palette" as const },
  { name: "Sports", icon: "football" as const },
  { name: "Travel", icon: "airplane" as const },
  { name: "Tech", icon: "laptop" as const },
  { name: "Others", icon: "ellipsis-horizontal" as const },
];

export default function GoLiveScreen() {
  const router = useRouter();
  const createStream = useMutation(api.streams.create);
  const updateStatus = useMutation(api.streams.updateStatus);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<string>("Just Chatting");
  const [isMembersOnly, setIsMembersOnly] = useState(false);
  const [chatMode, setChatMode] = useState<"public" | "followers" | "subscribers">("public");
  const [isCreating, setIsCreating] = useState(false);
  const [createdStreamId, setCreatedStreamId] = useState<Id<"streams"> | null>(null);

  const createdStream = useQuery(api.streams.get, createdStreamId ? { streamId: createdStreamId } : "skip");
  const streamingLimits = useQuery(api.creatorTiers.getCreatorTierInfo, {});

  const handleGoLive = async () => {
    if (!title.trim()) {
      if (Platform.OS !== "web") Alert.alert("Add a title", "Give your stream a title so viewers know what to expect.");
      return;
    }
    setIsCreating(true);
    try {
      const streamId = await createStream({
        title: title.trim(),
        category,
        isMembersOnly,
        chatMode,
      });
      setCreatedStreamId(streamId);
    } catch (error) {
      console.error(error);
      if (Platform.OS !== "web") Alert.alert("Error", "Failed to create stream");
      setIsCreating(false);
    }
  };

  const copyToClipboard = async (text: string, label: string) => {
    await Clipboard.setStringAsync(text);
    if (Platform.OS !== "web") Alert.alert("Copied", `${label} copied`);
  };

  // Stream created — show Stream Setup screen (RTMP + Stream Key)
  if (createdStreamId) {
    const isStarting = createdStream?.status === "starting";
    const isLive = createdStream?.status === "live";

    return (
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.setupHeader}>
            <View style={[styles.successIcon, isLive && { backgroundColor: Colors.success }]}>
              <Ionicons name={isLive ? "radio" : "checkmark"} size={28} color="#fff" />
            </View>
            <Text style={styles.setupTitle}>
              {isLive ? "You're LIVE!" : "Stream Created!"}
            </Text>
            <Text style={styles.setupSubtitle}>
              {isLive
                ? "Your stream is live and visible to viewers"
                : "Connect your streaming software to go live"}
            </Text>
          </View>

          {!isLive && (
            <>
              <View style={styles.keyCard}>
                <Text style={styles.keyLabel}>RTMP URL</Text>
                <TouchableOpacity
                  style={styles.keyRow}
                  onPress={() => createdStream?.rtmpUrl && copyToClipboard(createdStream.rtmpUrl, "RTMP URL")}
                >
                  <Text style={styles.keyValue} numberOfLines={1}>{createdStream?.rtmpUrl || "Loading..."}</Text>
                  <Ionicons name="copy-outline" size={16} color="#E10600" />
                </TouchableOpacity>
              </View>

              <View style={styles.keyCard}>
                <Text style={styles.keyLabel}>Stream Key</Text>
                <TouchableOpacity
                  style={styles.keyRow}
                  onPress={() => createdStream?.streamKey && copyToClipboard(createdStream.streamKey, "Stream Key")}
                >
                  <Text style={styles.keyValue} numberOfLines={1}>{createdStream?.streamKey || "Loading..."}</Text>
                  <Ionicons name="copy-outline" size={16} color="#E10600" />
                </TouchableOpacity>
              </View>

              <View style={styles.stepsCard}>
                <Text style={styles.stepsTitle}>Quick Setup</Text>
                <View style={styles.step}>
                  <View style={styles.stepNum}><Text style={styles.stepNumText}>1</Text></View>
                  <Text style={styles.stepText}>Open OBS → Settings → Stream</Text>
                </View>
                <View style={styles.step}>
                  <View style={styles.stepNum}><Text style={styles.stepNumText}>2</Text></View>
                  <Text style={styles.stepText}>Paste RTMP URL and Stream Key</Text>
                </View>
                <View style={styles.step}>
                  <View style={styles.stepNum}><Text style={styles.stepNumText}>3</Text></View>
                  <Text style={styles.stepText}>Click "Start Streaming" in OBS</Text>
                </View>
                <Text style={styles.autoNote}>
                  Stream will auto-switch to LIVE once video is detected
                </Text>
              </View>

              {/* Manual fallback: Set Live Now */}
              {isStarting && (
                <TouchableOpacity
                  style={styles.setLiveBtn}
                  onPress={async () => {
                    try {
                      await updateStatus({ streamId: createdStreamId, status: "live" });
                    } catch (err) {
                      console.error(err);
                    }
                  }}
                >
                  <Ionicons name="radio" size={16} color="#FFB703" />
                  <Text style={styles.setLiveBtnText}>Already streaming? Set Live Now</Text>
                </TouchableOpacity>
              )}
            </>
          )}

          <TouchableOpacity
            style={styles.goToStreamBtn}
            onPress={() => router.replace(`/stream/${createdStreamId}`)}
          >
            <Ionicons name="videocam" size={18} color="#fff" />
            <Text style={styles.goToStreamText}>
              {isLive ? "View Stream" : "Open Stream Page"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => router.back()} style={styles.backLink}>
            <Text style={styles.backLinkText}>Go back</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <ScreenHeader title="Go Live" />

        {/* Title */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Stream Title</Text>
          <TextInput
            style={styles.titleInput}
            value={title}
            onChangeText={setTitle}
            placeholder="What are you streaming?"
            placeholderTextColor="#4a4a5a"
            editable={!isCreating}
            maxLength={80}
          />
        </View>

        {/* Category */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Category</Text>
          <View style={styles.categoryGrid}>
            {CATEGORIES.map((cat) => (
              <TouchableOpacity
                key={cat.name}
                style={[styles.categoryChip, category === cat.name && styles.categoryChipActive]}
                onPress={() => setCategory(cat.name)}
                disabled={isCreating}
              >
                <Ionicons name={cat.icon} size={14} color={category === cat.name ? "#fff" : "#6b6b7b"} />
                <Text style={[styles.categoryChipText, category === cat.name && styles.categoryChipTextActive]}>
                  {cat.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Options */}
        <View style={styles.optionsCard}>
          <View style={styles.optionRow}>
            <View style={styles.optionLeft}>
              <Ionicons name="lock-closed-outline" size={16} color="#6b6b7b" />
              <Text style={styles.optionLabel}>Members only</Text>
            </View>
            <Switch
              value={isMembersOnly}
              onValueChange={setIsMembersOnly}
              trackColor={{ false: "#2f2f35", true: "#E10600" }}
              thumbColor="#fff"
              disabled={isCreating}
            />
          </View>

          <View style={styles.optionDivider} />

          <Text style={styles.optionSectionLabel}>Chat Mode</Text>
          <View style={styles.chatModeRow}>
            {(["public", "followers", "subscribers"] as const).map((mode) => (
              <TouchableOpacity
                key={mode}
                style={[styles.chatModeChip, chatMode === mode && styles.chatModeChipActive]}
                onPress={() => setChatMode(mode)}
                disabled={isCreating}
              >
                <Ionicons
                  name={mode === "public" ? "globe-outline" : mode === "followers" ? "people-outline" : "flash-outline"}
                  size={12}
                  color={chatMode === mode ? "#fff" : "#6b6b7b"}
                  style={{ marginRight: 4 }}
                />
                <Text style={[styles.chatModeText, chatMode === mode && styles.chatModeTextActive]}>
                  {mode.charAt(0).toUpperCase() + mode.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {chatMode === "subscribers" && (
            <Text style={styles.chatModeHint}>
              🔒 Only subscribers can chat. Non-subs will see "Subscribe to join this chat."
            </Text>
          )}
        </View>

        {/* Go Live Button */}
        <TouchableOpacity
          style={[styles.goLiveBtn, isCreating && styles.goLiveBtnDisabled]}
          onPress={handleGoLive}
          disabled={isCreating}
        >
          {isCreating ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Ionicons name="radio" size={20} color="#fff" />
              <Text style={styles.goLiveBtnText}>Go Live</Text>
            </>
          )}
        </TouchableOpacity>

        {/* Brand Deal Hint */}
        <View style={styles.brandHintRow}>
          <Ionicons name="flash-outline" size={14} color="#FFB703" />
          <Text style={styles.brandHintText}>
            Start streaming and become eligible for brand deals.
          </Text>
        </View>

        {/* Streaming Tier Limits */}
        {streamingLimits && (
          <View style={styles.limitsCard}>
            <View style={styles.limitsHeader}>
              <Ionicons name="speedometer-outline" size={16} color="#6b6b7b" />
              <Text style={styles.limitsTitle}>Your Stream Limits</Text>
              <View style={[
                styles.tierBadge,
                streamingLimits.qualifiesForUnlimited && styles.tierBadgeUnlimited,
              ]}>
                <Text style={[
                  styles.tierBadgeText,
                  streamingLimits.qualifiesForUnlimited && styles.tierBadgeTextUnlimited,
                ]}>
                  {streamingLimits.qualifiesForUnlimited ? "UNLIMITED" : streamingLimits.tier.toUpperCase()}
                </Text>
              </View>
            </View>
            <View style={styles.limitsGrid}>
              <View style={styles.limitItem}>
                <Text style={styles.limitValue}>
                  {streamingLimits.maxDailyMinutes >= 9999
                    ? "∞"
                    : `${Math.floor(streamingLimits.maxDailyMinutes / 60)}h`}
                </Text>
                <Text style={styles.limitLabel}>Daily</Text>
              </View>
              <View style={styles.limitDivider} />
              <View style={styles.limitItem}>
                <Text style={styles.limitValue}>
                  {streamingLimits.maxResolution}
                </Text>
                <Text style={styles.limitLabel}>Max Res</Text>
              </View>
              <View style={styles.limitDivider} />
              <View style={styles.limitItem}>
                <Text style={styles.limitValue}>
                  {streamingLimits.dailyMinutesUsed}m
                </Text>
                <Text style={styles.limitLabel}>Used Today</Text>
              </View>
            </View>
            {!streamingLimits.qualifiesForUnlimited && (
              <Text style={styles.unlockHint}>
                Get {streamingLimits.subsNeededForUnlimited} more sub{streamingLimits.subsNeededForUnlimited !== 1 ? "s" : ""} or Creator Pro to unlock unlimited streaming
              </Text>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  fieldGroup: {
    marginBottom: 20,
  },
  label: {
    color: Colors.textMuted,
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  titleInput: {
    backgroundColor: Colors.bgCard,
    color: Colors.text,
    padding: 14,
    borderRadius: Radius.md,
    fontSize: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  categoryChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: Colors.bgCard,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 6,
  },
  categoryChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  categoryChipText: {
    color: Colors.textMuted,
    fontSize: 13,
    fontWeight: "600",
  },
  categoryChipTextActive: {
    color: "#fff",
  },
  optionsCard: {
    backgroundColor: Colors.bgCard,
    borderRadius: Radius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 24,
  },
  optionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  optionLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  optionLabel: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: "600",
  },
  optionDivider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: 14,
  },
  optionSectionLabel: {
    color: Colors.textMuted,
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 10,
  },
  chatModeRow: {
    flexDirection: "row",
    gap: 8,
  },
  chatModeChip: {
    flex: 1,
    flexDirection: "row",
    paddingVertical: 10,
    backgroundColor: Colors.bg,
    borderRadius: Radius.sm,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chatModeChipActive: {
    backgroundColor: Colors.primarySoft,
    borderColor: Colors.primary,
  },
  chatModeText: {
    color: Colors.textMuted,
    fontSize: 13,
    fontWeight: "600",
  },
  chatModeTextActive: {
    color: Colors.primary,
  },
  chatModeHint: {
    color: Colors.accent,
    fontSize: 11,
    marginTop: 8,
    fontStyle: "italic",
  },
  goLiveBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
  },
  goLiveBtnDisabled: {
    opacity: 0.6,
  },
  goLiveBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 1,
  },
  brandHintRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 14,
    paddingHorizontal: 12,
  },
  brandHintText: {
    color: Colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },

  // Setup screen
  setupHeader: {
    alignItems: "center",
    marginBottom: 28,
    marginTop: 16,
  },
  successIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
  },
  setupTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: Colors.text,
    letterSpacing: 0.5,
  },
  setupSubtitle: {
    color: Colors.textMuted,
    fontSize: 14,
    marginTop: 4,
  },
  keyCard: {
    backgroundColor: Colors.bgCard,
    borderRadius: Radius.md,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  keyLabel: {
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  keyRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.bg,
    borderRadius: Radius.sm,
    padding: 12,
  },
  keyValue: {
    flex: 1,
    color: Colors.text,
    fontSize: 13,
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    marginRight: 8,
  },
  stepsCard: {
    backgroundColor: Colors.bgCard,
    borderRadius: Radius.md,
    padding: 16,
    marginTop: 8,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  stepsTitle: {
    color: Colors.text,
    fontWeight: "700",
    fontSize: 15,
    marginBottom: 14,
  },
  step: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.primarySoft,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  stepNumText: {
    color: Colors.primary,
    fontSize: 12,
    fontWeight: "700",
  },
  stepText: {
    color: Colors.textSecondary,
    fontSize: 14,
  },
  autoNote: {
    color: Colors.textMuted,
    fontSize: 12,
    fontStyle: "italic",
    marginTop: 4,
    paddingLeft: 36,
  },
  goToStreamBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
  },
  goToStreamText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  backLink: {
    alignItems: "center",
    paddingVertical: 16,
  },
  backLinkText: {
    color: Colors.textDim,
    fontSize: 14,
  },
  setLiveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    marginBottom: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: "rgba(245,180,0,0.3)",
    backgroundColor: "rgba(245,180,0,0.08)",
  },
  setLiveBtnText: {
    color: Colors.accent,
    fontSize: 14,
    fontWeight: "600",
  },

  // Streaming limits
  limitsCard: {
    backgroundColor: Colors.bgCard,
    borderRadius: Radius.md,
    padding: 14,
    marginTop: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  limitsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  limitsTitle: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: "700",
    flex: 1,
  },
  tierBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: "rgba(107,107,123,0.2)",
  },
  tierBadgeUnlimited: {
    backgroundColor: "rgba(34,197,94,0.15)",
  },
  tierBadgeText: {
    color: Colors.textMuted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  tierBadgeTextUnlimited: {
    color: Colors.success,
  },
  limitsGrid: {
    flexDirection: "row",
    alignItems: "center",
  },
  limitItem: {
    flex: 1,
    alignItems: "center",
  },
  limitValue: {
    color: Colors.text,
    fontSize: 18,
    fontWeight: "800",
  },
  limitLabel: {
    color: Colors.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  limitDivider: {
    width: 1,
    height: 28,
    backgroundColor: Colors.border,
  },
  unlockHint: {
    color: Colors.textDim,
    fontSize: 11,
    textAlign: "center",
    marginTop: 10,
  },
  warningBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
    padding: 8,
    borderRadius: Radius.sm,
    backgroundColor: "rgba(245,180,0,0.08)",
    borderWidth: 1,
    borderColor: "rgba(245,180,0,0.2)",
  },
  warningText: {
    color: Colors.accent,
    fontSize: 11,
    flex: 1,
  },
});
