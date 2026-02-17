import { useEffect, useRef } from "react";
import { View, StyleSheet, Animated, Easing, Platform } from "react-native";
import { Colors } from "@/lib/theme";

const BRAND_COLOR = Colors.primary; // #E10600
const GLOW_COLOR = "rgba(225, 6, 0, 0.35)";
const MAX_ON_SCREEN = 5;

// ─── MOBILE (React Native Animated) ──────────────────────────────
interface PulseReactionProps {
  id: string;
  onComplete: (id: string) => void;
  offsetX?: number;
  intensity?: number;
}

function PulseReactionNative({ id, onComplete, offsetX = 0, intensity = 1 }: PulseReactionProps) {
  const scale = useRef(new Animated.Value(0.3)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const glowScale = useRef(new Animated.Value(0.5)).current;
  const glowOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const peakScale = 1.05 * intensity;

    // Heartbeat: appear → beat → dip → beat → fade
    Animated.sequence([
      // Appear
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 110,
          useNativeDriver: true,
          easing: Easing.out(Easing.cubic),
        }),
        Animated.timing(scale, {
          toValue: peakScale,
          duration: 300,
          useNativeDriver: true,
          easing: Easing.out(Easing.back(1.4)),
        }),
      ]),
      // Dip
      Animated.timing(scale, {
        toValue: 0.92 * intensity,
        duration: 180,
        useNativeDriver: true,
        easing: Easing.inOut(Easing.ease),
      }),
      // Second beat
      Animated.timing(scale, {
        toValue: peakScale * 0.98,
        duration: 150,
        useNativeDriver: true,
        easing: Easing.out(Easing.ease),
      }),
      // Fade
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 0,
          duration: 350,
          useNativeDriver: true,
          easing: Easing.in(Easing.cubic),
        }),
        Animated.timing(scale, {
          toValue: 0.7,
          duration: 350,
          useNativeDriver: true,
          easing: Easing.in(Easing.ease),
        }),
      ]),
    ]).start(() => onComplete(id));

    // Glow ring
    Animated.sequence([
      Animated.parallel([
        Animated.timing(glowOpacity, {
          toValue: 0.7 * intensity,
          duration: 250,
          useNativeDriver: true,
          easing: Easing.out(Easing.ease),
        }),
        Animated.timing(glowScale, {
          toValue: 1.6 * intensity,
          duration: 350,
          useNativeDriver: true,
          easing: Easing.out(Easing.ease),
        }),
      ]),
      Animated.parallel([
        Animated.timing(glowOpacity, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
          easing: Easing.in(Easing.ease),
        }),
        Animated.timing(glowScale, {
          toValue: 2.0,
          duration: 500,
          useNativeDriver: true,
          easing: Easing.out(Easing.ease),
        }),
      ]),
    ]).start();
  }, [id, intensity, scale, opacity, glowScale, glowOpacity, onComplete]);

  return (
    <View style={[nativeStyles.wrapper, { left: offsetX }]} pointerEvents="none">
      <Animated.View
        style={[
          nativeStyles.glow,
          { opacity: glowOpacity, transform: [{ scale: glowScale }] },
        ]}
      />
      <Animated.View
        style={[
          nativeStyles.icon,
          { opacity, transform: [{ scale }] },
        ]}
      />
    </View>
  );
}

// ─── WEB (CSS @keyframes — heartbeat feel) ───────────────────────

let webStylesInjected = false;

function injectWebStyles() {
  if (webStylesInjected || Platform.OS !== "web") return;
  webStylesInjected = true;

  const css = `
/* The pulse dot that appears above chat */
.pulseDot {
  position: absolute;
  bottom: 0;
  transform: translateX(-50%);
  width: 18px;
  height: 18px;
  border-radius: 999px;
  background: ${BRAND_COLOR};
  box-shadow: 0 0 calc(18px * var(--glowPower)) rgba(225, 6, 0, 0.55);
  animation: pulseAnim 1.05s ease-out forwards;
  opacity: 0;
  pointer-events: none;
}

/* Heartbeat feel: appear → beat → dip → beat → fade */
@keyframes pulseAnim {
  0%   { opacity: 0; transform: translateX(-50%) scale(0.7); filter: blur(0px); }
  10%  { opacity: 1; transform: translateX(-50%) scale(calc(1.05 * var(--pulseScale))); }
  28%  { opacity: 1; transform: translateX(-50%) scale(calc(0.92 * var(--pulseScale))); }
  45%  { opacity: 1; transform: translateX(-50%) scale(calc(1.03 * var(--pulseScale))); }
  100% { opacity: 0; transform: translateX(-50%) scale(calc(1.25 * var(--pulseScale))); filter: blur(0.6px); }
}

/* The small dot button in the input bar */
.pulseBtn {
  width: 14px;
  height: 14px;
  border-radius: 999px;
  padding: 0;
  border: 1px solid rgba(225, 6, 0, 0.6);
  background: rgba(225, 6, 0, 0.9);
  box-shadow: 0 0 10px rgba(225, 6, 0, 0.35);
  cursor: pointer;
  transition: opacity 0.2s, box-shadow 0.2s, background 0.2s, border-color 0.2s;
  flex-shrink: 0;
}

.pulseBtn:hover:not(.isCooling) {
  box-shadow: 0 0 16px rgba(225, 6, 0, 0.55);
}

/* Cooldown: dim + no glow */
.pulseBtn.isCooling {
  opacity: 0.35;
  box-shadow: none;
  border-color: rgba(255, 255, 255, 0.2);
  background: rgba(255, 255, 255, 0.22);
  cursor: not-allowed;
  pointer-events: none;
}
`;

  const style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);
}

