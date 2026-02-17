import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";

// ─── Helper ───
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

const CREATOR_PRO_PRICE = 2900; // $29/month

// ─── Subscribe to Creator Pro ───
export const subscribeCreatorPro = mutation({
  args: {},
  returns: v.id("creatorSubscriptions"),
  handler: async (ctx) => {
    const user = await getAuthUser(ctx);
    const now = Date.now();
    const expiresAt = now + 30 * 24 * 60 * 60 * 1000;

    // Check existing
    const existing = await ctx.db
      .query("creatorSubscriptions")
      .withIndex("by_creatorId", (q: any) => q.eq("creatorId", user._id))
      .first();

    if (existing && existing.status === "active") {
      // Renew
      await ctx.db.patch(existing._id, { expiresAt });
      return existing._id;
    }

    const id = await ctx.db.insert("creatorSubscriptions", {
      creatorId: user._id,
      plan: "creator_pro",
      status: "active",
      priceMonthly: CREATOR_PRO_PRICE,
      startedAt: now,
      expiresAt,
    });

    // Update user record
    await ctx.db.patch(user._id, {
      isCreatorPro: true,
      creatorProExpiresAt: expiresAt,
      creatorTier: "pro",
    });

    // Track event
    await ctx.db.insert("analyticsEvents", {
      event: "creator_pro_started",
      userId: user._id,
      data: { plan: "creator_pro" },
      createdAt: now,
    });

    return id;
  },
});

// ─── Check Creator Pro status ───
export const getCreatorProStatus = query({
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
      .query("creatorSubscriptions")
      .withIndex("by_creatorId", (q: any) => q.eq("creatorId", user._id))
      .first();

    const isActive = !!sub && sub.status === "active" && sub.expiresAt > Date.now();

    return {
      isPro: isActive,
      plan: sub?.plan ?? null,
      expiresAt: sub?.expiresAt ?? null,
      price: CREATOR_PRO_PRICE,
    };
  },
});

// ─── Creator Analytics (Pro only: advanced) ───
export const getCreatorAnalytics = query({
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

    const isPro = user.isCreatorPro === true && (user.creatorProExpiresAt ?? 0) > Date.now();

    // Basic earnings (always available)
    const tips = await ctx.db
      .query("tips")
      .withIndex("by_creator", (q: any) => q.eq("creatorId", user._id))
      .collect();

    const subs = await ctx.db
      .query("subscriptions")
      .withIndex("by_creator", (q: any) => q.eq("creatorId", user._id))
      .collect();

    const sponsorships = await ctx.db
      .query("sponsorships")
      .withIndex("by_creator", (q: any) => q.eq("creatorId", user._id))
      .collect();

    const activeSubs = subs.filter(s => s.status === "active" && (s.expiresAt ?? 0) > Date.now());
    const totalTips = tips.reduce((sum, t) => sum + (t.amount ?? 0), 0);
    const completedDeals = sponsorships.filter(s => s.status === "completed");
    const totalBrandRevenue = completedDeals.reduce((sum, s) => sum + (s.creatorPayout ?? 0), 0);

    // Subscription revenue estimate (mocked via tier pricing)
    const subRevenue = activeSubs.length * 499; // $4.99 each in cents

    const basicAnalytics = {
      isPro,
      totalEarnings: totalTips + totalBrandRevenue + subRevenue,
      tipsRevenue: totalTips,
      subscriptionRevenue: subRevenue,
      brandRevenue: totalBrandRevenue,
      activeSubscribers: activeSubs.length,
      totalTipsCount: tips.length,
      completedDeals: completedDeals.length,
    };

    if (!isPro) {
      return {
        ...basicAnalytics,
        // Pro-only fields return null
        avgConcurrentViewers30d: null,
        streamRetention: null,
        topSupporters: null,
        brandPerformanceScore: null,
        revenueBreakdown30d: null,
      };
    }

    // ─── PRO ANALYTICS ───
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;

    // Avg concurrent viewers (30d)
    const streams = await ctx.db
      .query("streams")
      .withIndex("by_creator", (q: any) => q.eq("creatorId", user._id))
      .collect();
    const recentStreams = streams.filter(s => (s.startedAt ?? 0) > thirtyDaysAgo && s.status === "ended");
    const avgViewers = recentStreams.length > 0
      ? Math.round(recentStreams.reduce((sum, s) => sum + (s.viewerCount ?? 0), 0) / recentStreams.length)
      : 0;

    // Revenue breakdown (30d)
    const recentTips = tips.filter(t => (t.createdAt ?? 0) > thirtyDaysAgo);
    const recentTipsRevenue = recentTips.reduce((sum, t) => sum + (t.amount ?? 0), 0);
    const recentBrandRevenue = sponsorships
      .filter(s => s.status === "completed" && (s.activatedAt ?? 0) > thirtyDaysAgo)
      .reduce((sum, s) => sum + (s.creatorPayout ?? 0), 0);

    // Top supporters
    const tipperMap: Record<string, number> = {};
    for (const tip of recentTips) {
      if (tip.tipperId) {
        const key = tip.tipperId as string;
        tipperMap[key] = (tipperMap[key] || 0) + (tip.amount ?? 0);
      }
    }
    const topSorted = Object.entries(tipperMap)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5);

    const topSupporters = await Promise.all(
      topSorted.map(async ([tipperId, totalAmount], i) => {
        const tipper = await ctx.db
          .query("users")
          .withIndex("by_userId", (q: any) => q.eq("userId", tipperId))
          .unique();
        // Also try direct get
        let name = tipper?.name;
        let image = tipper?.image;
        if (!tipper) {
          try {
            const directUser = await ctx.db.get(tipperId as any) as any;
            name = directUser?.name;
            image = directUser?.image;
          } catch {
            // ignore
          }
        }
        return { rank: i + 1, name: name ?? "Supporter", image: image ?? null, totalAmount };
      })
    );

    // Brand performance score (0-100)
    const totalOffers = sponsorships.length;
    const acceptedOffers = sponsorships.filter(s => s.status === "approved" || s.status === "completed").length;
    const brandPerformanceScore = totalOffers > 0
      ? Math.round((acceptedOffers / totalOffers) * 100)
      : 0;

    // Stream retention (simplified: avg duration / 60 min baseline)
    const avgDuration = recentStreams.length > 0
      ? recentStreams.reduce((sum, s) => sum + (s.durationMinutes ?? 0), 0) / recentStreams.length
      : 0;

    return {
      ...basicAnalytics,
      avgConcurrentViewers30d: avgViewers,
      streamRetention: Math.round(avgDuration),
      topSupporters,
      brandPerformanceScore,
      revenueBreakdown30d: {
        tips: recentTipsRevenue,
        subscriptions: subRevenue,
        brands: recentBrandRevenue,
        total: recentTipsRevenue + subRevenue + recentBrandRevenue,
      },
      streamsLast30d: recentStreams.length,
      avgStreamDuration: Math.round(avgDuration),
    };
  },
});

