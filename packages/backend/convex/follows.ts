import { query, mutation, internalQuery } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";

export const follow = mutation({
  args: { creatorId: v.id("users") },
  handler: async (ctx, args) => {
    let identity;
    try {
      identity = await auth.getAuthUser(ctx);
    } catch {
      throw new Error("Please sign in to follow creators");
    }
    if (!identity) throw new Error("Please sign in to follow creators");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) {
      // User record may not have been created yet (race condition with trigger)
      // or was deleted — return silently instead of crashing
      return;
    }

    const existing = await ctx.db
      .query("follows")
      .withIndex("by_follower_and_creator", (q) =>
        q.eq("followerId", user._id).eq("creatorId", args.creatorId)
      )
      .unique();

    if (existing) return;

    await ctx.db.insert("follows", {
      followerId: user._id,
      creatorId: args.creatorId,
      streak: 1,
      longestStreak: 1,
      lastWatchedAt: Date.now(),
    });

    // Update counts
    const creator = await ctx.db.get(args.creatorId);
    if (creator) {
      await ctx.db.patch(args.creatorId, {
        followersCount: (creator.followersCount || 0) + 1,
      });
    }
    await ctx.db.patch(user._id, {
      followingCount: (user.followingCount || 0) + 1,
    });
  },
});

export const unfollow = mutation({
  args: { creatorId: v.id("users") },
  handler: async (ctx, args) => {
    let identity;
    try {
      identity = await auth.getAuthUser(ctx);
    } catch {
      throw new Error("Please sign in");
    }
    if (!identity) throw new Error("Please sign in");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) return;

    const existing = await ctx.db
      .query("follows")
      .withIndex("by_follower_and_creator", (q) =>
        q.eq("followerId", user._id).eq("creatorId", args.creatorId)
      )
      .unique();

    if (!existing) return;

    await ctx.db.delete(existing._id);

    // Update counts
    const creator = await ctx.db.get(args.creatorId);
    if (creator) {
      await ctx.db.patch(args.creatorId, {
        followersCount: Math.max(0, (creator.followersCount || 0) - 1),
      });
    }
    await ctx.db.patch(user._id, {
      followingCount: Math.max(0, (user.followingCount || 0) - 1),
    });
  },
});

export const isFollowing = query({
  args: { creatorId: v.id("users") },
  handler: async (ctx, args) => {
    try {
      const identity = await auth.getAuthUser(ctx);
      if (!identity) return { following: false, streak: 0 };

      const user = await ctx.db
        .query("users")
        .withIndex("by_userId", (q) => q.eq("userId", identity._id))
        .unique();

      if (!user) return { following: false, streak: 0 };

      const existing = await ctx.db
        .query("follows")
        .withIndex("by_follower_and_creator", (q) =>
          q.eq("followerId", user._id).eq("creatorId", args.creatorId)
        )
        .unique();

      return {
        following: !!existing,
        streak: existing?.streak || 0,
        longestStreak: existing?.longestStreak || 0,
      };
    } catch (error) {
      return { following: false, streak: 0 };
    }
  },
});

export const getFollowers = internalQuery({
  args: { creatorId: v.id("users") },
  handler: async (ctx, args) => {
    const follows = await ctx.db
      .query("follows")
      .withIndex("by_creator", (q) => q.eq("creatorId", args.creatorId))
      .collect();

    const followers = await Promise.all(
      follows.map(async (f) => {
        const user = f.followerId ? await ctx.db.get(f.followerId) : null;
        return user;
      })
    );

    return followers.filter((u) => u !== null);
  },
});