// Individual web pulse dot — uses leftPct (10..90%) for natural spread
interface WebPulseDotProps {
  id: string;
  leftPct: number;
  intensity: number;
  glowPower: number;
  onComplete: (id: string) => void;
}

function WebPulseDot({ id, leftPct, intensity, glowPower, onComplete }: WebPulseDotProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const handleEnd = () => onComplete(id);
    el.addEventListener("animationend", handleEnd);
    return () => el.removeEventListener("animationend", handleEnd);
  }, [id, onComplete]);

  return (
    <div
      ref={ref}
      className="pulseDot"
      style={
        {
          left: `${leftPct}%`,
          "--pulseScale": intensity,
          "--glowPower": glowPower,
        } as React.CSSProperties
      }
    />
  );
}

// ─── OVERLAY CONTAINER ───────────────────────────────────────────

interface ReactionItem {
  id: string;
  offsetX: number;
  intensity: number;
}

interface PulseReactionOverlayProps {
  reactions: ReactionItem[];
  onReactionComplete: (id: string) => void;
}

export function PulseReactionOverlay({ reactions, onReactionComplete }: PulseReactionOverlayProps) {
  useEffect(() => {
    if (Platform.OS === "web") injectWebStyles();
  }, []);

  // Enforce max on screen
  const visible = reactions.slice(-MAX_ON_SCREEN);

  if (visible.length === 0) return null;

  if (Platform.OS === "web") {
    return (
      <div
        style={{
          pointerEvents: "none" as const,
          position: "absolute" as const,
          left: 0,
          right: 0,
          bottom: 70,
          height: 120,
          overflow: "visible" as const,
        }}
      >
        {visible.map((r) => {
          // Convert offsetX (px, centered) to leftPct (10..90%)
          const leftPct = Math.max(10, Math.min(90, 50 + (r.offsetX / 60) * 40));
          const glowPower = 0.8 + (r.intensity - 0.85) * 1.5;
          return (
            <WebPulseDot
              key={r.id}
              id={r.id}
              leftPct={leftPct}
              intensity={r.intensity}
              glowPower={glowPower}
              onComplete={onReactionComplete}
            />
          );
        })}
      </div>
    );
  }

  // Mobile: RN Animated
  return (
    <View style={nativeStyles.overlay} pointerEvents="none">
      {visible.map((r) => (
        <PulseReactionNative
          key={r.id}
          id={r.id}
          offsetX={r.offsetX}
          intensity={r.intensity}
          onComplete={onReactionComplete}
        />
      ))}
    </View>
  );
}

// ─── TRIGGER BUTTON (web CSS dot / mobile handled by parent) ─────

interface PulseTriggerButtonProps {
  onPress: () => void;
  isCooldown: boolean;
  disabled?: boolean;
}

export function PulseTriggerButton({ onPress, isCooldown, disabled }: PulseTriggerButtonProps) {
  useEffect(() => {
    if (Platform.OS === "web") injectWebStyles();
  }, []);

  if (Platform.OS === "web") {
    return (
      <button
        className={`pulseBtn${isCooldown ? " isCooling" : ""}`}
        onClick={isCooldown || disabled ? undefined : onPress}
        disabled={isCooldown || disabled}
        aria-label="Send pulse reaction"
        title="Pulse"
        type="button"
      />
    );
  }

  // Mobile: uses native TouchableOpacity in parent
  return null;
}

// ─── NATIVE STYLES ───────────────────────────────────────────────

const nativeStyles = StyleSheet.create({
  overlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 120,
    justifyContent: "center",
    alignItems: "center",
  },
  wrapper: {
    position: "absolute",
    bottom: 20,
    width: 48,
    height: 48,
    justifyContent: "center",
    alignItems: "center",
  },
  glow: {
    position: "absolute",
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: GLOW_COLOR,
  },
  icon: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: BRAND_COLOR,
    shadowColor: BRAND_COLOR,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 8,
    elevation: 6,
  },
});
