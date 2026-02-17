import { query } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";

export const getCreatorEarnings = query({
  args: {},
  handler: async (ctx) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) return null;

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) return null;

    // Fetch tips
    const tips = await ctx.db
      .query("tips")
      .withIndex("by_creator", (q) => q.eq("creatorId", user._id))
      .collect();

    // Fetch sponsorships (completed/paid out)
    // Note: In a real app, we'd filter by paymentStatus = "paid_out"
    // For MVP, we'll count all approved sponsorships as earnings
    const sponsorships = await ctx.db
      .query("sponsorships")
      .withIndex("by_creator", (q) => q.eq("creatorId", user._id))
      .filter((q) => q.eq(q.field("status"), "approved") || q.eq(q.field("status"), "completed"))
      .collect();

    // Calculate totals
    const totalTips = tips.reduce((sum, tip) => sum + (tip.amount ?? 0), 0);
    const totalSponsorships = sponsorships.reduce((sum, s) => sum + (s.creatorPayout || (s.offerAmount ?? 0) * 0.8), 0); // Fallback to 80% if payout not set
    const totalEarnings = totalTips + totalSponsorships;

    // Calculate today/week/month
    const now = Date.now();
    const oneDay = 24 * 60 * 60 * 1000;
    const oneWeek = 7 * oneDay;
    const oneMonth = 30 * oneDay;

    const todayTips = tips.filter((t) => (t.createdAt ?? 0) > now - oneDay).reduce((sum, t) => sum + (t.amount ?? 0), 0);
    const weekTips = tips.filter((t) => (t.createdAt ?? 0) > now - oneWeek).reduce((sum, t) => sum + (t.amount ?? 0), 0);
    const monthTips = tips.filter((t) => (t.createdAt ?? 0) > now - oneMonth).reduce((sum, t) => sum + (t.amount ?? 0), 0);

    // Pending payouts (sponsorships approved but not paid out)
    // For MVP, let's assume "approved" means pending payout if not "completed"
    const pendingSponsorships = sponsorships.filter((s) => s.paymentStatus === "pending" || s.paymentStatus === "captured");
    const paidSponsorships = sponsorships.filter((s) => s.paymentStatus === "paid_out");

    const pendingPayout = pendingSponsorships.reduce((sum, s) => sum + (s.creatorPayout || (s.offerAmount ?? 0) * 0.8), 0);
    const paidPayout = paidSponsorships.reduce((sum, s) => sum + (s.creatorPayout || (s.offerAmount ?? 0) * 0.8), 0);

    return {
      totalEarnings,
      totalTips,
      totalSponsorships,
      today: todayTips, // Simplified for MVP (only tips for now)
      week: weekTips,
      month: monthTips,
      pendingPayout,
    };
  },
});
