import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  Modal,
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  Dimensions,
  KeyboardAvoidingView,
  Alert,
  useWindowDimensions,
} from "react-native";
import React, { useState, useEffect, useRef, useCallback } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery, useMutation, useConvexAuth } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors } from "@/lib/theme";
import { LinearGradient } from "expo-linear-gradient";
import VideoPlayer from "@/components/VideoPlayer";
import { ChatBubble } from "@/components/ChatBubble";
import { useIAP } from "@/hooks/useIAP";
import { StreamSupportOverlay } from "@/components/StreamSupportOverlay";
import { StreamSafetyOverlay } from "@/components/StreamSafetyOverlay";
import { StickerPickerModal } from "@/components/StickerPickerModal";

const isNativeMobile = Platform.OS === "ios" || Platform.OS === "android";
const DESKTOP_BREAKPOINT = 768;
const WEB_HEADER_HEIGHT = 56;
const CHAT_PANEL_WIDTH = 360;
const HEARTBEAT_INTERVAL = 20_000;

function useVisitorId(userId?: string) {
  const idRef = useRef<string | null>(null);
  if (!idRef.current) {
    idRef.current = userId || `anon_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
  }
  if (userId && idRef.current !== userId) {
    idRef.current = userId;
  }
  return idRef.current;
}

// ─── Main Screen ───
export default function StreamScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { isAuthenticated } = useConvexAuth();
  const streamId = id as Id<"streams">;
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const useDesktopLayout = !isNativeMobile && windowWidth >= DESKTOP_BREAKPOINT;

  const stream = useQuery(api.streams.get, { streamId });
  const currentUser = useQuery(api.users.getMe);
  const isCreator = currentUser && stream ? currentUser._id === stream.creatorId : false;
  const viewerCount = useQuery(api.streams.getViewerCount, { streamId });
  const activePromotions = useQuery(api.promotions.getActivePromotions, { streamId }) ?? [];
  const followStatus = useQuery(api.follows.isFollowing, stream?.creatorId ? { creatorId: stream.creatorId } : "skip");
  const subStatus = useQuery(api.subscriptions.checkSubscription, stream?.creatorId ? { creatorId: stream.creatorId } : "skip");
  const messages = useQuery(api.chat.listMessages, { streamId });
  const supportGoal = useQuery(api.subscriptions.getSupportGoalProgress, stream?.creatorId ? { creatorId: stream.creatorId } : "skip");

  const endStreamMut = useMutation(api.streams.end);

  const sendMessage = useMutation(api.chat.sendMessage);
  const follow = useMutation(api.follows.follow);
  const unfollow = useMutation(api.follows.unfollow);
  const joinStream = useMutation(api.streams.joinStream);
  const leaveStream = useMutation(api.streams.leaveStream);
  const sendMeme = useMutation(api.chat.sendMeme);
  const sendSticker = useMutation(api.stickers.sendSticker);

  const visitorId = useVisitorId(currentUser?._id);
  const [messageText, setMessageText] = useState("");
  const [showTipModal, setShowTipModal] = useState(false);
  const [showPulsePackModal, setShowPulsePackModal] = useState(false);
  const [showSubPaywall, setShowSubPaywall] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showQualityModal, setShowQualityModal] = useState(false);
  const [selectedQuality, setSelectedQuality] = useState("auto");
  const [isAutoScrollPaused, setIsAutoScrollPaused] = useState(false);
  const chatListRef = useRef<FlatList>(null);
  const prevMsgCountRef = useRef(0);

  const isSubscribed = subStatus?.isSubscribed ?? false;
  const isFollowing = followStatus?.following ?? false;

  useEffect(() => {
    if (!streamId) return;
    joinStream({ streamId, visitorId }).catch(() => {});
    return () => { leaveStream({ streamId, visitorId }).catch(() => {}); };
  }, [streamId, visitorId]);

  useEffect(() => {
    if (!streamId) return;
    const interval = setInterval(() => { joinStream({ streamId, visitorId }).catch(() => {}); }, HEARTBEAT_INTERVAL);
    return () => clearInterval(interval);
  }, [streamId, visitorId]);

  useEffect(() => {
    const currentCount = messages?.length ?? 0;
    if (currentCount > prevMsgCountRef.current && !isAutoScrollPaused) {
      chatListRef.current?.scrollToOffset({ offset: 0, animated: true });
    }
    prevMsgCountRef.current = currentCount;
  }, [messages?.length, isAutoScrollPaused]);

  const handleSendMessage = useCallback(async () => {
    if (!messageText.trim()) return;
    if (!isAuthenticated) { router.push("/(auth)/sign-in"); return; }
    try {
      await sendMessage({ streamId, content: messageText.trim() });
      setMessageText("");
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "";
      if (errorMessage.includes("Must follow") && Platform.OS !== "web") {
        Alert.alert("Follow Required", "You need to follow this creator to chat.");
      }
    }
  }, [messageText, isAuthenticated, streamId]);

  const handleFollow = useCallback(async () => {
    if (!isAuthenticated) { router.push("/(auth)/sign-in"); return; }
    if (!stream?.creatorId) return;
    try {
      if (isFollowing) await unfollow({ creatorId: stream.creatorId });
      else await follow({ creatorId: stream.creatorId });
    } catch {}
  }, [isAuthenticated, isFollowing, stream?.creatorId]);

  const handleSendMeme = useCallback(async (meme: string) => {
    try {
      await sendMeme({ streamId, meme });
      setShowPulsePackModal(false);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "";
      if (errorMessage.includes("Subscribe")) setShowSubPaywall(true);
    }
  }, [streamId]);

  const handleSendSticker = useCallback(async (
    sticker: { label: string; code: string },
    packType: string,
    tierRequired: string,
  ) => {
    try {
      await sendSticker({
        streamId,
        stickerCode: sticker.code,
        stickerLabel: sticker.label,
        packType,
        tierRequired,
      });
      setShowPulsePackModal(false);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "";
      if (errorMessage.includes("Subscribe")) {
        setShowSubPaywall(true);
      }
    }
  }, [streamId]);

  const getChatPlaceholder = () => {
    if (!isAuthenticated) return "Sign in to chat";
    if (!isFollowing && !isCreator) return "Follow to chat";
    if (stream?.chatMode === "subscribers" && !isSubscribed && !isCreator) return "Subscribe to join this chat";
    return "Send a message...";
  };

  const canChat = isAuthenticated && (isFollowing || isCreator) && (stream?.chatMode !== "subscribers" || isSubscribed || isCreator);

  if (!stream) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </SafeAreaView>
    );
  }

  const playbackUrl = stream.playbackId ? `https://stream.mux.com/${stream.playbackId}.m3u8` : null;
  const creatorId = stream.creatorId;
  const creatorName = stream.creatorName || "Creator";

  const renderModals = () => (
    <>
      <StickerPickerModal
        visible={showPulsePackModal}
        onClose={() => setShowPulsePackModal(false)}
        onSendSticker={handleSendSticker}
        onSubscribe={() => { setShowPulsePackModal(false); setShowSubPaywall(true); }}
        creatorId={creatorId}
        streamId={streamId}
      />
      <SubscribePaywall visible={showSubPaywall} onClose={() => setShowSubPaywall(false)} creatorId={creatorId} creatorName={creatorName} />
      <QualityModal visible={showQualityModal} onClose={() => setShowQualityModal(false)} selected={selectedQuality} onSelect={setSelectedQuality} isSubscribed={isSubscribed || isCreator} hdSubsOnly={stream.hdSubsOnly ?? false} onPaywall={() => { setShowQualityModal(false); setShowSubPaywall(true); }} />
      <ReportModal visible={showReportModal} onClose={() => setShowReportModal(false)} />
    </>
  );

  const isSubOnlyLocked = stream.chatMode === "subscribers" && !isSubscribed && !isCreator && isAuthenticated && isFollowing;

  const renderChatInput = (webMode = false) => (
    <>
      {isSubOnlyLocked && (
        <TouchableOpacity style={[styles.subOnlyChatBar, webMode && styles.subOnlyChatBarWeb]} onPress={() => setShowSubPaywall(true)} activeOpacity={0.8}>
          <Ionicons name="lock-closed" size={14} color={Colors.accent} />
          <Text style={styles.subOnlyChatBarText}>Subscribe to join this chat</Text>
          <Ionicons name="flash" size={14} color={Colors.accent} />
        </TouchableOpacity>
      )}
      {!isSubOnlyLocked && (
        <View style={[styles.chatInputRow, webMode && styles.webChatInputRow]}>
          <TextInput style={[styles.chatInput, webMode && styles.webChatInput]} value={messageText} onChangeText={setMessageText} placeholder={getChatPlaceholder()} placeholderTextColor="#666" editable={canChat} onFocus={() => { if (!isAuthenticated) router.push("/(auth)/sign-in"); }} onSubmitEditing={handleSendMessage} returnKeyType="send" />
          <TouchableOpacity
            style={styles.pulsePackBtn}
            onPress={() => {
              if (!isAuthenticated) { router.push("/(auth)/sign-in"); return; }
              setShowPulsePackModal(true);
            }}
          >
            <Ionicons name="flash" size={16} color={isSubscribed || isCreator ? Colors.accent : "#666"} />
          </TouchableOpacity>
          {messageText.trim() ? <TouchableOpacity style={styles.sendBtn} onPress={handleSendMessage}><Ionicons name="send" size={18} color="#fff" /></TouchableOpacity> : null}
        </View>
      )}
    </>
  );

  const renderChatList = (webMode = false) => (
    <FlatList ref={chatListRef} data={messages ?? []} inverted keyExtractor={(item: any) => item._id} renderItem={({ item }: { item: any }) => <ChatBubble msg={item} />} style={webMode ? styles.webChatList : styles.chatList} contentContainerStyle={{ paddingBottom: 8 }} showsVerticalScrollIndicator={false} onScroll={(e) => { const y = e.nativeEvent.contentOffset.y; if (y > 80 && !isAutoScrollPaused) setIsAutoScrollPaused(true); else if (y <= 20 && isAutoScrollPaused) setIsAutoScrollPaused(false); }} scrollEventThrottle={100} />
  );

  const renderNewMsgPill = () => isAutoScrollPaused ? (
    <TouchableOpacity style={styles.newMsgPill} onPress={() => { chatListRef.current?.scrollToOffset({ offset: 0, animated: true }); setIsAutoScrollPaused(false); }}>
      <Text style={styles.newMsgPillText}>↓ New messages</Text>
    </TouchableOpacity>
  ) : null;

  const renderSupportGoal = () => supportGoal ? (
    <View style={styles.supportGoalBar}>
      <View style={styles.supportGoalHeader}>
        <Text style={styles.supportGoalLabel}>🔥 Support Goal</Text>
        <Text style={styles.supportGoalCount}>{supportGoal.current}/{supportGoal.goal}</Text>
      </View>
      <View style={styles.supportGoalTrack}>
        <View style={[styles.supportGoalFill, { width: `${Math.min(100, (supportGoal.current / supportGoal.goal) * 100)}%` as any }]} />
      </View>
      {supportGoal.current >= supportGoal.goal && <Text style={styles.supportGoalReached}>🎉 Goal reached!</Text>}
    </View>
  ) : null;

  const renderTopSupporters = () => (
    stream?.creatorId ? (
      <StreamSupportOverlay creatorId={stream.creatorId} streamId={streamId} isCompact />
    ) : null
  );

  // ═══ DESKTOP LAYOUT ═══
  if (useDesktopLayout) {
    return (
      <View style={styles.desktopRoot}>
        <View style={styles.desktopHeader}>
          <TouchableOpacity onPress={() => router.back()} style={styles.desktopBackBtn}>
            <Ionicons name="chevron-back" size={22} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.desktopCreatorInfo} onPress={() => creatorId && router.push(`/user/${creatorId}`)}>
            <Image source={{ uri: stream.creatorImage || "https://via.placeholder.com/32" }} style={styles.desktopCreatorAvatar} />
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <Text style={styles.desktopCreatorName} numberOfLines={1}>{creatorName}</Text>
                {stream.creatorVerified && <Ionicons name="checkmark-circle" size={14} color={Colors.accent} />}
              </View>
              <Text style={styles.desktopStreamTitle} numberOfLines={1}>{stream.title || "Live Stream"}</Text>
            </View>
          </TouchableOpacity>
          <View style={styles.desktopHeaderRight}>
            {stream.status === "live" && <View style={styles.liveBadge}><Text style={styles.liveBadgeText}>LIVE</Text></View>}
            <View style={styles.viewerBadge}><Ionicons name="eye" size={13} color="#ccc" /><Text style={styles.viewerCountText}>{viewerCount ?? stream.viewerCount ?? 0}</Text></View>
            {!isCreator && <TouchableOpacity style={[styles.desktopFollowBtn, isFollowing && styles.desktopFollowBtnActive]} onPress={handleFollow}><Text style={styles.desktopFollowBtnText}>{isFollowing ? "Following" : "Follow"}</Text></TouchableOpacity>}
            {!isCreator && isAuthenticated && isFollowing && (
              <>
                <TouchableOpacity style={styles.desktopActionBtn} onPress={() => setShowTipModal(true)}><Ionicons name="gift-outline" size={18} color={Colors.accent} /><Text style={styles.desktopActionBtnText}>Tip</Text></TouchableOpacity>
                <TouchableOpacity style={styles.desktopActionBtn} onPress={() => isSubscribed ? null : setShowSubPaywall(true)}><Ionicons name={isSubscribed ? "flash" : "flash-outline"} size={18} color={isSubscribed ? Colors.accent : "#aaa"} /><Text style={styles.desktopActionBtnText}>{isSubscribed ? "Supporter ✓" : "Subscribe"}</Text></TouchableOpacity>
              </>
            )}
            {!isCreator && isAuthenticated && <TouchableOpacity style={[styles.desktopActionBtn, { borderColor: "rgba(255,183,3,0.3)" }]} onPress={() => creatorId && router.push(`/brand/promote/${creatorId}`)}><Ionicons name="megaphone-outline" size={18} color="#FFB703" /><Text style={[styles.desktopActionBtnText, { color: "#FFB703" }]}>Promote</Text></TouchableOpacity>}
            <TouchableOpacity style={styles.desktopActionBtn} onPress={() => setShowQualityModal(true)}><Ionicons name="settings-outline" size={18} color="#aaa" /></TouchableOpacity>
            <TouchableOpacity style={styles.desktopActionBtn} onPress={() => setShowReportModal(true)}><Ionicons name="ellipsis-horizontal" size={18} color="#aaa" /></TouchableOpacity>
          </View>
        </View>
        <View style={styles.desktopContent}>
          <View style={styles.desktopStage}>
            <View style={styles.desktopStageInner}>
              {playbackUrl && (stream.status === "live" || stream.status === "starting") ? (
                <View style={styles.desktopVideoWrapper}>
                  <VideoPlayer playbackId={stream.playbackId ?? ""} style={styles.desktopVideo} streamStatus={stream.status} />
                  {stream.status === "starting" && <View style={styles.startingOverlay}><View style={styles.startingPulse}><Ionicons name="radio" size={32} color="#FFB703" /></View><Text style={styles.startingText}>Starting Soon</Text></View>}
                </View>
              ) : (
                <View style={styles.desktopVideoWrapper}><LinearGradient colors={["#1a1a2e", "#16213e", "#0f3460"]} style={styles.desktopOfflineGradient}><View style={styles.offlineCenter}><Ionicons name="videocam-off" size={48} color="#555" /><Text style={styles.offlineText}>{stream.status === "ended" ? "Stream Ended" : "Stream Offline"}</Text></View></LinearGradient></View>
              )}
            </View>
          </View>
          <View style={styles.desktopChatPanel}>
            <View style={styles.desktopChatHeader}><Ionicons name="chatbubbles" size={16} color="#aaa" /><Text style={styles.desktopChatTitle}>Stream Chat</Text></View>
            <View style={styles.desktopChatMessages}>{renderChatList(true)}{renderNewMsgPill()}</View>
            {renderChatInput(true)}
          </View>
        </View>
        {renderModals()}
      </View>
    );
  }

  // ═══ MOBILE LAYOUT ═══
  return (
    <View style={styles.mobileRoot}>
      <View style={styles.mobileVideoContainer}>
        {playbackUrl && (stream.status === "live" || stream.status === "starting") ? (
          <VideoPlayer playbackId={stream.playbackId ?? ""} style={{ width: windowWidth, height: windowHeight }} streamStatus={stream.status} />
        ) : (
          <LinearGradient colors={["#1a1a2e", "#16213e", "#0f3460"]} style={{ width: windowWidth, height: windowHeight }}>
            <View style={styles.offlineCenter}><Ionicons name="videocam-off" size={48} color="#666" /><Text style={styles.offlineText}>{stream.status === "ended" ? "Stream Ended" : "Stream Offline"}</Text></View>
          </LinearGradient>
        )}
      </View>

      <SafeAreaView style={styles.mobileTopOverlay} edges={["top"]}>
        <View style={styles.mobileTopRow}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}><Ionicons name="chevron-back" size={24} color="#fff" /></TouchableOpacity>
          <View style={styles.mobileTopCenter}>
            {stream.status === "live" && <View style={styles.liveBadge}><Text style={styles.liveBadgeText}>LIVE</Text></View>}
            {stream.status === "starting" && <View style={styles.startingBadge}><Text style={styles.liveBadgeText}>STARTING</Text></View>}
            <View style={styles.viewerBadge}><Ionicons name="eye" size={12} color="#fff" /><Text style={styles.viewerCountText}>{viewerCount ?? stream.viewerCount ?? 0}</Text></View>
          </View>
          <TouchableOpacity style={styles.backBtn} onPress={() => setShowReportModal(true)}><Ionicons name="ellipsis-horizontal" size={20} color="#fff" /></TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.creatorInfoRow} onPress={() => creatorId && router.push(`/user/${creatorId}`)}>
          <Image source={{ uri: stream.creatorImage || "https://via.placeholder.com/40" }} style={styles.creatorAvatar} />
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Text style={styles.creatorName} numberOfLines={1}>{creatorName}</Text>
              {stream.creatorVerified && <Ionicons name="checkmark-circle" size={14} color={Colors.accent} />}
            </View>
            <Text style={styles.streamTitle} numberOfLines={1}>{stream.title || "Untitled Stream"}</Text>
          </View>
          {!isCreator && (
            <TouchableOpacity style={[styles.followBtn, isFollowing && styles.followBtnActive]} onPress={handleFollow}>
              <Text style={styles.followBtnText}>{isFollowing ? "Following" : "Follow"}</Text>
            </TouchableOpacity>
          )}
        </TouchableOpacity>

        {renderSupportGoal()}
      </SafeAreaView>

      {/* Top Supporters floating */}
      {renderTopSupporters()}

      {/* Creator safety overlay */}
      {isCreator && (
        <StreamSafetyOverlay
          streamId={streamId}
          isCreator={true}
          onEndStream={() => endStreamMut({ streamId }).then(() => router.back()).catch(() => {})}
        />
      )}

      {!isCreator && (
        <View style={styles.mobileRightActions}>
          {isAuthenticated && isFollowing && (
            <TouchableOpacity style={styles.rightActionBtn} onPress={() => isSubscribed ? null : setShowSubPaywall(true)}>
              <Ionicons name={isSubscribed ? "flash" : "flash-outline"} size={26} color={isSubscribed ? Colors.accent : "#fff"} />
              <Text style={styles.rightActionLabel}>{isSubscribed ? "Supporter" : "Subscribe"}</Text>
            </TouchableOpacity>
          )}
          {isAuthenticated && isFollowing && (
            <TouchableOpacity style={styles.rightActionBtn} onPress={() => setShowTipModal(true)}>
              <Ionicons name="gift-outline" size={26} color="#fff" /><Text style={styles.rightActionLabel}>Tip</Text>
            </TouchableOpacity>
          )}
          {isAuthenticated && (
            <TouchableOpacity style={styles.rightActionBtn} onPress={() => creatorId && router.push(`/brand/promote/${creatorId}`)}>
              <Ionicons name="megaphone-outline" size={24} color="#FFB703" /><Text style={[styles.rightActionLabel, { color: "#FFB703" }]}>Promote</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.rightActionBtn} onPress={() => setShowQualityModal(true)}>
            <Ionicons name="settings-outline" size={24} color="#fff" /><Text style={styles.rightActionLabel}>Quality</Text>
          </TouchableOpacity>
        </View>
      )}

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.mobileChatOverlay} keyboardVerticalOffset={0}>
        {renderChatList(false)}
        {renderNewMsgPill()}
        {renderChatInput(false)}
      </KeyboardAvoidingView>

      {renderModals()}
    </View>
  );
}

