import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";

// ─── Support Goal ────────────────────────────────────────────────

export const getSupportGoal = query({
  args: { creatorId: v.id("users") },
  returns: v.any(),
  handler: async (ctx, args) => {
    const goal = await ctx.db
      .query("supportGoals")
      .withIndex("by_creator", (q) => q.eq("creatorId", args.creatorId))
      .first();
    return goal || null;
  },
});

export const setSupportGoal = mutation({
  args: {
    goalAmount: v.number(), // in cents
    label: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();
    if (!user) throw new Error("User not found");

    const existing = await ctx.db
      .query("supportGoals")
      .withIndex("by_creator", (q) => q.eq("creatorId", user._id))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        goalAmount: args.goalAmount,
        label: args.label || existing.label,
      });
    } else {
      await ctx.db.insert("supportGoals", {
        creatorId: user._id,
        goalAmount: args.goalAmount,
        currentAmount: 0,
        label: args.label || "Monthly Support Goal",
        resetDate: Date.now() + 30 * 24 * 60 * 60 * 1000,
      });
    }

    // Track analytics
    await ctx.db.insert("analyticsEvents", {
      event: "support_goal_updated",
      userId: user._id,
      data: { goalAmount: args.goalAmount, label: args.label },
      createdAt: Date.now(),
    });

    return null;
  },
});

export const resetSupportGoal = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();
    if (!user) throw new Error("User not found");

    const goal = await ctx.db
      .query("supportGoals")
      .withIndex("by_creator", (q) => q.eq("creatorId", user._id))
      .first();

    if (goal) {
      await ctx.db.patch(goal._id, {
        currentAmount: 0,
        resetDate: Date.now() + 30 * 24 * 60 * 60 * 1000,
      });
    }

    return null;
  },
});

// ─── Supporter Rankings ──────────────────────────────────────────

export const getTopSupporters = query({
  args: { creatorId: v.id("users"), limit: v.optional(v.number()) },
  returns: v.any(),
  handler: async (ctx, args) => {
    const limit = args.limit || 5;

    // Get all supporter rankings for this creator
    const rankings = await ctx.db
      .query("supporterRankings")
      .withIndex("by_creator_amount", (q) => q.eq("creatorId", args.creatorId))
      .order("desc")
      .take(50);

    // Sort by totalAmount descending and take top N
    const sorted = rankings
      .sort((a, b) => (b.totalAmount ?? 0) - (a.totalAmount ?? 0))
      .slice(0, limit);

    // Enrich with user data
    const enriched = await Promise.all(
      sorted.map(async (r, idx) => {
        // userId is a string, try to find user by userId or by _id
        let userData: any = null;
        try {
          userData = await ctx.db.get(r.userId as any) as any;
        } catch {
          // If it's a string user ID, look up by userId
          userData = await ctx.db
            .query("users")
            .withIndex("by_userId", (q) => q.eq("userId", r.userId))
            .first();
        }

        // Check if founding supporter
        let founderBadge = null;
        try {
          const sub = await ctx.db
            .query("subscriptions")
            .withIndex("by_subscriber_and_creator", (q) =>
              q.eq("subscriberId", r.userId as any).eq("creatorId", args.creatorId)
            )
            .first();
          if (sub && (sub.founderBadgeNumber ?? 999) <= 100) {
            founderBadge = sub.founderBadgeNumber;
          }
        } catch {
          // ignore
        }

        return {
          rank: idx + 1,
          name: userData?.name || "Anonymous",
          image: userData?.image || null,
          username: userData?.username || null,
          totalAmount: r.totalAmount ?? 0,
          tipsCount: r.tipsCount ?? 0,
          subsCount: r.subsCount ?? 0,
          founderBadge,
        };
      })
    );

    return enriched;
  },
});

// ─── Stream Support Goal (for overlay) ───────────────────────────

export const getStreamSupportProgress = query({
  args: { creatorId: v.id("users") },
  returns: v.any(),
  handler: async (ctx, args) => {
    const goal = await ctx.db
      .query("supportGoals")
      .withIndex("by_creator", (q) => q.eq("creatorId", args.creatorId))
      .first();

    if (!goal) return null;

    const percent =
      goal.goalAmount > 0
        ? Math.min(100, Math.round(((goal.currentAmount ?? 0) / goal.goalAmount) * 100))
        : 0;

    return {
      goalAmount: goal.goalAmount,
      currentAmount: goal.currentAmount ?? 0,
      label: goal.label || "Monthly Goal",
      percent,
    };
  },
});
