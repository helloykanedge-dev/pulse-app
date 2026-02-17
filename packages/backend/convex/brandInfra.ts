import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";

// ─── Helper: Get authenticated user row ───
async function getAuthUser(ctx: any) {
  const identity = await auth.getAuthUser(ctx);
  if (!identity) throw new Error("Not authenticated");
  const user = await ctx.db
    .query("users")
    .withIndex("by_userId", (q: any) => q.eq("userId", identity._id))
    .unique();
  if (!user) throw new Error("User not found");
  return user;
}

// ─── Brand Subscription Plans ───
const BRAND_PLANS = {
  basic: {
    priceMonthly: 29900, // $299
    maxOffersPerMonth: 9999, // unlimited
    fullCreatorAccess: true,
    advancedFilters: true,
    campaignAnalytics: false,
  },
  premium: {
    priceMonthly: 99900, // $999
    maxOffersPerMonth: 9999,
    fullCreatorAccess: true,
    advancedFilters: true,
    campaignAnalytics: true,
  },
} as const;

// FREE brand limits
const FREE_BRAND_LIMITS = {
  maxCreatorsVisible: 10,
  maxOffersPerMonth: 3,
};

// ─── Subscribe brand to a plan ───
export const subscribeBrand = mutation({
  args: {
    plan: v.union(v.literal("basic"), v.literal("premium")),
  },
  returns: v.id("brandSubscriptions"),
  handler: async (ctx, args) => {
    const user = await getAuthUser(ctx);
    const planConfig = BRAND_PLANS[args.plan];
    const now = Date.now();
    const expiresAt = now + 30 * 24 * 60 * 60 * 1000; // 30 days

    // Check existing
    const existing = await ctx.db
      .query("brandSubscriptions")
      .withIndex("by_brandId", (q: any) => q.eq("brandId", user._id))
      .first();

    if (existing && existing.status === "active") {
      // Upgrade/change plan
      await ctx.db.patch(existing._id, {
        plan: args.plan,
        priceMonthly: planConfig.priceMonthly,
        maxOffersPerMonth: planConfig.maxOffersPerMonth,
        fullCreatorAccess: planConfig.fullCreatorAccess,
        advancedFilters: planConfig.advancedFilters,
        campaignAnalytics: planConfig.campaignAnalytics,
        expiresAt,
      });

      // Track event
      await ctx.db.insert("analyticsEvents", {
        event: "brand_subscription_upgraded",
        userId: user._id,
        data: { plan: args.plan },
        createdAt: now,
      });

      return existing._id;
    }

    const id = await ctx.db.insert("brandSubscriptions", {
      brandId: user._id,
      plan: args.plan,
      status: "active",
      priceMonthly: planConfig.priceMonthly,
      startedAt: now,
      expiresAt,
      maxOffersPerMonth: planConfig.maxOffersPerMonth,
      offersUsedThisMonth: 0,
      offersResetAt: now + 30 * 24 * 60 * 60 * 1000,
      fullCreatorAccess: planConfig.fullCreatorAccess,
      advancedFilters: planConfig.advancedFilters,
      campaignAnalytics: planConfig.campaignAnalytics,
    });

    // Track event
    await ctx.db.insert("analyticsEvents", {
      event: "brand_subscription_started",
      userId: user._id,
      data: { plan: args.plan },
      createdAt: now,
    });

    return id;
  },
});

// ─── Get brand subscription status ───
export const getBrandSubscription = query({
  args: {},
  returns: v.any(),
  handler: async (ctx) => {
    let identity;
    try { identity = await auth.getAuthUser(ctx); } catch { return null; }
    if (!identity) return null;

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q: any) => q.eq("userId", identity._id))
      .unique();
    if (!user) return null;

    const sub = await ctx.db
      .query("brandSubscriptions")
      .withIndex("by_brandId", (q: any) => q.eq("brandId", user._id))
      .first();

    if (!sub) {
      return {
        isSubscribed: false,
        plan: null,
        limits: FREE_BRAND_LIMITS,
        offersUsed: 0,
        canSendOffer: true,
      };
    }

    const isActive = sub.status === "active" && sub.expiresAt > Date.now();

    if (!isActive) {
      return {
        isSubscribed: false,
        plan: sub.plan,
        limits: FREE_BRAND_LIMITS,
        offersUsed: sub.offersUsedThisMonth,
        canSendOffer: sub.offersUsedThisMonth < FREE_BRAND_LIMITS.maxOffersPerMonth,
      };
    }

    return {
      isSubscribed: true,
      plan: sub.plan,
      limits: {
        maxCreatorsVisible: 9999,
        maxOffersPerMonth: sub.maxOffersPerMonth,
      },
      features: {
        fullCreatorAccess: sub.fullCreatorAccess,
        advancedFilters: sub.advancedFilters,
        campaignAnalytics: sub.campaignAnalytics,
      },
      offersUsed: sub.offersUsedThisMonth,
      canSendOffer: true,
      expiresAt: sub.expiresAt,
    };
  },
});

