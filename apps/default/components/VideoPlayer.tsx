import React, { useRef, useState, useEffect } from "react";
import { View, Text, StyleSheet, ActivityIndicator, Platform, ViewStyle, TouchableOpacity, Animated, Easing } from "react-native";
import { Video, ResizeMode } from "expo-av";
import { Audio } from "expo-av";
import { Ionicons } from "@expo/vector-icons";
import { Colors } from "@/lib/theme";

type PlaybackState = "loading" | "starting_soon" | "reconnecting" | "playing" | "error";

interface VideoPlayerProps {
  playbackId?: string;
  debug?: boolean;
  resizeMode?: ResizeMode;
  style?: ViewStyle;
  maxResolution?: "360p" | "480p" | "720p" | null;
  audioOnly?: boolean;
  quality?: "auto" | "360p" | "480p" | "720p";
  streamStatus?: string; // "live" | "starting" | "offline" | "ended"
}

const ERROR_TIMEOUT_MS = 12000; // 12 seconds before showing hard error
const RECONNECT_TIMEOUT_MS = 5000; // 5 seconds before showing reconnecting

function PulseAnimation() {
  const pulseAnim = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 1000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0.4, duration: 1000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [pulseAnim]);

  return (
    <Animated.View style={[styles.pulseCircle, { opacity: pulseAnim }]}>
      <View style={styles.pulseInner} />
    </Animated.View>
  );
}

