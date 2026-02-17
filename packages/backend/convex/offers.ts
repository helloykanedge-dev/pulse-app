/**
 * ═══════════════════════════════════════════════════════════════
 * PULSE — Offer Mutations (Brand → Creator)
 * ═══════════════════════════════════════════════════════════════
 * Server-side enforcement for:
 *  • Brand must be active
 *  • Monthly quota (free: 3, pro/premium: unlimited)
 *  • ctaUrl must be https:// and non-empty
 *  • scheduledFor must be in the future
 *  • Only allowed status transitions
 *  • Only the owning creator can accept/decline/counter
 */

import { mutation, query, internalMutation } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";
import { BRAND_PLANS, OFFER_STATUS_TRANSITIONS } from "./planConfig";
import type { Id } from "./_generated/dataModel";

// ── Helper: Get authenticated user row ───────────────────────
async function getAuthUserRow(ctx: any) {
  const identity = await auth.getAuthUser(ctx);
  if (!identity) throw new Error("Authentication required");
  const user = await ctx.db
    .query("users")
    .withIndex("by_userId", (q: any) => q.eq("userId", identity._id))
    .unique();
  if (!user) throw new Error("User profile not found");
  return user;
}

// ── Helper: Get brand record with quota check ────────────────
async function getBrandWithQuota(ctx: any, userId: Id<"users">) {
  const brand = await ctx.db
    .query("brands")
    .withIndex("by_userId", (q: any) => q.eq("userId", userId))
    .unique();
  if (!brand) throw new Error("Brand profile not found. Register as a brand first.");
  return brand;
}

// ── Helper: Validate CTA URL ─────────────────────────────────
function validateCtaUrl(url: string) {
  if (!url || url.trim().length === 0) {
    throw new Error("CTA URL is required and cannot be empty");
  }
  if (!url.startsWith("https://")) {
    throw new Error("CTA URL must start with https://");
  }
  try {
    new URL(url);
  } catch {
    throw new Error("CTA URL is not a valid URL");
  }
}

// ── Helper: Validate scheduled time ──────────────────────────
function validateScheduledFor(timestamp: number) {
  if (timestamp <= Date.now()) {
    throw new Error("scheduledFor must be in the future");
  }
}

// ── Helper: Write audit log ──────────────────────────────────
async function writeAudit(
  ctx: any,
  adminUserId: Id<"users">,
  action: string,
  targetType: string,
  targetId: string,
  opts?: { before?: any; after?: any; reason?: string }
) {
  await ctx.db.insert("adminAudit", {
    adminUserId,
    action,
    targetType,
    targetId,
    before: opts?.before,
    after: opts?.after,
    reason: opts?.reason,
    createdAt: Date.now(),
  });
}

// ═══════════════════════════════════════════════════════════════
// CREATE OFFER
// ═══════════════════════════════════════════════════════════════

