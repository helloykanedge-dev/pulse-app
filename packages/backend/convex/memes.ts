import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";

// Get creator's custom memes
export const getCreatorMemes = query({
  args: { creatorId: v.id("users") },
  returns: v.any(),
  handler: async (ctx, args) => {
    return await ctx.db
      .query("creatorMemes")
      .withIndex("by_creator", (q: any) => q.eq("creatorId", args.creatorId))
      .collect();
  },
});

// Add a custom meme word
export const addMeme = mutation({
  args: {
    word: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");
    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q: any) => q.eq("userId", identity._id))
      .unique();
    if (!user) throw new Error("User not found");

    // Check max 10 memes
    const existing = await ctx.db
      .query("creatorMemes")
      .withIndex("by_creator", (q: any) => q.eq("creatorId", user._id))
      .collect();
    if (existing.length >= 10) throw new Error("Max 10 custom memes allowed");

    // Check for duplicates
    const duplicate = existing.find((m: any) => m.text === args.word.toUpperCase());
    if (duplicate) throw new Error("Meme already exists");

    await ctx.db.insert("creatorMemes", {
      creatorId: user._id,
      text: args.word.toUpperCase(),
      createdAt: Date.now(),
    });
    return null;
  },
});

// Delete a custom meme
export const deleteMeme = mutation({
  args: { memeId: v.id("creatorMemes") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");
    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q: any) => q.eq("userId", identity._id))
      .unique();
    if (!user) throw new Error("User not found");

    const meme = await ctx.db.get(args.memeId);
    if (!meme) throw new Error("Meme not found");
    if ((meme as any).creatorId !== user._id) throw new Error("Not your meme");

    await ctx.db.delete(args.memeId);
    return null;
  },
});

// Submit meme word from chat (for in-chat usage tracking)
export const submitMemeWord = mutation({
  args: {
    creatorId: v.id("users"),
    word: v.string(),
    streamId: v.id("streams"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("creatorMemes")
      .withIndex("by_creator", (q: any) => q.eq("creatorId", args.creatorId))
      .collect();
    const exists = existing.find((m: any) => m.text === args.word.toUpperCase());
    if (!exists) {
      const identity = await auth.getAuthUser(ctx);
      if (!identity) throw new Error("Not authenticated");
      const user = await ctx.db
        .query("users")
        .withIndex("by_userId", (q: any) => q.eq("userId", identity._id))
        .unique();
      if (!user) throw new Error("User not found");
      if (user._id !== args.creatorId) throw new Error("Only the creator can add memes");
      if (existing.length >= 10) throw new Error("Max 10 memes");
      await ctx.db.insert("creatorMemes", {
        creatorId: args.creatorId,
        text: args.word.toUpperCase(),
        createdAt: Date.now(),
      });
    }
    return null;
  },
});

// Get authenticated user's own memes
export const getMyMemes = query({
  args: {},
  returns: v.array(v.object({ _id: v.id("creatorMemes"), text: v.string(), createdAt: v.number() })),
  handler: async (ctx) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Not authenticated");
    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q: any) => q.eq("userId", identity._id))
      .unique();
    if (!user) throw new Error("User not found");

    const memes = await ctx.db
      .query("creatorMemes")
      .withIndex("by_creator", (q: any) => q.eq("creatorId", user._id))
      .collect();
    return memes.map((m: any) => ({
      _id: m._id,
      text: m.text,
      createdAt: m.createdAt,
    }));
  },
});