export default function VideoPlayer({ 
  playbackId, 
  style,
  maxResolution,
  audioOnly = false,
  quality,
  streamStatus,
}: VideoPlayerProps) {
  const video = useRef<Video>(null);
  const [playbackState, setPlaybackState] = useState<PlaybackState>("loading");
  const [retryCount, setRetryCount] = useState(0);
  const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const effectiveResolution = quality && quality !== "auto" ? quality : maxResolution;
  const uri = `https://stream.mux.com/${playbackId}.m3u8` + 
    (effectiveResolution ? `?max_resolution=${effectiveResolution}` : "");

  const videoSource = { uri };

  useEffect(() => {
    if (Platform.OS === "ios") {
      Audio.setAudioModeAsync({
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false,
      }).catch(console.error);
    }
  }, []);

  // Clear timers on unmount
  useEffect(() => {
    return () => {
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
    };
  }, []);

  const handleLoadStart = () => {
    // If stream is starting/created but not live yet, show starting_soon
    if (streamStatus === "starting" || streamStatus === "upcoming") {
      setPlaybackState("starting_soon");
    } else {
      setPlaybackState("loading");
    }

    // Set reconnect timer — if still loading after 5s, show reconnecting
    reconnectTimerRef.current = setTimeout(() => {
      setPlaybackState((prev) => {
        if (prev === "loading") return "reconnecting";
        return prev;
      });
    }, RECONNECT_TIMEOUT_MS);
  };

  const handleLoad = () => {
    setPlaybackState("playing");
    setRetryCount(0);
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
  };

  const handleError = (error: string) => {
    console.error("Video Error:", error);

    // First failure: show reconnecting, not error
    if (playbackState !== "error") {
      setPlaybackState("reconnecting");

      // Only show hard error after timeout
      errorTimerRef.current = setTimeout(() => {
        setPlaybackState("error");
      }, ERROR_TIMEOUT_MS);
    }
  };

  const handleRetry = () => {
    setRetryCount((c) => c + 1);
    setPlaybackState("loading");
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
  };

  if (!playbackId) {
    return (
      <View style={[styles.container, style]}>
        <View style={styles.stateOverlay}>
          <PulseAnimation />
          <Text style={styles.stateTitle}>Stream Starting Soon</Text>
          <Text style={styles.stateSub}>Waiting for the stream to begin...</Text>
        </View>
      </View>
    );
  }

  const renderOverlay = () => {
    switch (playbackState) {
      case "loading":
        return (
          <View style={styles.stateOverlay}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.stateTitle}>Loading stream...</Text>
          </View>
        );
      case "starting_soon":
        return (
          <View style={styles.stateOverlay}>
            <PulseAnimation />
            <Text style={styles.stateTitle}>Stream Starting Soon</Text>
            <Text style={styles.stateSub}>The creator is setting up. Hang tight!</Text>
            <View style={styles.liveIndicator}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>Waiting for stream</Text>
            </View>
          </View>
        );
      case "reconnecting":
        return (
          <View style={styles.stateOverlay}>
            <ActivityIndicator size="large" color={Colors.accent} />
            <Text style={styles.stateTitle}>Reconnecting...</Text>
            <Text style={styles.stateSub}>The streamer may be experiencing issues</Text>
          </View>
        );
      case "error":
        return (
          <View style={styles.stateOverlay}>
            <Ionicons name="cloud-offline-outline" size={36} color="#6b6b7b" />
            <Text style={styles.stateTitle}>Stream Unavailable</Text>
            <Text style={styles.stateSub}>
              {streamStatus === "ended" ? "This stream has ended." : "Unable to connect to the stream."}
            </Text>
            {streamStatus !== "ended" && (
              <TouchableOpacity style={styles.retryBtn} onPress={handleRetry}>
                <Ionicons name="refresh" size={16} color="#fff" />
                <Text style={styles.retryBtnText}>Try Again</Text>
              </TouchableOpacity>
            )}
            {retryCount > 2 && (
              <Text style={styles.retryHint}>If the issue persists, the stream may have ended.</Text>
            )}
          </View>
        );
      default:
        return null;
    }
  };

  return (
    <View style={[styles.container, style]}>
      {playbackState !== "error" && playbackState !== "starting_soon" && (
        <Video
          key={`video-${retryCount}`}
          ref={video}
          style={styles.video}
          source={videoSource}
          useNativeControls={false}
          resizeMode={ResizeMode.COVER}
          isLooping={false}
          shouldPlay={true}
          onLoadStart={handleLoadStart}
          onLoad={handleLoad}
          onError={(e) => handleError(String(e))}
        />
      )}

      {/* Audio Only Overlay */}
      {audioOnly && playbackState === "playing" && (
        <View style={styles.audioOnlyOverlay}>
          <Ionicons name="musical-notes" size={48} color={Colors.primary} />
          <Text style={styles.audioOnlyText}>Audio Only Mode</Text>
          <Text style={styles.audioOnlySub}>Video is paused to save data</Text>
        </View>
      )}

      {/* Data Saver Badge */}
      {quality === "360p" && !audioOnly && playbackState === "playing" && (
        <View style={styles.badgeContainer}>
          <View style={styles.badge}>
            <Ionicons name="leaf" size={12} color={Colors.accent} />
            <Text style={styles.badgeText}>Data Saver ON</Text>
          </View>
        </View>
      )}

      {/* State Overlays */}
      {playbackState !== "playing" && renderOverlay()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1, backgroundColor: "#000",
    justifyContent: "center", alignItems: "center", overflow: "hidden",
  },
  video: { width: "100%", height: "100%" },
  stateOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center", alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.85)", zIndex: 10, padding: 24,
  },
  stateTitle: { color: "#efeff1", fontSize: 16, fontWeight: "700", marginTop: 16, textAlign: "center" },
  stateSub: { color: "#6b6b7b", fontSize: 13, marginTop: 6, textAlign: "center", lineHeight: 18 },
  liveIndicator: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "rgba(225,6,0,0.15)", paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 20, marginTop: 20, gap: 8,
  },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.primary },
  liveText: { color: Colors.primary, fontSize: 12, fontWeight: "700" },
  retryBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: "#1f1f23", paddingHorizontal: 20, paddingVertical: 10,
    borderRadius: 12, marginTop: 20,
  },
  retryBtnText: { color: "#efeff1", fontSize: 14, fontWeight: "600" },
  retryHint: { color: "#4a4a5a", fontSize: 11, marginTop: 12, textAlign: "center" },
  pulseCircle: {
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: "rgba(225,6,0,0.2)", justifyContent: "center", alignItems: "center",
  },
  pulseInner: {
    width: 24, height: 24, borderRadius: 12, backgroundColor: Colors.primary,
  },
  badgeContainer: { position: "absolute", top: 16, left: 16, zIndex: 20 },
  badge: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.6)", paddingHorizontal: 8, paddingVertical: 4,
    borderRadius: 4, gap: 4,
  },
  badgeText: { color: Colors.accent, fontSize: 12, fontWeight: "600" },
  audioOnlyOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center", alignItems: "center",
    backgroundColor: "#000", zIndex: 10,
  },
  audioOnlyText: { color: "#fff", fontSize: 18, fontWeight: "700", marginTop: 12 },
  audioOnlySub: { color: "#aaa", fontSize: 14, marginTop: 4 },
});