export const createOffer = mutation({
  args: {
    creatorId: v.id("users"),
    amount: v.number(),
    currency: v.string(),
    placementType: v.string(),
    durationMins: v.number(),
    scheduledFor: v.number(),
    ctaUrl: v.string(),
    message: v.optional(v.string()),
  },
  returns: v.id("offers"),
  handler: async (ctx, args) => {
    const user = await getAuthUserRow(ctx);

    // ── Check 1: User must be active ──
    if (user.status === "banned") throw new Error("Your account is banned");
    if (user.status === "suspended") throw new Error("Your account is suspended");

    // ── Check 2: Target creator must exist and be active ──
    const creator = await ctx.db.get(args.creatorId);
    if (!creator) throw new Error("Creator not found");
    if (creator.status === "banned" || creator.status === "suspended") {
      throw new Error("This creator is not available");
    }

    // ── Check 3: Get brand profile & enforce monthly quota ──
    const brand = await getBrandWithQuota(ctx, user._id);
    const tierKey = (brand.tier || "free") as keyof typeof BRAND_PLANS;
    const planConfig = BRAND_PLANS[tierKey] || BRAND_PLANS.free;

    // Check if we need to reset the monthly counter
    const now = Date.now();
    if (now >= brand.offersResetAt) {
      // Reset monthly counter
      const nextReset = new Date();
      nextReset.setMonth(nextReset.getMonth() + 1);
      nextReset.setDate(1);
      nextReset.setHours(0, 0, 0, 0);
      await ctx.db.patch(brand._id, {
        offersUsedThisMonth: 0,
        offersResetAt: nextReset.getTime(),
        updatedAt: now,
      });
      brand.offersUsedThisMonth = 0;
    }

    if (brand.offersUsedThisMonth >= planConfig.maxOffersPerMonth) {
      throw new Error(
        `Monthly offer limit reached (${planConfig.maxOffersPerMonth} offers for ${planConfig.label}). Upgrade your plan to send more offers.`
      );
    }

    // ── Check 4: Validate CTA URL ──
    validateCtaUrl(args.ctaUrl);

    // ── Check 5: scheduledFor must be in the future ──
    validateScheduledFor(args.scheduledFor);

    // ── Check 6: Amount must be positive ──
    if (args.amount <= 0) throw new Error("Offer amount must be positive");

    // ── Check 7: Duration must be positive ──
    if (args.durationMins <= 0) throw new Error("Duration must be positive");

    // ── Insert offer ──
    const offerId = await ctx.db.insert("offers", {
      brandId: user._id,
      creatorId: args.creatorId,
      amount: args.amount,
      currency: args.currency || "USD",
      placementType: args.placementType,
      durationMins: args.durationMins,
      scheduledFor: args.scheduledFor,
      ctaUrl: args.ctaUrl,
      message: args.message,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });

    // ── Increment brand offer count ──
    await ctx.db.patch(brand._id, {
      offersUsedThisMonth: brand.offersUsedThisMonth + 1,
      updatedAt: now,
    });

    // ── Notify creator ──
    await ctx.db.insert("notifications", {
      userId: args.creatorId,
      type: "new_offer",
      title: "New Brand Offer",
      body: `You received a $${(args.amount / 100).toFixed(0)} ${args.placementType} offer`,
      isRead: false,
      createdAt: now,
      data: { offerId },
    });

    return offerId;
  },
});

// ═══════════════════════════════════════════════════════════════
// ACCEPT OFFER (creator only)
// ═══════════════════════════════════════════════════════════════