// ─── Creator Tier Status ───
export const getCreatorTierStatus = query({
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

    const isPro = user.isCreatorPro === true && (user.creatorProExpiresAt ?? 0) > Date.now();
    const isApproved = user.isCreatorApproved === true;

    // Check subscriber count for auto-unlock
    const subs = await ctx.db
      .query("subscriptions")
      .withIndex("by_creator", (q: any) => q.eq("creatorId", user._id))
      .collect();
    const activeSubs = subs.filter(s => s.status === "active" && (s.expiresAt ?? 0) > Date.now());
    const hasEnoughSubs = activeSubs.length >= 10;

    // Determine effective tier
    let tier: "starter" | "approved" | "pro" = "starter";
    let maxDailyMinutes = 120; // 2 hours default
    let maxResolution = "720p";
    let unlimitedStreaming = false;

    if (isPro || isApproved || user.isVerified || hasEnoughSubs) {
      tier = isPro ? "pro" : "approved";
      maxDailyMinutes = 1440; // 24h
      maxResolution = "1080p";
      unlimitedStreaming = true;
    }

    const today = new Date().toISOString().split("T")[0];
    const usedToday = user.dailyStreamMinutesDate === today
      ? (user.dailyStreamMinutesUsed || 0)
      : 0;

    // Low viewer warning check
    const streams = await ctx.db
      .query("streams")
      .withIndex("by_creator", (q: any) => q.eq("creatorId", user._id))
      .collect();
    const recentStreams = streams.filter(s => s.status === "ended").slice(-5);
    const avgViewers = recentStreams.length > 0
      ? recentStreams.reduce((sum, s) => sum + (s.viewerCount ?? 0), 0) / recentStreams.length
      : 0;
    const lowViewerWarning = !unlimitedStreaming && recentStreams.length >= 5 && avgViewers < 3;

    return {
      tier,
      maxDailyMinutes,
      usedTodayMinutes: usedToday,
      remainingMinutes: Math.max(0, maxDailyMinutes - usedToday),
      maxResolution,
      unlimitedStreaming,
      canStream: usedToday < maxDailyMinutes,
      lowViewerWarning,
      avgRecentViewers: Math.round(avgViewers * 10) / 10,
      activeSubscribers: activeSubs.length,
      upgradeRequirements: !unlimitedStreaming ? {
        subscribersNeeded: Math.max(0, 10 - activeSubs.length),
        orCreatorPro: true,
        orAdminVerified: true,
      } : null,
    };
  },
});
