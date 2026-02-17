import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";

export const subscribe = mutation({
  args: { creatorId: v.id("users"), tier: v.string() },
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) throw new Error("User not found");

    const existing = await ctx.db
      .query("subscriptions")
      .withIndex("by_subscriber_and_creator", (q) =>
        q.eq("subscriberId", user._id).eq("creatorId", args.creatorId)
      )
      .unique();

    if (existing) {
      // Update existing subscription (upgrade/downgrade/renew)
      await ctx.db.patch(existing._id, {
        status: "active",
        tier: args.tier,
        expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000, // 30 days from now
      });
    } else {
      // Check founder badge eligibility — first 100 subscribers per creator
      let founderBadgeNumber: number | undefined = undefined;
      const allCreatorSubs = await ctx.db
        .query("subscriptions")
        .withIndex("by_creator", (q) => q.eq("creatorId", args.creatorId))
        .collect();
      const totalEverSubscribed = allCreatorSubs.length;
      if (totalEverSubscribed < 100) {
        founderBadgeNumber = totalEverSubscribed + 1;
      }

      // Create new subscription
      await ctx.db.insert("subscriptions", {
        subscriberId: user._id,
        creatorId: args.creatorId,
        status: "active",
        tier: args.tier,
        expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000, // 30 days
        founderBadgeNumber,
      });

      // Update supporter rankings
      const subAmountCents = args.tier === "pro_monthly" ? 999 : 499;
      const existingRanking = await ctx.db
        .query("supporterRankings")
        .withIndex("by_creator_user", (q) =>
          q.eq("creatorId", args.creatorId).eq("userId", user._id as string)
        )
        .first();
      if (existingRanking) {
        await ctx.db.patch(existingRanking._id, {
          totalAmount: (existingRanking.totalAmount ?? 0) + subAmountCents,
          subsCount: (existingRanking.subsCount ?? 0) + 1,
          lastSupportedAt: Date.now(),
        });
      } else {
        await ctx.db.insert("supporterRankings", {
          creatorId: args.creatorId,
          userId: user._id as string,
          totalAmount: subAmountCents,
          subsCount: 1,
          tipsCount: 0,
          lastSupportedAt: Date.now(),
          period: "alltime",
        });
      }

      // Update support goal progress
      const supportGoal = await ctx.db
        .query("supportGoals")
        .withIndex("by_creator", (q) => q.eq("creatorId", args.creatorId))
        .first();
      if (supportGoal) {
        await ctx.db.patch(supportGoal._id, {
          currentAmount: (supportGoal.currentAmount ?? 0) + subAmountCents,
        });
      }

      // Track founder badge analytics
      if (founderBadgeNumber) {
        await ctx.db.insert("analyticsEvents", {
          event: "founder_badge_earned",
          userId: user._id,
          data: { creatorId: args.creatorId, badgeNumber: founderBadgeNumber },
          createdAt: Date.now(),
        });
      }

      // Notify creator about new subscriber
      const badgeLabel = founderBadgeNumber ? ` (Founder #${founderBadgeNumber})` : "";
      await ctx.db.insert("notifications", {
        userId: args.creatorId,
        type: "new_subscriber",
        title: "New Subscriber!",
        body: `${user.name || "Someone"} subscribed to you (${args.tier})${badgeLabel}`,
        isRead: false,
        createdAt: Date.now(),
        data: { subscriberId: user._id },
      });
    }

    // Find active stream for this creator to post celebration
    const activeStream = await ctx.db
      .query("streams")
      .withIndex("by_creator", (q) => q.eq("creatorId", args.creatorId))
      .order("desc")
      .first();

    if (activeStream && (activeStream.status === "live" || activeStream.status === "starting")) {
      const tierLabel = args.tier === "pro_monthly" ? "Pulse Pro" : "Pulse Supporter";
      await ctx.db.insert("messages", {
        streamId: activeStream._id,
        userId: user._id,
        content: `🔥 ${user.name || "Someone"} just joined as a ${tierLabel}!`,
        type: "sub_celebration",
        tier: args.tier === "pro_monthly" ? "pro" : "core",
        isSubscriber: true,
        isMuted: false,
        createdAt: Date.now(),
      });
    }
  },
});

export const unsubscribe = mutation({
  args: { creatorId: v.id("users") },
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) throw new Error("User not found");

    const existing = await ctx.db
      .query("subscriptions")
      .withIndex("by_subscriber_and_creator", (q) =>
        q.eq("subscriberId", user._id).eq("creatorId", args.creatorId)
      )
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        status: "cancelled",
      });
    }
  },
});

export const checkSubscription = query({
  args: { creatorId: v.id("users") },
  handler: async (ctx, args) => {
    let identity;
    try {
      identity = await auth.getAuthUser(ctx);
    } catch {
      return { isSubscribed: false };
    }
    if (!identity) return { isSubscribed: false };

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) return { isSubscribed: false };

    const sub = await ctx.db
      .query("subscriptions")
      .withIndex("by_subscriber_and_creator", (q) =>
        q.eq("subscriberId", user._id).eq("creatorId", args.creatorId)
      )
      .unique();

    if (sub && sub.status === "active" && (sub.expiresAt ?? 0) > Date.now()) {
      return { isSubscribed: true, expiresAt: sub.expiresAt, tier: sub.tier || "core_monthly" };
    }

    return { isSubscribed: false, tier: null };
  },
});