export const acceptOffer = mutation({
  args: {
    offerId: v.id("offers"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await getAuthUserRow(ctx);
    const offer = await ctx.db.get(args.offerId);
    if (!offer) throw new Error("Offer not found");

    // ── Only the owning creator can accept ──
    if (offer.creatorId !== user._id) {
      throw new Error("Only the creator can accept this offer");
    }

    // ── Check allowed transition ──
    const allowed = OFFER_STATUS_TRANSITIONS[offer.status];
    if (!allowed || !allowed.includes("accepted")) {
      throw new Error(`Cannot accept an offer with status "${offer.status}"`);
    }

    const now = Date.now();
    await ctx.db.patch(args.offerId, {
      status: "accepted",
      updatedAt: now,
    });

    // Notify brand
    await ctx.db.insert("notifications", {
      userId: offer.brandId,
      type: "offer_accepted",
      title: "Offer Accepted!",
      body: `Your $${(offer.amount / 100).toFixed(0)} offer was accepted`,
      isRead: false,
      createdAt: now,
      data: { offerId: args.offerId },
    });

    return null;
  },
});

// ═══════════════════════════════════════════════════════════════
// DECLINE OFFER (creator only)
// ═══════════════════════════════════════════════════════════════

export const declineOffer = mutation({
  args: {
    offerId: v.id("offers"),
    reason: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await getAuthUserRow(ctx);
    const offer = await ctx.db.get(args.offerId);
    if (!offer) throw new Error("Offer not found");

    if (offer.creatorId !== user._id) {
      throw new Error("Only the creator can decline this offer");
    }

    const allowed = OFFER_STATUS_TRANSITIONS[offer.status];
    if (!allowed || !allowed.includes("declined")) {
      throw new Error(`Cannot decline an offer with status "${offer.status}"`);
    }

    const now = Date.now();
    await ctx.db.patch(args.offerId, {
      status: "declined",
      declineReason: args.reason,
      updatedAt: now,
    });

    // Notify brand
    await ctx.db.insert("notifications", {
      userId: offer.brandId,
      type: "offer_declined",
      title: "Offer Declined",
      body: `Your $${(offer.amount / 100).toFixed(0)} offer was declined`,
      isRead: false,
      createdAt: now,
      data: { offerId: args.offerId },
    });

    return null;
  },
});

// ═══════════════════════════════════════════════════════════════
// COUNTER OFFER (creator only)
// ═══════════════════════════════════════════════════════════════

export const counterOffer = mutation({
  args: {
    offerId: v.id("offers"),
    counterAmount: v.number(),
    counterMessage: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await getAuthUserRow(ctx);
    const offer = await ctx.db.get(args.offerId);
    if (!offer) throw new Error("Offer not found");

    if (offer.creatorId !== user._id) {
      throw new Error("Only the creator can counter this offer");
    }

    const allowed = OFFER_STATUS_TRANSITIONS[offer.status];
    if (!allowed || !allowed.includes("countered")) {
      throw new Error(`Cannot counter an offer with status "${offer.status}"`);
    }

    if (args.counterAmount <= 0) {
      throw new Error("Counter amount must be positive");
    }

    const now = Date.now();
    await ctx.db.patch(args.offerId, {
      status: "countered",
      counterAmount: args.counterAmount,
      counterMessage: args.counterMessage,
      updatedAt: now,
    });

    // Notify brand
    await ctx.db.insert("notifications", {
      userId: offer.brandId,
      type: "offer_countered",
      title: "Counter Offer Received",
      body: `Creator countered with $${(args.counterAmount / 100).toFixed(0)}`,
      isRead: false,
      createdAt: now,
      data: { offerId: args.offerId },
    });

    return null;
  },
});

// ═══════════════════════════════════════════════════════════════
// QUERIES
// ═══════════════════════════════════════════════════════════════

export const getOffer = query({
  args: { offerId: v.id("offers") },
  returns: v.any(),
  handler: async (ctx, args) => {
    const offer = await ctx.db.get(args.offerId);
    if (!offer) return null;

    const brand = await ctx.db.get(offer.brandId);
    const creator = await ctx.db.get(offer.creatorId);

    return {
      ...offer,
      brandName: brand?.name ?? "Brand",
      brandImage: brand?.image ?? null,
      creatorName: creator?.name ?? "Creator",
      creatorImage: creator?.image ?? null,
    };
  },
});

export const listOffersForCreator = query({
  args: {},
  returns: v.any(),
  handler: async (ctx) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) return [];

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();
    if (!user) return [];

    const offers = await ctx.db
      .query("offers")
      .withIndex("by_creatorId", (q) => q.eq("creatorId", user._id))
      .order("desc")
      .collect();

    return Promise.all(
      offers.map(async (offer) => {
        const brand = await ctx.db.get(offer.brandId);
        return {
          ...offer,
          brandName: brand?.name ?? "Brand",
          brandImage: brand?.image ?? null,
        };
      })
    );
  },
});

export const listOffersForBrand = query({
  args: {},
  returns: v.any(),
  handler: async (ctx) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) return [];

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();
    if (!user) return [];

    const offers = await ctx.db
      .query("offers")
      .withIndex("by_brandId", (q) => q.eq("brandId", user._id))
      .order("desc")
      .collect();

    return Promise.all(
      offers.map(async (offer) => {
        const creator = await ctx.db.get(offer.creatorId);
        return {
          ...offer,
          creatorName: creator?.name ?? "Creator",
          creatorImage: creator?.image ?? null,
        };
      })
    );
  },
});
