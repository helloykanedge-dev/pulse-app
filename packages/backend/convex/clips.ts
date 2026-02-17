import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";

export const create = mutation({
  args: {
    streamId: v.id("streams"),
    title: v.string(),
    url: v.string(),
    duration: v.optional(v.number()),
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

    // Check if user is subscriber or creator
    const isCreator = stream.creatorId === user._id;
    let isSubscriber = false;

    if (!isCreator) {
      const sub = await ctx.db
        .query("subscriptions")
        .withIndex("by_subscriber_and_creator", (q) =>
          q.eq("subscriberId", user._id).eq("creatorId", stream.creatorId)
        )
        .unique();
      isSubscriber = !!sub && sub.status === "active" && (sub.expiresAt ?? 0) > Date.now();
    }

    if (!isCreator && !isSubscriber) throw new Error("Only subscribers can clip");

    await ctx.db.insert("clips", {
      streamId: args.streamId,
      creatorId: stream.creatorId,
      clipperId: user._id,
      title: args.title,
      url: args.url,
      views: 0,
      createdAt: Date.now(),
    });
  },
});

export const listByCreator = query({
  args: { creatorId: v.id("users") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("clips")
      .withIndex("by_creator", (q) => q.eq("creatorId", args.creatorId))
      .collect();
  },
});

export const get = query({
  args: { clipId: v.id("clips") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.clipId);
  },
});