// ─── Tip Modal ───
function TipModal({ visible, onClose, streamId, creatorName }: { visible: boolean; onClose: () => void; streamId: Id<"streams">; creatorName: string; }) {
  const [customAmount, setCustomAmount] = useState("");
  const sendTip = useMutation(api.streams.recordTip);
  const handleTip = async (amount: number) => { if (amount < 10) return; try { await sendTip({ streamId, amount }); onClose(); } catch {} };
  return (
    <Modal visible={visible} transparent animationType="slide">
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.modalTitle}>Tip {creatorName}</Text>
          <Text style={styles.modalSubtitle}>Min $10 · Paid via Apple/Google IAP</Text>
          <View style={styles.tipRow}>
            {[10, 25, 50].map((amount) => (<TouchableOpacity key={amount} style={styles.tipPreset} onPress={() => handleTip(amount)}><Text style={styles.tipPresetText}>${amount}</Text></TouchableOpacity>))}
          </View>
          <View style={styles.customTipRow}>
            <Text style={styles.customTipLabel}>$</Text>
            <TextInput style={styles.customTipInput} value={customAmount} onChangeText={setCustomAmount} keyboardType="numeric" placeholder="Custom" placeholderTextColor="#666" />
            <TouchableOpacity style={[styles.customTipSend, (!customAmount || Number(customAmount) < 10) && { opacity: 0.4 }]} onPress={() => handleTip(Number(customAmount))} disabled={!customAmount || Number(customAmount) < 10}>
              <Text style={styles.customTipSendText}>Send</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.modalCloseBtn}><Text style={styles.modalCloseBtnText}>Cancel</Text></TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ─── Pulse Pack Modal (Tabbed: Reactions / Pulse Pack / Creator Pack) ───
