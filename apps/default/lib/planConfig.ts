/**
 * ═══════════════════════════════════════════════════════════════
 * PULSE — Plan Config (Frontend Mirror)
 * ═══════════════════════════════════════════════════════════════
 * This is a frontend-friendly mirror of the plan config.
 * Source of truth is: packages/backend/convex/planConfig.ts
 * Keep in sync manually when pricing changes.
 */

// ── Creator Plans ─────────────────────────────────────────────
export const CREATOR_PLANS = {
  free: {
    label: "Creator Free",
    priceMonthly: 0,
    maxDailyStreamMinutes: 240,
    analytics: false,
  },
  pro: {
    label: "Creator Pro",
    priceMonthly: 2900, // $29/month in cents
    maxDailyStreamMinutes: Infinity,
    analytics: true,
  },
} as const;

// ── Brand Plans ───────────────────────────────────────────────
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
    priceMonthly: 29900, // $299/month in cents
    maxOffersPerMonth: 9999,
    fullCreatorAccess: true,
    advancedFilters: true,
    campaignAnalytics: false,
  },
  premium: {
    label: "Brand Premium",
    priceMonthly: 99900, // $999/month in cents
    maxOffersPerMonth: 9999,
    fullCreatorAccess: true,
    advancedFilters: true,
    campaignAnalytics: true,
  },
} as const;

// ── Viewer Subscriptions ──────────────────────────────────────
export const VIEWER_SUBS = {
  core: {
    label: "Core Subscription",
    priceMonthly: 499, // $4.99/month in cents
  },
  pro: {
    label: "Pulse Pro",
    priceMonthly: 999, // $9.99/month in cents
  },
} as const;

// ── Tip Presets ───────────────────────────────────────────────
export const TIP_PRESETS = [1000, 2500, 5000] as const; // $10, $25, $50 in cents

// ── Display Helper ────────────────────────────────────────────
export function formatCentsToPrice(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}
