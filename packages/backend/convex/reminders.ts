import { mutation, query, internalQuery } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";

export const toggle = mutation({
  args: { creatorId: v.id("users") },
  handler: async (ctx, args) => {
    let identity;
    try {
      identity = await auth.getAuthUser(ctx);
    } catch {
      throw new Error("Not authenticated");
    }
    if (!identity) throw new Error("Not authenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) throw new Error("User not found");

    const existing = await ctx.db
      .query("streamReminders")
      .withIndex("by_user_and_creator", (q) =>
        q.eq("userId", user._id).eq("creatorId", args.creatorId)
      )
      .unique();

    if (existing) {
      await ctx.db.delete(existing._id);
      return false; // Reminder removed
    } else {
      await ctx.db.insert("streamReminders", {
        userId: user._id,
        creatorId: args.creatorId,
        createdAt: Date.now(),
      });
      return true; // Reminder set
    }
  },
});

export const isSet = query({
  args: { creatorId: v.id("users") },
  handler: async (ctx, args) => {
    let identity;
    try {
      identity = await auth.getAuthUser(ctx);
    } catch {
      return false;
    }
    if (!identity) return false;

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) return false;

    const existing = await ctx.db
      .query("streamReminders")
      .withIndex("by_user_and_creator", (q) =>
        q.eq("userId", user._id).eq("creatorId", args.creatorId)
      )
      .unique();

    return !!existing;
  },
});

export const getUsersWithReminders = internalQuery({
  args: { creatorId: v.id("users") },
  handler: async (ctx, args) => {
    const reminders = await ctx.db
      .query("streamReminders")
      .withIndex("by_creator", (q) => q.eq("creatorId", args.creatorId))
      .collect();

    const users = await Promise.all(
      reminders.map(async (r) => {
        const user = r.userId ? await ctx.db.get(r.userId) : null;
        return user;
      })
    );

    return users.filter((u) => u && u.pushToken);
  },
});