const PULSE_PACKS = ["PULSE🔥", "LETSGOOOO", "W STREAM", "NAHHH💀", "GOAT🐐", "EZ CLAP", "SHEESH", "NO CAP", "FIRE🔥", "BASED", "MASSIVE W", "DOWN BAD", "VIBES✨", "LFGGG", "HYPE🎯"];
const REACTIONS = ["❤️", "🔥", "😂", "😱", "👏", "🎉", "💯", "🙌", "⚡", "🤩", "😍", "💀"];

function PulsePackModal({ visible, onClose, onSend, creatorId, streamId, isSubscriber }: { visible: boolean; onClose: () => void; onSend: (meme: string) => void; creatorId: Id<"users"> | undefined; streamId: Id<"streams">; isSubscriber: boolean; }) {
  const [activeTab, setActiveTab] = useState<"reactions" | "pulse" | "creator">("reactions");
  const customMemes = useQuery(api.memes.getCreatorMemes, creatorId ? { creatorId } : "skip");

  const tabs = [
    { key: "reactions" as const, label: "Reactions", icon: "happy" },
    { key: "pulse" as const, label: "Pulse Pack", icon: "flash", locked: !isSubscriber },
    { key: "creator" as const, label: "Creator Pack", icon: "star", locked: !isSubscriber },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide">
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
          <View style={styles.memeTabBar}>
            {tabs.map((tab) => (
              <TouchableOpacity key={tab.key} style={[styles.memeTab, activeTab === tab.key && styles.memeTabActive]} onPress={() => setActiveTab(tab.key)}>
                <Ionicons name={tab.icon as any} size={14} color={activeTab === tab.key ? Colors.accent : "#666"} />
                <Text style={[styles.memeTabText, activeTab === tab.key && styles.memeTabTextActive]}>{tab.label}</Text>
                {tab.locked && <Ionicons name="lock-closed" size={10} color="#555" style={{ marginLeft: 2 }} />}
              </TouchableOpacity>
            ))}
          </View>
          {activeTab === "reactions" && (
            <View style={styles.pulsePackGrid}>{REACTIONS.map((emoji) => (<TouchableOpacity key={emoji} style={[styles.pulsePackChip, { backgroundColor: "#1f1f23" }]} onPress={() => onSend(emoji)}><Text style={{ fontSize: 22 }}>{emoji}</Text></TouchableOpacity>))}</View>
          )}
          {activeTab === "pulse" && (!isSubscriber ? (
            <View style={styles.memeLockedOverlay}><Ionicons name="lock-closed" size={28} color={Colors.accent} /><Text style={styles.memeLockedText}>Become a Supporter to unlock Pulse Pack</Text></View>
          ) : (
            <View style={styles.pulsePackGrid}>{PULSE_PACKS.map((p) => (<TouchableOpacity key={p} style={styles.pulsePackChip} onPress={() => onSend(p)}><Text style={styles.pulsePackChipText}>{p}</Text></TouchableOpacity>))}</View>
          ))}
          {activeTab === "creator" && (!isSubscriber ? (
            <View style={styles.memeLockedOverlay}><Ionicons name="lock-closed" size={28} color={Colors.accent} /><Text style={styles.memeLockedText}>Supporters Only — Subscribe to unlock</Text></View>
          ) : (
            <View style={styles.pulsePackGrid}>
              {(customMemes ?? []).length === 0 ? <Text style={{ color: "#666", textAlign: "center", padding: 20, fontSize: 13 }}>No custom memes yet</Text> : (customMemes ?? []).map((m: any) => (
                <TouchableOpacity key={m._id} style={[styles.pulsePackChip, { borderColor: "rgba(255,183,3,0.3)", borderWidth: 1 }]} onPress={() => onSend(m.text)}><Text style={styles.pulsePackChipText}>{m.text}</Text></TouchableOpacity>
              ))}
            </View>
          ))}
          <TouchableOpacity onPress={onClose} style={styles.modalCloseBtn}><Text style={styles.modalCloseBtnText}>Close</Text></TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ─── Subscribe Paywall (Two Tiers + Emotional Copy) ───
function SubscribePaywall({ visible, onClose, creatorId, creatorName }: { visible: boolean; onClose: () => void; creatorId: Id<"users"> | undefined; creatorName: string; }) {
  const subscribe = useMutation(api.subscriptions.subscribe);
  const { purchasePackage, currentOffering } = useIAP();
  const [selectedTier, setSelectedTier] = useState<"core_monthly" | "pro_monthly">("core_monthly");

  const handleSubscribe = async (tier: "core_monthly" | "pro_monthly") => {
    if (!creatorId) return;
    try {
      const pkg = currentOffering.find((p) => p.identifier === tier);
      if (pkg) await purchasePackage(pkg);
      await subscribe({ creatorId, tier });
      onClose();
    } catch {}
  };

  const supporterPerks = ["Subscriber badge in chat", "Pulse Pack emotes & memes", "🔒 Private Community access", "Subscriber-only clips", "HD streaming (if enabled)", "Priority chat highlight"];
  const proPerks = ["Everything in Supporter", "✨ Animated Pro badge", "🌟 Name glow in chat", "⚡ Early stream access", "💎 Exclusive Pro emotes", "🎨 Creator custom meme pack"];

  return (
    <Modal visible={visible} transparent animationType="slide">
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
          <View style={styles.subModalHeader}>
            <View style={styles.subModalIcon}><Ionicons name="heart" size={24} color={Colors.primary} /></View>
            <Text style={styles.subModalTitle}>Join {creatorName}'s Community</Text>
            <Text style={styles.subModalSubtitle}>Power this stream and unlock the private lounge.</Text>
          </View>
          <View style={{ gap: 10, marginBottom: 16 }}>
            <TouchableOpacity style={[styles.tierCard, selectedTier === "core_monthly" && styles.tierCardActive]} onPress={() => setSelectedTier("core_monthly")}>
              <View style={styles.tierHeader}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Ionicons name="flash" size={16} color={Colors.accent} /><Text style={styles.tierName}>Pulse Supporter</Text></View>
                <Text style={styles.tierPrice}>$4.99/mo</Text>
              </View>
              <View style={styles.tierPerks}>{supporterPerks.map((perk, i) => (<View key={i} style={styles.tierPerkRow}><Ionicons name="checkmark-circle" size={13} color="#4CAF50" /><Text style={styles.tierPerkText}>{perk}</Text></View>))}</View>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.tierCard, styles.tierCardPro, selectedTier === "pro_monthly" && styles.tierCardActive]} onPress={() => setSelectedTier("pro_monthly")}>
              <View style={styles.proLabel}><Text style={styles.proLabelText}>⚡ MOST VALUE</Text></View>
              <View style={styles.tierHeader}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Ionicons name="diamond" size={16} color="#B388FF" /><Text style={[styles.tierName, { color: "#B388FF" }]}>Pulse Pro</Text></View>
                <Text style={[styles.tierPrice, { color: "#B388FF" }]}>$9.99/mo</Text>
              </View>
              <View style={styles.tierPerks}>{proPerks.map((perk, i) => (<View key={i} style={styles.tierPerkRow}><Ionicons name="checkmark-circle" size={13} color="#B388FF" /><Text style={styles.tierPerkText}>{perk}</Text></View>))}</View>
            </TouchableOpacity>
          </View>
          <Text style={styles.subSupportNote}>Become a Pulse Supporter and power this stream. Your support means everything. 💜</Text>
          <TouchableOpacity style={[styles.subCTABtn, selectedTier === "pro_monthly" && { backgroundColor: "#7C4DFF" }]} onPress={() => handleSubscribe(selectedTier)}>
            <Ionicons name={selectedTier === "pro_monthly" ? "diamond" : "flash"} size={18} color="#fff" />
            <Text style={styles.subCTABtnText}>{selectedTier === "pro_monthly" ? "Go Pro — $9.99/mo" : "Become a Supporter — $4.99/mo"}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onClose} style={styles.modalCloseBtn}><Text style={styles.modalCloseBtnText}>Maybe Later</Text></TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ─── Quality Modal ───
function QualityModal({ visible, onClose, selected, onSelect, isSubscribed, hdSubsOnly, onPaywall }: { visible: boolean; onClose: () => void; selected: string; onSelect: (q: string) => void; isSubscribed: boolean; hdSubsOnly: boolean; onPaywall: () => void; }) {
  const opts = [{ key: "auto", label: "Auto" }, { key: "480p", label: "480p" }, { key: "720p", label: "720p (HD)" }];
  return (
    <Modal visible={visible} transparent animationType="fade">
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.modalTitle}>Stream Quality</Text>
          {opts.map((opt) => {
            const locked = opt.key === "720p" && hdSubsOnly && !isSubscribed;
            return (
              <TouchableOpacity key={opt.key} style={[styles.qualityOption, selected === opt.key && styles.qualityOptionActive, locked && { opacity: 0.5 }]} onPress={() => { if (locked) { onPaywall(); return; } onSelect(opt.key); onClose(); }}>
                <Text style={[styles.qualityOptionText, selected === opt.key && { color: Colors.primary }]}>{opt.label}</Text>
                {locked && <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}><Ionicons name="lock-closed" size={12} color="#888" /><Text style={{ color: "#888", fontSize: 11 }}>Subscribe to unlock HD</Text></View>}
                {selected === opt.key && !locked && <Ionicons name="checkmark" size={18} color={Colors.primary} />}
              </TouchableOpacity>
            );
          })}
          <TouchableOpacity onPress={onClose} style={styles.modalCloseBtn}><Text style={styles.modalCloseBtnText}>Close</Text></TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ─── Report Modal ───
function ReportModal({ visible, onClose }: { visible: boolean; onClose: () => void; }) {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.modalTitle}>Report Stream</Text>
          {["Inappropriate Content", "Harassment", "Spam", "Other"].map((r) => (
            <TouchableOpacity key={r} style={styles.reportOption} onPress={() => { onClose(); if (Platform.OS !== "web") Alert.alert("Reported", "Thank you for your report."); }}>
              <Text style={styles.reportOptionText}>{r}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity onPress={onClose} style={styles.modalCloseBtn}><Text style={styles.modalCloseBtnText}>Cancel</Text></TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ─── Styles ───
const styles = StyleSheet.create({
  loadingContainer: { flex: 1, backgroundColor: "#0a0a0a", justifyContent: "center", alignItems: "center" },
  mobileRoot: { flex: 1, backgroundColor: "#000" },
  mobileVideoContainer: { ...StyleSheet.absoluteFillObject },
  mobileTopOverlay: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 10, paddingHorizontal: 12 },
  mobileTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 4 },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(0,0,0,0.4)", alignItems: "center", justifyContent: "center" },
  mobileTopCenter: { flexDirection: "row", alignItems: "center", gap: 8 },
  liveBadge: { backgroundColor: Colors.primary, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  startingBadge: { backgroundColor: "#FFB703", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  liveBadgeText: { color: "#fff", fontSize: 11, fontWeight: "800", letterSpacing: 0.5 },
  viewerBadge: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(0,0,0,0.5)", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, gap: 4 },
  viewerCountText: { color: "#fff", fontSize: 12, fontWeight: "600" },
  creatorInfoRow: { flexDirection: "row", alignItems: "center", marginTop: 10, gap: 10, backgroundColor: "rgba(0,0,0,0.35)", borderRadius: 12, padding: 8 },
  creatorAvatar: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: Colors.primary },
  creatorName: { color: "#fff", fontSize: 14, fontWeight: "700" },
  streamTitle: { color: "#888", fontSize: 12 },
  followBtn: { backgroundColor: Colors.primary, paddingHorizontal: 16, paddingVertical: 7, borderRadius: 18 },
  followBtnActive: { backgroundColor: "rgba(255,255,255,0.1)" },
  followBtnText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  mobileRightActions: { position: "absolute", right: 10, bottom: 200, alignItems: "center", gap: 14 },
  rightActionBtn: { alignItems: "center", gap: 2 },
  rightActionLabel: { color: "#fff", fontSize: 10, fontWeight: "600", textAlign: "center" },
  mobileChatOverlay: { position: "absolute", bottom: 0, left: 0, right: 0, maxHeight: Dimensions.get("window").height * 0.45, zIndex: 10 },
  // Support Goal
  supportGoalBar: { marginHorizontal: 16, marginTop: 8, backgroundColor: "rgba(255,255,255,0.08)", borderRadius: 10, padding: 10 },
  supportGoalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  supportGoalLabel: { color: "#FFB703", fontSize: 12, fontWeight: "700" },
  supportGoalCount: { color: "#aaa", fontSize: 11, fontWeight: "600" },
  supportGoalTrack: { height: 6, backgroundColor: "rgba(255,255,255,0.1)", borderRadius: 3, overflow: "hidden" },
  supportGoalFill: { height: "100%", backgroundColor: "#E10600", borderRadius: 3 },
  supportGoalReached: { color: "#FFB703", fontSize: 11, fontWeight: "600", marginTop: 4, textAlign: "center" },
  // Desktop
  desktopRoot: { flex: 1, backgroundColor: "#0f0f0f" },
  desktopHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 10, backgroundColor: "#111", borderBottomWidth: 1, borderBottomColor: "#222" },
  desktopBackBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.08)", alignItems: "center", justifyContent: "center" },
  desktopCreatorInfo: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, marginLeft: 10 },
  desktopCreatorAvatar: { width: 36, height: 36, borderRadius: 18 },
  desktopCreatorName: { color: "#fff", fontSize: 15, fontWeight: "700" },
  desktopStreamTitle: { color: "#aaa", fontSize: 12 },
  desktopHeaderRight: { flexDirection: "row", alignItems: "center", gap: 10 },
  desktopFollowBtn: { backgroundColor: "#E10600", paddingHorizontal: 16, paddingVertical: 7, borderRadius: 18 },
  desktopFollowBtnActive: { backgroundColor: "rgba(255,255,255,0.1)" },
  desktopFollowBtnText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  desktopActionBtn: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "rgba(255,255,255,0.06)", padding: 16, borderRadius: 14, marginBottom: 10, borderWidth: 1, borderColor: "#333" },
  desktopActionBtnText: { color: "#888", fontSize: 13, fontWeight: "600" },
  desktopContent: { flex: 1, flexDirection: "row", ...(Platform.OS === "web" ? { height: `calc(100vh - ${WEB_HEADER_HEIGHT}px)` as any } : {}), borderRadius: 12, overflow: "hidden", backgroundColor: "#111" },
  desktopStage: { flex: 1, backgroundColor: "#0a0a0a", justifyContent: "center", alignItems: "center", padding: 16 },
  desktopStageInner: { ...(Platform.OS === "web" ? { aspectRatio: 9 / 16 as any, maxHeight: `calc(100vh - ${WEB_HEADER_HEIGHT + 32}px)` as any, maxWidth: "100%" as any, width: "auto" as any } : { aspectRatio: 9 / 16, flex: 1 }), borderRadius: 12, overflow: "hidden", backgroundColor: "#111" },
  desktopVideoWrapper: { flex: 1, width: "100%", height: "100%" },
  desktopVideo: { flex: 1, width: "100%" as any, height: "100%" as any },
  desktopOfflineGradient: { flex: 1, width: "100%", height: "100%" },
  desktopChatPanel: { width: CHAT_PANEL_WIDTH, backgroundColor: "#111", borderLeftWidth: 1, borderLeftColor: "#1e1e1e", ...(Platform.OS === "web" ? { height: `calc(100vh - ${WEB_HEADER_HEIGHT}px)` as any } : { flex: 1 }) },
  desktopChatHeader: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#1e1e1e" },
  desktopChatTitle: { color: "#ccc", fontSize: 14, fontWeight: "700" },
  desktopChatMessages: { flex: 1, position: "relative" },
  offlineCenter: { flex: 1, justifyContent: "center", alignItems: "center" },
  offlineText: { color: "#666", fontSize: 16, marginTop: 8, fontWeight: "600" },
  startingOverlay: { justifyContent: "center", alignItems: "center", backgroundColor: "rgba(10,10,15,0.85)" },
  startingPulse: { width: 72, height: 72, borderRadius: 36, backgroundColor: "rgba(255,183,3,0.15)", justifyContent: "center", alignItems: "center", marginBottom: 16 },
  startingText: { color: "#FFB703", fontSize: 20, fontWeight: "800" },
  // Chat
  chatInputRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 10, paddingVertical: 6, gap: 6, backgroundColor: "rgba(0,0,0,0.5)" },
  chatInput: { flex: 1, backgroundColor: "rgba(255,255,255,0.1)", borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, color: "#fff", fontSize: 14 },
  webChatInputRow: { backgroundColor: "#0f0f0f", borderTopWidth: 1, borderTopColor: "#1e1e1e", paddingHorizontal: 12, paddingVertical: 10 },
  webChatInput: { backgroundColor: "rgba(255,255,255,0.08)", borderWidth: 1, borderColor: "#333", borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10, color: "#fff", fontSize: 14 },
  webChatList: { flex: 1, paddingHorizontal: 12 },
  sendBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#E10600", alignItems: "center", justifyContent: "center" },
  pulsePackBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, backgroundColor: "rgba(255,183,3,0.2)", flexDirection: "row", alignItems: "center", gap: 4 },
  pulsePackBtnLocked: { backgroundColor: "rgba(255,255,255,0.1)" },
  pulsePackBtnText: { fontSize: 14 },
  chatList: { maxHeight: Dimensions.get("window").height * 0.35, paddingHorizontal: 10 },
  newMsgPill: { position: "absolute", bottom: 60, alignSelf: "center", backgroundColor: "rgba(255,255,255,0.9)", paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14, zIndex: 20 },
  newMsgPillText: { color: "#000", fontSize: 12, fontWeight: "700" },
  // Sub-only chat bar
  subOnlyChatBar: { flexDirection: "row", alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,183,3,0.08)", borderWidth: 1, borderColor: "rgba(255,183,3,0.2)", borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16, margin: 8, gap: 8 },
  subOnlyChatBarWeb: { margin: 0, marginTop: 4, borderRadius: 8 },
  subOnlyChatBarText: { color: Colors.accent, fontWeight: "600", fontSize: 13 },
  // Modals
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
  modalContent: { backgroundColor: "#1a1a1a", borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: Platform.OS === "ios" ? 36 : 20, ...(Platform.OS === "web" ? { maxWidth: 480, alignSelf: "center" as const, width: "100%" as any, borderRadius: 20, marginBottom: 40 } : {}) },
  modalTitle: { color: "#fff", fontSize: 18, fontWeight: "800", marginBottom: 4 },
  modalSubtitle: { color: "#888", fontSize: 13, marginBottom: 16 },
  modalCloseBtn: { alignItems: "center", paddingVertical: 14, marginTop: 8 },
  modalCloseBtnText: { color: "#888", fontSize: 14, fontWeight: "600" },
  // Tip
  tipRow: { flexDirection: "row", gap: 12, marginBottom: 16 },
  tipPreset: { flex: 1, backgroundColor: "rgba(255,255,255,0.08)", paddingVertical: 14, borderRadius: 12, alignItems: "center", borderWidth: 1, borderColor: "#333" },
  tipPresetText: { color: Colors.accent, fontSize: 18, fontWeight: "800" },
  customTipRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  customTipLabel: { color: Colors.accent, fontSize: 20, fontWeight: "700" },
  customTipInput: { flex: 1, backgroundColor: "rgba(255,255,255,0.08)", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, color: "#fff", fontSize: 16, borderWidth: 1, borderColor: "#333" },
  customTipSend: { backgroundColor: Colors.accent, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10 },
  customTipSendText: { color: "#000", fontWeight: "800", fontSize: 14 },
  // Meme Picker Tabs
  memeTabBar: { flexDirection: "row", gap: 4, marginBottom: 12 },
  memeTab: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: "center", backgroundColor: "rgba(255,255,255,0.06)", flexDirection: "row", justifyContent: "center", gap: 4 },
  memeTabActive: { backgroundColor: "rgba(255,183,3,0.15)", borderWidth: 1, borderColor: "rgba(255,183,3,0.3)" },
  memeTabText: { color: "#888", fontSize: 11, fontWeight: "700" },
  memeTabTextActive: { color: "#FFB703" },
  memeLockedOverlay: { alignItems: "center", paddingVertical: 24, gap: 8 },
  memeLockedText: { color: "#888", fontSize: 13, fontWeight: "600" },
  pulsePackGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  pulsePackChip: { backgroundColor: "rgba(255,183,3,0.15)", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: "rgba(255,183,3,0.25)" },
  pulsePackChipText: { color: "#FFB703", fontSize: 12 },
  // Quality
  qualityOption: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#222" },
  qualityOptionActive: {},
  qualityOptionText: { color: "#fff", fontSize: 15, fontWeight: "600" },
  // Report
  reportOption: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#222" },
  reportOptionText: { color: "#fff", fontSize: 15 },
  // Subscribe Paywall
  subModalHeader: { alignItems: "center", marginBottom: 18, paddingTop: 4 },
  subModalIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: "rgba(255,183,3,0.12)", alignItems: "center", justifyContent: "center", marginBottom: 12 },
  subModalTitle: { fontSize: 20, fontWeight: "800", color: "#fff", letterSpacing: 0.3, marginBottom: 6 },
  subModalSubtitle: { fontSize: 13, color: "#888", textAlign: "center" },
  subSupportNote: { color: "#666", fontSize: 12, textAlign: "center", marginBottom: 16, fontStyle: "italic" },
  subCTABtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", backgroundColor: Colors.primary, borderRadius: 14, paddingVertical: 14, gap: 8, marginBottom: 8 },
  subCTABtnText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  tierCard: { backgroundColor: "rgba(255,255,255,0.04)", borderRadius: 14, padding: 14, borderWidth: 1, borderColor: "#222" },
  tierCardActive: { borderColor: Colors.accent, borderWidth: 2 },
  tierCardPro: { borderColor: "rgba(179,136,255,0.3)" },
  tierHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  tierName: { color: "#fff", fontSize: 15, fontWeight: "700" },
  tierPrice: { color: Colors.accent, fontSize: 14, fontWeight: "800" },
  tierPerks: { gap: 6 },
  tierPerkRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  tierPerkText: { color: "#ccc", fontSize: 12 },
  proLabel: { backgroundColor: "rgba(179,136,255,0.15)", alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginBottom: 8 },
  proLabelText: { color: "#B388FF", fontSize: 10, fontWeight: "800" },
});
