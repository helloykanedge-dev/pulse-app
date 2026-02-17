import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";
import { internal } from "./_generated/api";

export const sendTip = mutation({
  args: {
    streamId: v.id("streams"),
    amount: v.number(), // In cents
    message: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) throw new Error("User not found");

    const stream = await ctx.db.get(args.streamId);
    if (!stream) throw new Error("Stream not found");

    // Check if user is follower or subscriber
    const isCreator = stream.creatorId === user._id;
    let isFollower = false;
    let isSubscriber = false;

    if (!isCreator) {
      const follow = await ctx.db
        .query("follows")
        .withIndex("by_follower_and_creator", (q) =>
          q.eq("followerId", user._id).eq("creatorId", stream.creatorId)
        )
        .unique();
      isFollower = !!follow;

      const sub = await ctx.db
        .query("subscriptions")
        .withIndex("by_subscriber_and_creator", (q) =>
          q.eq("subscriberId", user._id).eq("creatorId", stream.creatorId)
        )
        .unique();
      isSubscriber = !!sub && sub.status === "active" && (sub.expiresAt ?? 0) > Date.now();
    }

    if (!isCreator && !isFollower && !isSubscriber) {
      throw new Error("Only followers and subscribers can tip");
    }

    if (args.amount < 1000) {
      throw new Error("Minimum tip amount is $10");
    }

    // Record the tip
    await ctx.db.insert("tips", {
      tipperId: user._id,
      creatorId: stream.creatorId,
      streamId: args.streamId,
      amount: args.amount,
      message: args.message,
      createdAt: Date.now(),
    });

    // Notify creator
    await ctx.db.insert("notifications", {
      userId: stream.creatorId,
      type: "tip_received",
      title: "New Tip!",
      body: `You received a tip of $${args.amount / 100}!`,
      data: { streamId: args.streamId },
      isRead: false,
      createdAt: Date.now(),
    });

    // Add a system message to the chat
    await ctx.db.insert("messages", {
      streamId: args.streamId,
      userId: user._id,
      content: `💰 Tipped $${args.amount / 100}!`,
      type: "system",
      createdAt: Date.now(),
    });

    // Update supporter rankings
    if (stream.creatorId) {
      const existingRanking = await ctx.db
        .query("supporterRankings")
        .withIndex("by_creator_user", (q) =>
          q.eq("creatorId", stream.creatorId!).eq("userId", user._id as string)
        )
        .first();
      if (existingRanking) {
        await ctx.db.patch(existingRanking._id, {
          totalAmount: (existingRanking.totalAmount ?? 0) + args.amount,
          tipsCount: (existingRanking.tipsCount ?? 0) + 1,
          lastSupportedAt: Date.now(),
        });
      } else {
        await ctx.db.insert("supporterRankings", {
          creatorId: stream.creatorId!,
          userId: user._id as string,
          totalAmount: args.amount,
          tipsCount: 1,
          subsCount: 0,
          lastSupportedAt: Date.now(),
          period: "alltime",
        });
      }

      // Update support goal
      const supportGoal = await ctx.db
        .query("supportGoals")
        .withIndex("by_creator", (q) => q.eq("creatorId", stream.creatorId!))
        .first();
      if (supportGoal) {
        await ctx.db.patch(supportGoal._id, {
          currentAmount: (supportGoal.currentAmount ?? 0) + args.amount,
        });
      }
    }
  },
});

export const getStreamTotal = query({
  args: { streamId: v.id("streams") },
  handler: async (ctx, args) => {
    const tips = await ctx.db
      .query("tips")
      .withIndex("by_stream", (q) => q.eq("streamId", args.streamId))
      .collect();

    const total = tips.reduce((sum, tip) => sum + (tip.amount ?? 0), 0);
    return total;
  },
});
