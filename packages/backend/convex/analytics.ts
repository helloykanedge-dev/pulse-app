import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";

// ─── Track an analytics event ───
export const track = mutation({
  args: {
    event: v.string(),
    data: v.optional(v.any()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    let userId = undefined;
    try {
      const identity = await auth.getAuthUser(ctx);
      if (identity) {
        const user = await ctx.db
          .query("users")
          .withIndex("by_userId", (q: any) => q.eq("userId", identity._id))
          .unique();
        if (user) userId = user._id;
      }
    } catch {
      // Anonymous tracking ok
    }

    await ctx.db.insert("analyticsEvents", {
      event: args.event,
      userId,
      data: args.data,
      createdAt: Date.now(),
    });
    return null;
  },
});

// ─── Get event count for admin dashboard ───
export const getEventCounts = query({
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
    if (!user || user.role !== "admin") return null;

    const allEvents = await ctx.db.query("analyticsEvents").collect();
    const last30d = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const recent = allEvents.filter(e => e.createdAt > last30d);

    const counts: Record<string, number> = {};
    for (const e of recent) {
      counts[e.event] = (counts[e.event] || 0) + 1;
    }

    return {
      total: recent.length,
      byEvent: counts,
    };
  },
});

// ─── Admin: Platform Revenue Summary ───
export const getPlatformRevenue = query({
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
    if (!user || user.role !== "admin") return null;

    // Brand subscriptions revenue
    const brandSubs = await ctx.db
      .query("brandSubscriptions")
      .withIndex("by_status", (q: any) => q.eq("status", "active"))
      .collect();
    const brandSubRevenue = brandSubs.reduce((sum, s) => sum + s.priceMonthly, 0);

    // Creator Pro revenue
    const creatorSubs = await ctx.db
      .query("creatorSubscriptions")
      .withIndex("by_status", (q: any) => q.eq("status", "active"))
      .collect();
    const creatorSubRevenue = creatorSubs.reduce((sum, s) => sum + s.priceMonthly, 0);

    // Commission revenue from escrow
    const escrows = await ctx.db
      .query("escrowTransactions")
      .withIndex("by_status", (q: any) => q.eq("status", "released"))
      .collect();
    const commissionRevenue = escrows.reduce((sum, e) => sum + e.platformCommission, 0);

    return {
      brandSubscriptions: {
        count: brandSubs.length,
        monthlyRevenue: brandSubRevenue,
      },
      creatorPro: {
        count: creatorSubs.length,
        monthlyRevenue: creatorSubRevenue,
      },
      commissions: {
        totalDeals: escrows.length,
        totalRevenue: commissionRevenue,
      },
      totalMonthlyRevenue: brandSubRevenue + creatorSubRevenue + commissionRevenue,
    };
  },
});