// ─── Brand entitlement check: can this brand access full discovery? ───
export const checkBrandEntitlement = query({
  args: { brandId: v.optional(v.id("users")) },
  returns: v.any(),
  handler: async (ctx, args) => {
    if (!args.brandId) return { tier: "free" as const, canAccessFull: false, canSendOffer: true, offersRemaining: FREE_BRAND_LIMITS.maxOffersPerMonth };

    const sub = await ctx.db
      .query("brandSubscriptions")
      .withIndex("by_brandId", (q: any) => q.eq("brandId", args.brandId!))
      .first();

    if (!sub || sub.status !== "active" || sub.expiresAt < Date.now()) {
      // Count offers this month for free tier
      const sponsorships = await ctx.db
        .query("sponsorships")
        .withIndex("by_brand", (q: any) => q.eq("brandId", args.brandId!))
        .collect();

      const thisMonth = Date.now() - 30 * 24 * 60 * 60 * 1000;
      const recentOffers = sponsorships.filter(s => (s.createdAt ?? 0) > thisMonth);

      return {
        tier: "free" as const,
        canAccessFull: false,
        canSendOffer: recentOffers.length < FREE_BRAND_LIMITS.maxOffersPerMonth,
        offersRemaining: Math.max(0, FREE_BRAND_LIMITS.maxOffersPerMonth - recentOffers.length),
      };
    }

    return {
      tier: sub.plan as "basic" | "premium",
      canAccessFull: true,
      canSendOffer: true,
      offersRemaining: sub.maxOffersPerMonth - sub.offersUsedThisMonth,
      campaignAnalytics: sub.campaignAnalytics,
    };
  },
});

// ─── Increment brand offer count ───
export const incrementBrandOfferCount = mutation({
  args: { brandId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const sub = await ctx.db
      .query("brandSubscriptions")
      .withIndex("by_brandId", (q: any) => q.eq("brandId", args.brandId))
      .first();

    if (sub && sub.status === "active") {
      // Reset monthly counter if needed
      if (Date.now() > sub.offersResetAt) {
        await ctx.db.patch(sub._id, {
          offersUsedThisMonth: 1,
          offersResetAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
        });
      } else {
        await ctx.db.patch(sub._id, {
          offersUsedThisMonth: sub.offersUsedThisMonth + 1,
        });
      }
    }
    return null;
  },
});

// ─── Commission Config Management ───
export const getCommissionConfig = query({
  args: {},
  returns: v.any(),
  handler: async (ctx) => {
    const configs = await ctx.db.query("commissionConfig").collect();
    if (configs.length === 0) {
      return { defaultRate: 15, minRate: 5, maxRate: 30 };
    }
    return configs[0];
  },
});

