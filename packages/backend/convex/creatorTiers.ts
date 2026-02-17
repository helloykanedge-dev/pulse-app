import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";

// Streaming tier limits
const TIER_LIMITS = {
  starter: {
    maxDailyMinutes: 120, // 2 hours
    maxResolution: "720p",
    label: "Starter",
  },
  approved: {
    maxDailyMinutes: 360, // 6 hours
    maxResolution: "1080p",
    label: "Approved",
  },
  pro: {
    maxDailyMinutes: 99999, // Unlimited
    maxResolution: "1080p",
    label: "Pro (Unlimited)",
  },
};

// ─── Get creator's tier info ─────────────────────────────────────

export const getCreatorTierInfo = query({
  args: { creatorId: v.optional(v.id("users")) },
  returns: v.any(),
  handler: async (ctx, args) => {
    let userId = args.creatorId;

    // If no creatorId, use authenticated user
    if (!userId) {
      let identity;
      try {
        identity = await auth.getAuthUser(ctx);
      } catch {
        return null;
      }
      if (!identity) return null;

      const user = await ctx.db
        .query("users")
        .withIndex("by_userId", (q) => q.eq("userId", identity._id))
        .unique();
      if (!user) return null;
      userId = user._id;
    }

    const creator = await ctx.db.get(userId);
    if (!creator) return null;

    const tier = (creator.creatorTier as keyof typeof TIER_LIMITS) || "starter";
    const limits = TIER_LIMITS[tier] || TIER_LIMITS.starter;

    // Check if they qualify for upgrade
    const activeSubs = await ctx.db
      .query("subscriptions")
      .withIndex("by_creator", (q) => q.eq("creatorId", userId!))
      .collect();
    const activeSubCount = activeSubs.filter(
      (s) => s.status === "active" && (s.expiresAt ?? 0) > Date.now()
    ).length;

    const isCreatorPro = !!creator.isCreatorPro && (creator.creatorProExpiresAt ?? 0) > Date.now();
    const isAdminVerified = !!creator.isCreatorApproved;

    // Auto-qualify for unlimited
    const qualifiesForUnlimited =
      activeSubCount >= 10 || isCreatorPro || isAdminVerified;

    // Check daily usage
    const today = new Date().toISOString().slice(0, 10);
    const dailyUsed =
      creator.dailyStreamMinutesDate === today
        ? creator.dailyStreamMinutesUsed ?? 0
        : 0;

    const effectiveTier = qualifiesForUnlimited ? "pro" : tier;
    const effectiveLimits = TIER_LIMITS[effectiveTier] || TIER_LIMITS.starter;

    return {
      tier: effectiveTier,
      label: effectiveLimits.label,
      maxDailyMinutes: effectiveLimits.maxDailyMinutes,
      maxResolution: effectiveLimits.maxResolution,
      dailyMinutesUsed: dailyUsed,
      dailyMinutesRemaining: Math.max(0, effectiveLimits.maxDailyMinutes - dailyUsed),
      activeSubscribers: activeSubCount,
      isCreatorPro,
      isAdminVerified,
      qualifiesForUnlimited,
      // Upgrade hints
      subsNeededForUnlimited: Math.max(0, 10 - activeSubCount),
    };
  },
});

// ─── Check stream limit warning ──────────────────────────────────

export const checkStreamLimitWarning = query({
  args: { creatorId: v.id("users") },
  returns: v.any(),
  handler: async (ctx, args) => {
    const creator = await ctx.db.get(args.creatorId);
    if (!creator) return null;

    // Check if they've had 5+ streams with avg viewers < 3
    const recentStreams = await ctx.db
      .query("streams")
      .withIndex("by_creator", (q) => q.eq("creatorId", args.creatorId))
      .order("desc")
      .take(5);

    const completedStreams = recentStreams.filter(
      (s) => s.status === "ended" || s.status === "offline"
    );

    if (completedStreams.length >= 5) {
      const avgViewers =
        completedStreams.reduce((sum, s) => sum + (s.viewerCount ?? 0), 0) /
        completedStreams.length;

      if (avgViewers < 3) {
        return {
          type: "low_engagement",
          message:
            "Your average viewers are below 3 across your last 5 streams. Consider improving content or promotion to maintain streaming privileges.",
          severity: "warning",
        };
      }
    }

    // Check daily limit proximity
    const today = new Date().toISOString().slice(0, 10);
    if (creator.dailyStreamMinutesDate === today) {
      const used = creator.dailyStreamMinutesUsed ?? 0;
      const max = creator.maxDailyStreamMinutes ?? 120;
      if (used >= max * 0.9) {
        return {
          type: "time_limit",
          message: `You've used ${Math.round(used)} of your ${max} daily streaming minutes.`,
          severity: "warning",
        };
      }
    }

    return null;
  },
});

// ─── Record stream minutes ───────────────────────────────────────

export const recordStreamMinutes = mutation({
  args: {
    creatorId: v.id("users"),
    minutes: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const creator = await ctx.db.get(args.creatorId);
    if (!creator) return null;

    const today = new Date().toISOString().slice(0, 10);
    const currentUsed =
      creator.dailyStreamMinutesDate === today
        ? (creator.dailyStreamMinutesUsed ?? 0)
        : 0;

    await ctx.db.patch(args.creatorId, {
      dailyStreamMinutesUsed: currentUsed + args.minutes,
      dailyStreamMinutesDate: today,
      totalLifetimeStreamMinutes:
        (creator.totalLifetimeStreamMinutes ?? 0) + args.minutes,
    });

    // Check if limit exceeded → log warning
    const tier = (creator.creatorTier as keyof typeof TIER_LIMITS) || "starter";
    const maxMinutes = TIER_LIMITS[tier]?.maxDailyMinutes ?? 120;

    if (currentUsed + args.minutes >= maxMinutes) {
      await ctx.db.insert("analyticsEvents", {
        event: "stream_limit_warning",
        userId: args.creatorId,
        data: { tier, minutesUsed: currentUsed + args.minutes, maxMinutes },
        createdAt: Date.now(),
      });
    }

    return null;
  },
});

// ─── Admin: Set creator tier ─────────────────────────────────────

export const setCreatorTier = mutation({
  args: {
    creatorId: v.id("users"),
    tier: v.string(), // "starter" | "approved" | "pro"
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const adminUser = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();
    if (!adminUser || adminUser.role !== "admin") throw new Error("Admin only");

    await ctx.db.patch(args.creatorId, {
      creatorTier: args.tier,
    });

    return null;
  },
});
