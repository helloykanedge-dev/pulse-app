import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";

// ─── Community Posts ────────────────────────────────────────────────

export const createPost = mutation({
  args: {
    creatorId: v.id("users"),
    type: v.union(v.literal("text"), v.literal("poll"), v.literal("image"), v.literal("announcement")),
    content: v.string(),
    imageUrl: v.optional(v.string()),
    pollOptions: v.optional(v.array(v.string())),
    isPinned: v.optional(v.boolean()),
  },
  returns: v.id("communityPosts"),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Unauthenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();
    if (!user) throw new Error("User not found");

    // Only the creator themselves can post
    if (user._id !== args.creatorId) throw new Error("Only the creator can post");

    const postId = await ctx.db.insert("communityPosts", {
      creatorId: args.creatorId,
      authorId: user._id,
      type: args.type,
      content: args.content,
      imageUrl: args.imageUrl,
      pollOptions: args.pollOptions,
      pollVotes: args.pollOptions ? args.pollOptions.map(() => 0) : undefined,
      isPinned: args.isPinned ?? false,
      likesCount: 0,
      commentsCount: 0,
      createdAt: Date.now(),
    });
    return postId;
  },
});

export const getPosts = query({
  args: {
    creatorId: v.id("users"),
    limit: v.optional(v.number()),
  },
  returns: v.array(v.any()),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    const limit = args.limit ?? 50;

    // Get pinned first, then others by creation time
    const pinned = await ctx.db
      .query("communityPosts")
      .withIndex("by_creator_and_pinned", (q) =>
        q.eq("creatorId", args.creatorId).eq("isPinned", true)
      )
      .order("desc")
      .collect();

    const regular = await ctx.db
      .query("communityPosts")
      .withIndex("by_creator", (q) => q.eq("creatorId", args.creatorId))
      .order("desc")
      .take(limit);

    // Check if current user is subscribed
    let isSubscribed = false;
    let currentUserId: string | null = null;
    if (identity) {
      const user = await ctx.db
        .query("users")
        .withIndex("by_userId", (q) => q.eq("userId", identity._id))
        .unique();
      if (user) {
        currentUserId = user._id;
        const sub = await ctx.db
          .query("subscriptions")
          .withIndex("by_subscriber_and_creator", (q) =>
            q.eq("subscriberId", user._id).eq("creatorId", args.creatorId)
          )
          .first();
        isSubscribed = !!sub && sub.status === "active";
      }
    }

    const isCreator = currentUserId === args.creatorId;

    // Merge and deduplicate
    const allPosts = [...pinned, ...regular.filter(r => !r.isPinned)];
    const deduplicated = allPosts.filter((p, i, arr) => arr.findIndex(x => x._id === p._id) === i);

    // Build results
    const results = [];
    for (const post of deduplicated) {
      let authorName: string | undefined;
      let authorImage: string | undefined;
      if (post.authorId) {
        const author = await ctx.db.get(post.authorId as any);
        if (author && "name" in author) {
          authorName = (author as any).name;
          authorImage = (author as any).image;
        }
      }
      results.push({
        ...post,
        type: post.type as "text" | "poll" | "image" | "announcement",
        authorName,
        authorImage,
        isSubscribed: isSubscribed || isCreator,
      });
    }
    return results;
  },
});

export const likePost = mutation({
  args: { postId: v.id("communityPosts") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Unauthenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();
    if (!user) throw new Error("User not found");

    const post = await ctx.db.get(args.postId);
    if (!post) throw new Error("Post not found");

    // Check subscription
    const sub = await ctx.db
      .query("subscriptions")
      .withIndex("by_subscriber_and_creator", (q) =>
        q.eq("subscriberId", user._id).eq("creatorId", post.creatorId)
      )
      .first();
    const isCreator = user._id === post.creatorId;
    if (!sub && !isCreator) throw new Error("Subscribe to interact");

    await ctx.db.patch(args.postId, { likesCount: (post.likesCount ?? 0) + 1 });
    return null;
  },
});

export const votePoll = mutation({
  args: { postId: v.id("communityPosts"), optionIndex: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Unauthenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();
    if (!user) throw new Error("User not found");

    const post = await ctx.db.get(args.postId);
    if (!post || post.type !== "poll" || !post.pollVotes) throw new Error("Invalid poll");

    // Check subscription
    const sub = await ctx.db
      .query("subscriptions")
      .withIndex("by_subscriber_and_creator", (q) =>
        q.eq("subscriberId", user._id).eq("creatorId", post.creatorId)
      )
      .first();
    const isCreator = user._id === post.creatorId;
    if (!sub && !isCreator) throw new Error("Subscribe to vote");

    if (args.optionIndex < 0 || args.optionIndex >= post.pollVotes.length) throw new Error("Invalid option");

    const newVotes = [...post.pollVotes];
    newVotes[args.optionIndex]++;
    await ctx.db.patch(args.postId, { pollVotes: newVotes });
    return null;
  },
});

