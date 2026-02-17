/**
 * Pulse Brand Theme — Futuristic
 * Sci-fi inspired. Neon glows, electric accents, deep space blacks,
 * holographic borders, glass surfaces.
 *
 * Standardized Design Tokens v2
 */

export const Colors = {
  // Primary — CTAs, Follow, Subscribe, LIVE badge
  primary: "#FF1E1E", // Pulse Red (updated)
  primaryGlow: "rgba(255, 30, 30, 0.5)",
  primarySoft: "rgba(255, 30, 30, 0.1)",

  // Accent — Tips, Brand placements, highlights
  accent: "#F5B400", // Gold (monetization)
  accentGlow: "rgba(245, 180, 0, 0.4)",
  accentSoft: "rgba(245, 180, 0, 0.08)",

  // Cyber/Neon — Futuristic secondary accents
  cyan: "#00E5FF", // Teal (updated)
  cyanGlow: "rgba(0, 229, 255, 0.4)",
  cyanSoft: "rgba(0, 229, 255, 0.08)",
  cyanMuted: "rgba(0, 229, 255, 0.15)",
  teal: "#00E5FF", // Alias for cyan

  electric: "#7B61FF",
  electricGlow: "rgba(123, 97, 255, 0.35)",
  electricSoft: "rgba(123, 97, 255, 0.08)",

  neonPink: "#FF2D78",
  neonPinkGlow: "rgba(255, 45, 120, 0.35)",

  // Backgrounds — deep space
  bg: "#0B0F14",
  bgCard: "#111827",
  bgElevated: "#1A2030",
  bgHover: "#1F2940",
  bgGlass: "rgba(11, 15, 20, 0.85)",
  background: "#0B0F14",
  surface: "#111827",
  surfaceHighlight: "#1F2940",
  card: "#111827", // Alias for bgCard

  // Text
  text: "#FFFFFF",
  textPrimary: "#FFFFFF", // Alias for text
  textSecondary: "#9CA3AF",
  textDim: "#4B5563",
  textMuted: "#6B7280",
  textOnPrimary: "#FFFFFF",
  textOnAccent: "#000000",
  muted: "#6B7280", // Alias for textMuted

  // Status
  success: "#22C55E",
  green: "#22C55E", // Alias for success
  error: "#EF4444",
  red: "#EF4444", // Alias for error
  warning: "#F5B400",
  info: "#00E5FF",
  danger: "#EF4444",
  blue: "#00E5FF", // Alias for info/teal

  // Borders — holographic
  border: "rgba(0, 229, 255, 0.06)",
  borderLight: "rgba(0, 229, 255, 0.04)",
  borderAccent: "rgba(255, 30, 30, 0.15)",
  borderHolo: "rgba(0, 229, 255, 0.12)",
  borderGlow: "rgba(0, 229, 255, 0.2)",
  cardBorder: "rgba(0, 229, 255, 0.06)", // Alias for border

  // Brand
  twitch: "#9146FF",
  stripe: "#635BFF",

  // Special
  live: "#FF1E1E",
  liveGlow: "rgba(255, 30, 30, 0.6)",
  online: "#22C55E",
} as const;

export const Gradients = {
  // Hero / featured stream backgrounds
  hero: ["#E10600", "#b91c1c", "#3a0808"] as const,
  heroSubtle: ["rgba(225,6,0,0.2)", "rgba(0,240,255,0.03)", "transparent"] as const,
  // Card overlay gradients
  cardOverlay: ["transparent", "rgba(4,5,10,0.4)", "rgba(4,5,10,0.92)"] as const,
  cardOverlayBold: ["transparent", "rgba(4,5,10,0.6)", "rgba(4,5,10,0.97)"] as const,
  // Cyber gradients
  cyberCard: ["#0a0e18", "#060810", "#04050a"] as const,
  cyberGlow: ["rgba(0,240,255,0.08)", "rgba(0,240,255,0.02)", "transparent"] as const,
  cyberBorder: ["rgba(0,240,255,0.2)", "rgba(123,97,255,0.1)", "rgba(225,6,0,0.1)"] as const,
  // Accent / gold
  gold: ["#FFB703", "#f59e0b", "#d97706"] as const,
  goldSubtle: ["rgba(255,183,3,0.15)", "rgba(255,183,3,0.03)", "transparent"] as const,
  // Dark cards
  darkCard: ["#0d1020", "#060810"] as const,
  // Section backgrounds
  sectionBg: ["rgba(0,240,255,0.04)", "transparent"] as const,
  // Holographic
  holo: ["rgba(0,240,255,0.06)", "rgba(123,97,255,0.04)", "rgba(225,6,0,0.04)", "transparent"] as const,
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 14,
  xl: 16,
  xxl: 24,
  full: 999,
  button: 14, // Same as lg — standardized button radius
  card: 16, // Same as xl — standardized card radius
} as const;

export const Typography = {
  hero: { fontSize: 28, fontWeight: "900" as const, letterSpacing: 2 },
  h1: { fontSize: 28, fontWeight: "700" as const, letterSpacing: 0.5 },
  h2: { fontSize: 22, fontWeight: "600" as const, letterSpacing: 0.3 },
  h3: { fontSize: 16, fontWeight: "700" as const, letterSpacing: 1.5, textTransform: "uppercase" as const },
  body: { fontSize: 14, fontWeight: "400" as const },
  caption: { fontSize: 12, fontWeight: "500" as const },
  micro: { fontSize: 10, fontWeight: "700" as const, letterSpacing: 0.5 },
  label: { fontSize: 11, fontWeight: "700" as const, letterSpacing: 1.5, textTransform: "uppercase" as const },
} as const;

/** Standardized button dimensions */
export const ButtonStyles = {
  height: 48,
  borderRadius: Radius.lg, // 14px
  primaryBg: Colors.accent,
  primaryText: "#000000",
  secondaryBorder: Colors.primary,
  secondaryText: Colors.primary,
  dangerBg: Colors.danger,
  dangerText: "#FFFFFF",
} as const;

/** Standardized card dimensions */
export const CardStyles = {
  borderRadius: Radius.xl, // 16px
  padding: Spacing.lg, // 16px
  backgroundColor: Colors.bgCard,
  borderColor: Colors.border,
  borderWidth: 1,
} as const;

export type ColorKey = keyof typeof Colors;