export const countSubscribers = query({
  args: { creatorId: v.id("users") },
  handler: async (ctx, args) => {
    const subs = await ctx.db
      .query("subscriptions")
      .withIndex("by_creator", (q) => q.eq("creatorId", args.creatorId))
      .collect();
    
    return subs.filter(s => s.status === "active" && (s.expiresAt ?? 0) > Date.now()).length;
  },
});

// Alias for countSubscribers
export const getSubscriberCount = query({
  args: { creatorId: v.id("users") },
  handler: async (ctx, args) => {
    const subs = await ctx.db
      .query("subscriptions")
      .withIndex("by_creator", (q) => q.eq("creatorId", args.creatorId))
      .collect();
    
    return subs.filter(s => s.status === "active" && (s.expiresAt ?? 0) > Date.now()).length;
  },
});

export const getCreatorTotal = query({
  args: { creatorId: v.id("users") },
  handler: async (ctx, args) => {
    const subs = await ctx.db
      .query("subscriptions")
      .withIndex("by_creator", (q) => q.eq("creatorId", args.creatorId))
      .collect();
    
    return subs.filter(s => s.status === "active" && (s.expiresAt ?? 0) > Date.now()).length;
  },
});

export const listSubscribers = query({
  args: {},
  handler: async (ctx) => {
    let identity;
    try {
      identity = await auth.getAuthUser(ctx);
    } catch {
      return [];
    }
    if (!identity) return [];

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) return [];

    const subs = await ctx.db
      .query("subscriptions")
      .withIndex("by_creator", (q) => q.eq("creatorId", user._id))
      .collect();

    const activeSubs = subs.filter(s => s.status === "active" && (s.expiresAt ?? 0) > Date.now());

    return await Promise.all(
      activeSubs.map(async (sub) => {
        const subscriber = sub.subscriberId ? await ctx.db.get(sub.subscriberId) : null;
        return {
          ...sub,
          subscriber,
        };
      })
    );
  },
});

// Get top supporters for a creator (monthly tips + sub status)
export const getTopSupporters = query({
  args: { creatorId: v.id("users"), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const limit = args.limit || 5;
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;

    // Get tips from last 30 days for this creator
    const tips = await ctx.db
      .query("tips")
      .withIndex("by_creator", (q) => q.eq("creatorId", args.creatorId))
      .collect();

    const recentTips = tips.filter((t) => (t.createdAt ?? 0) > thirtyDaysAgo);

    // Aggregate tips by tipper
    const tipperMap: Record<string, number> = {};
    for (const tip of recentTips) {
      if (tip.tipperId) {
        const key = tip.tipperId as string;
        tipperMap[key] = (tipperMap[key] || 0) + (tip.amount ?? 0);
      }
    }

    // Sort by total tipped
    const sorted = Object.entries(tipperMap)
      .sort(([, a], [, b]) => b - a)
      .slice(0, limit);

    // Fetch user info and founder badge
    const supporters = await Promise.all(
      sorted.map(async ([userId, totalTipped], index) => {
        const user = await ctx.db
          .query("users")
          .withIndex("by_userId", (q) => q.eq("userId", userId))
          .unique();
        const sub = await ctx.db
          .query("subscriptions")
          .withIndex("by_subscriber_and_creator", (q) =>
            q.eq("subscriberId", userId as any).eq("creatorId", args.creatorId)
          )
          .unique();

        return {
          rank: index + 1,
          userId,
          name: user?.name || "Anonymous",
          image: user?.image || null,
          username: user?.username || null,
          totalTipped,
          isSubscriber: !!sub && sub.status === "active" && (sub.expiresAt ?? 0) > Date.now(),
          founderBadgeNumber: sub?.founderBadgeNumber || null,
          tier: sub?.tier || null,
        };
      })
    );

    return supporters;
  },
});

// Get founder badge for current user on a specific creator
export const getFounderBadge = query({
  args: { creatorId: v.id("users") },
  handler: async (ctx, args) => {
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

    const sub = await ctx.db
      .query("subscriptions")
      .withIndex("by_subscriber_and_creator", (q) =>
        q.eq("subscriberId", user._id).eq("creatorId", args.creatorId)
      )
      .unique();

    if (!sub) return null;

    return {
      founderBadgeNumber: sub.founderBadgeNumber || null,
      tier: sub.tier || null,
      isActive: sub.status === "active" && (sub.expiresAt ?? 0) > Date.now(),
    };
  },
});

export const getSupportGoalProgress = query({
  args: { creatorId: v.id("users") },
  returns: v.union(
    v.object({
      goal: v.number(),
      current: v.number(),
    }),
    v.null()
  ),
  handler: async (ctx, args) => {
    const creator = await ctx.db.get(args.creatorId);
    if (!creator || !creator.subscriberGoal) return null;
    const subs = await ctx.db
      .query("subscriptions")
      .withIndex("by_creator", (q) => q.eq("creatorId", args.creatorId))
      .collect();
    const activeSubs = subs.filter(
      (s) => s.status === "active" && (s.expiresAt ?? Infinity) > Date.now()
    );
    return { goal: creator.subscriberGoal, current: activeSubs.length };
  },
});