export const togglePin = mutation({
  args: { postId: v.id("communityPosts") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Unauthenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();
    if (!user) throw new Error("User not found");

    const post = await ctx.db.get(args.postId);
    if (!post) throw new Error("Post not found");
    if (user._id !== post.creatorId) throw new Error("Only the creator can pin posts");

    await ctx.db.patch(args.postId, { isPinned: !post.isPinned });
    return null;
  },
});

// ─── Support Goal ────────────────────────────────────────────────

export const updateSupportGoal = mutation({
  args: {
    goalAmount: v.number(), // in cents
    goalLabel: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Unauthenticated");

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
        label: args.goalLabel,
      });
    } else {
      await ctx.db.insert("supportGoals", {
        creatorId: user._id,
        goalAmount: args.goalAmount,
        currentAmount: 0,
        label: args.goalLabel,
        resetDate: Date.now() + 30 * 24 * 60 * 60 * 1000,
      });
    }
    return null;
  },
});

export const getSupportGoal = query({
  args: { creatorId: v.id("users") },
  returns: v.union(
    v.object({
      goalAmount: v.number(),
      currentAmount: v.number(),
      label: v.optional(v.string()),
      percentage: v.number(),
    }),
    v.null(),
  ),
  handler: async (ctx, args) => {
    const goal = await ctx.db
      .query("supportGoals")
      .withIndex("by_creator", (q) => q.eq("creatorId", args.creatorId))
      .first();
    if (!goal) return null;
    return {
      goalAmount: goal.goalAmount,
      currentAmount: goal.currentAmount,
      label: goal.label,
      percentage: goal.goalAmount > 0 ? Math.min(100, Math.round((goal.currentAmount / goal.goalAmount) * 100)) : 0,
    };
  },
});

// ─── Founder Badge ──────────────────────────────────────────────

export const isFoundingSupporter = query({
  args: { creatorId: v.id("users") },
  returns: v.boolean(),
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) return false;

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();
    if (!user) return false;

    const sub = await ctx.db
      .query("subscriptions")
      .withIndex("by_subscriber_and_creator", (q) =>
        q.eq("subscriberId", user._id).eq("creatorId", args.creatorId)
      )
      .first();
    if (!sub) return false;
    return (sub.founderBadgeNumber ?? 999) <= 100;
  },
});

export const checkFounderBadge = query({
  args: { creatorId: v.id("users"), userId: v.id("users") },
  returns: v.object({
    isFounder: v.boolean(),
    orderIndex: v.union(v.number(), v.null()),
  }),
  handler: async (ctx, args) => {
    const sub = await ctx.db
      .query("subscriptions")
      .withIndex("by_subscriber_and_creator", (q) =>
        q.eq("subscriberId", args.userId).eq("creatorId", args.creatorId)
      )
      .first();
    if (!sub) return { isFounder: false, orderIndex: null };
    return {
      isFounder: (sub.founderBadgeNumber ?? 999) <= 100,
      orderIndex: sub.founderBadgeNumber ?? null,
    };
  },
});

// ─── Top Supporters ─────────────────────────────────────────────

export const getTopSupporters = query({
  args: { creatorId: v.id("users"), limit: v.optional(v.number()) },
  returns: v.array(v.object({
    userId: v.string(),
    name: v.optional(v.string()),
    image: v.optional(v.string()),
    totalAmount: v.number(),
    rank: v.number(),
    isFounder: v.boolean(),
  })),
  handler: async (ctx, args) => {
    const limit = args.limit ?? 10;

    const rankings = await ctx.db
      .query("supporterRankings")
      .withIndex("by_creator_amount", (q) => q.eq("creatorId", args.creatorId))
      .order("desc")
      .take(limit);

    const results = [];
    let rank = 1;
    for (const r of rankings) {
      // userId in supporterRankings is a string, lookup by querying users table
      const userData = await ctx.db
        .query("users")
        .withIndex("by_userId", (q) => q.eq("userId", r.userId))
        .first();

      // Check founder status
      let isFounder = false;
      if (userData) {
        const sub = await ctx.db
          .query("subscriptions")
          .withIndex("by_subscriber_and_creator", (q) =>
            q.eq("subscriberId", userData._id).eq("creatorId", args.creatorId)
          )
          .first();
        isFounder = (sub?.founderBadgeNumber ?? 999) <= 100;
      }

      results.push({
        userId: r.userId,
        name: userData?.name ?? undefined,
        image: userData?.image ?? undefined,
        totalAmount: r.totalAmount,
        rank: rank++,
        isFounder,
      });
    }
    return results;
  },
});
