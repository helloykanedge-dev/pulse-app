/**
 * ═══════════════════════════════════════════════════════════════
 * PULSE — Plan Source of Truth
 * ═══════════════════════════════════════════════════════════════
 * Single config file shared by frontend & backend.
 * All pricing in cents (USD). All limits enforced server-side.
 */

// ── Creator Plans ────────────────────────────────────────────
export const CREATOR_PLANS = {
  free: {
    label: "Creator Free",
    priceMonthly: 0,
    dailyStreamMinutes: 240, // 4 hours
    maxMonthlyStreams: 30,
    hdStreamingEnabled: false,
    analyticsEnabled: false,
    prioritySupportEnabled: false,
  },
  pro: {
    label: "Creator Pro",
    priceMonthly: 2900, // $29/month
    dailyStreamMinutes: 1440, // 24 hours (unlimited)
    maxMonthlyStreams: 9999,
    hdStreamingEnabled: true,
    analyticsEnabled: true,
    prioritySupportEnabled: true,
  },
} as const;

// ── Brand Plans ──────────────────────────────────────────────
export const BRAND_PLANS = {
  free: {
    label: "Brand Free",
    priceMonthly: 0,
    maxOffersPerMonth: 3,
    fullCreatorAccess: false,
    advancedFilters: false,
    campaignAnalytics: false,
  },
  pro: {
    label: "Brand Pro",
    priceMonthly: 29900, // $299/month
    maxOffersPerMonth: 9999, // unlimited
    fullCreatorAccess: true,
    advancedFilters: true,
    campaignAnalytics: false,
  },
  premium: {
    label: "Brand Premium",
    priceMonthly: 99900, // $999/month
    maxOffersPerMonth: 9999, // unlimited
    fullCreatorAccess: true,
    advancedFilters: true,
    campaignAnalytics: true,
  },
} as const;

// ── Viewer Subscription Tiers ────────────────────────────────
export const VIEWER_PLANS = {
  core: {
    label: "Core Subscription",
    priceMonthly: 499, // $4.99/month
  },
  pulse_pro: {
    label: "Pulse Pro",
    priceMonthly: 999, // $9.99/month
  },
} as const;

// ── Platform Commission ──────────────────────────────────────
export const PLATFORM_COMMISSION = {
  defaultRate: 15, // 15% of brand deals
  minRate: 5,
  maxRate: 30,
} as const;

// ── Offer Status Transitions ─────────────────────────────────
// Defines which statuses can transition to which.
export const OFFER_STATUS_TRANSITIONS: Record<string, string[]> = {
  draft: ["sent"],
  sent: ["pending"],
  pending: ["accepted", "declined", "countered", "expired"],
  accepted: ["completed", "expired"],
  declined: [], // terminal
  countered: ["accepted", "declined", "expired"],
  expired: [], // terminal
  completed: [], // terminal
} as const;

// ── Admin Emails (source of truth) ──────────────────────────
export const ADMIN_EMAILS: string[] = [
  "hello.ykanedge@gmail.com",
  "hello.ykanedge+admin@gmail.com",
];

// ── Type Exports ─────────────────────────────────────────────
export type CreatorTier = keyof typeof CREATOR_PLANS;
export type BrandTier = keyof typeof BRAND_PLANS;
export type ViewerTier = keyof typeof VIEWER_PLANS;

export type OfferStatus = "draft" | "sent" | "pending" | "accepted" | "declined" | "countered" | "expired" | "completed";
export type UserRole = "user" | "creator" | "brand" | "admin";
export type UserStatus = "active" | "suspended" | "banned";
export type CreatorVerification = "pending" | "approved" | "rejected";
export type ReportStatus = "open" | "closed";