export const updateCommissionConfig = mutation({
  args: {
    defaultRate: v.number(),
    minRate: v.optional(v.number()),
    maxRate: v.optional(v.number()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await getAuthUser(ctx);
    if (user.role !== "admin") throw new Error("Admin only");

    const configs = await ctx.db.query("commissionConfig").collect();

    if (configs.length === 0) {
      await ctx.db.insert("commissionConfig", {
        defaultRate: args.defaultRate,
        minRate: args.minRate ?? 5,
        maxRate: args.maxRate ?? 30,
        updatedAt: Date.now(),
        updatedBy: user._id,
      });
    } else {
      await ctx.db.patch(configs[0]._id, {
        defaultRate: args.defaultRate,
        minRate: args.minRate ?? configs[0].minRate,
        maxRate: args.maxRate ?? configs[0].maxRate,
        updatedAt: Date.now(),
        updatedBy: user._id,
      });
    }
    return null;
  },
});

// ─── Escrow: Hold funds when deal accepted ───
export const holdEscrow = mutation({
  args: {
    sponsorshipId: v.id("sponsorships"),
  },
  returns: v.union(v.id("escrowTransactions"), v.null()),
  handler: async (ctx, args) => {
    const sponsorship = await ctx.db.get(args.sponsorshipId);
    if (!sponsorship || !sponsorship.brandId || !sponsorship.creatorId) return null;

    // Get commission rate
    const configs = await ctx.db.query("commissionConfig").collect();
    const commissionRate = sponsorship.commissionRate ?? configs[0]?.defaultRate ?? 15;

    const amount = sponsorship.offerAmount ?? 0;
    const platformCommission = Math.round(amount * (commissionRate / 100));
    const creatorPayout = amount - platformCommission;

    const escrowId = await ctx.db.insert("escrowTransactions", {
      sponsorshipId: args.sponsorshipId,
      brandId: sponsorship.brandId,
      creatorId: sponsorship.creatorId,
      amount,
      platformCommission,
      creatorPayout,
      commissionRate,
      status: "held",
      heldAt: Date.now(),
    });

    // Link escrow to sponsorship
    await ctx.db.patch(args.sponsorshipId, {
      escrowTransactionId: escrowId,
      commissionRate,
    });

    return escrowId;
  },
});

// ─── Escrow: Release funds when deal completes ───
export const releaseEscrow = mutation({
  args: {
    escrowTransactionId: v.id("escrowTransactions"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const escrow = await ctx.db.get(args.escrowTransactionId);
    if (!escrow || escrow.status !== "held") return null;

    await ctx.db.patch(args.escrowTransactionId, {
      status: "released",
      releasedAt: Date.now(),
    });

    // Track analytics
    await ctx.db.insert("analyticsEvents", {
      event: "campaign_completed",
      userId: escrow.creatorId,
      data: {
        sponsorshipId: escrow.sponsorshipId,
        amount: escrow.amount,
        creatorPayout: escrow.creatorPayout,
        platformCommission: escrow.platformCommission,
      },
      createdAt: Date.now(),
    });

    return null;
  },
});

// ─── Campaign Analytics: record when a deal completes ───
export const recordCampaignAnalytics = mutation({
  args: {
    sponsorshipId: v.id("sponsorships"),
    streamId: v.optional(v.id("streams")),
    impressions: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const sponsorship = await ctx.db.get(args.sponsorshipId);
    if (!sponsorship || !sponsorship.brandId || !sponsorship.creatorId) return null;

    const configs = await ctx.db.query("commissionConfig").collect();
    const commissionRate = sponsorship.commissionRate ?? configs[0]?.defaultRate ?? 15;
    const totalSpend = sponsorship.offerAmount ?? 0;
    const platformRevenue = Math.round(totalSpend * (commissionRate / 100));
    const creatorRevenue = totalSpend - platformRevenue;

    const analyticsId = await ctx.db.insert("campaignAnalytics", {
      sponsorshipId: args.sponsorshipId,
      streamId: args.streamId,
      brandId: sponsorship.brandId,
      creatorId: sponsorship.creatorId,
      impressions: args.impressions,
      durationMinutes: sponsorship.durationMinutes ?? 5,
      totalSpend,
      platformRevenue,
      creatorRevenue,
      completedAt: Date.now(),
    });

    // Link to sponsorship
    await ctx.db.patch(args.sponsorshipId, {
      campaignAnalyticsId: analyticsId,
    });

    return null;
  },
});

// ─── Brand Campaign History (analytics) ───
export const getBrandCampaignHistory = query({
  args: {},
  returns: v.any(),
  handler: async (ctx) => {
    let identity;
    try { identity = await auth.getAuthUser(ctx); } catch { return []; }
    if (!identity) return [];

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q: any) => q.eq("userId", identity._id))
      .unique();
    if (!user) return [];

    const analytics = await ctx.db
      .query("campaignAnalytics")
      .withIndex("by_brandId", (q: any) => q.eq("brandId", user._id))
      .collect();

    // Enrich with creator info
    return await Promise.all(
      analytics.map(async (a) => {
        const creator = await ctx.db.get(a.creatorId);
        return {
          ...a,
          creatorName: creator?.name ?? "Unknown",
          creatorImage: creator?.image ?? null,
        };
      })
    );
  },
});

// ─── Deal split preview (shown before submission) ───
export const getDealSplitPreview = query({
  args: {
    amount: v.number(), // in cents
    commissionOverride: v.optional(v.number()),
  },
  returns: v.any(),
  handler: async (ctx, args) => {
    const configs = await ctx.db.query("commissionConfig").collect();
    const rate = args.commissionOverride ?? configs[0]?.defaultRate ?? 15;
    const platformCut = Math.round(args.amount * (rate / 100));
    const creatorCut = args.amount - platformCut;

    return {
      total: args.amount,
      platformCut,
      creatorCut,
      commissionRate: rate,
    };
  },
});
