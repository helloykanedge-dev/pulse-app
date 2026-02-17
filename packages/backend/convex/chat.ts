import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";

// --- Mute User ---
export const muteUser = mutation({
  args: {
    streamId: v.id("streams"),
    targetUserId: v.id("users"),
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

    const stream = await ctx.db.get(args.streamId);
    if (!stream) throw new Error("Stream not found");

    // Only creator or admin can mute
    if (stream.creatorId !== user._id && user.role !== "admin") {
      throw new Error("Only the creator or admin can mute users");
    }

    // Insert a system message about the mute
    await ctx.db.insert("messages", {
      streamId: args.streamId,
      userId: user._id,
      content: `A user has been muted by the creator.`,
      type: "system",
      createdAt: Date.now(),
      isSubscriber: false,
      isMuted: false,
    });

    // Mark the user's recent messages as muted
    const targetMessages = await ctx.db
      .query("messages")
      .withIndex("by_stream", (q) => q.eq("streamId", args.streamId))
      .order("desc")
      .take(200);

    for (const msg of targetMessages) {
      if (msg.userId === args.targetUserId) {
        await ctx.db.patch(msg._id, { isMuted: true });
      }
    }

    return null;
  },
});

export const sendMessage = mutation({
  args: {
    streamId: v.id("streams"),
    content: v.string(),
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

    const stream = await ctx.db.get(args.streamId);
    if (!stream) throw new Error("Stream not found");

    // Enforce "Follow to chat" rule for everyone except creator
    if (stream.creatorId !== user._id) {
      // Check if user was muted in this stream
      const recentMutedMsg = await ctx.db
        .query("messages")
        .withIndex("by_stream", (q) => q.eq("streamId", args.streamId))
        .order("desc")
        .take(200);
      
      const wasMuted = recentMutedMsg.some((m) => m.userId === user._id && m.isMuted === true);
      if (wasMuted) {
        throw new Error("You are muted in this stream");
      }

      const isFollowing = await ctx.db
        .query("follows")
        .withIndex("by_follower_and_creator", (q) =>
          q.eq("followerId", user._id).eq("creatorId", stream.creatorId)
        )
        .first();

      if (!isFollowing) {
        throw new Error("Must follow to chat");
      }

      // Enforce slow mode
      if (stream.slowMode) {
        const interval = (stream.slowModeInterval || 5) * 1000;
        const recentMessages = await ctx.db
          .query("messages")
          .withIndex("by_stream", (q) => q.eq("streamId", args.streamId))
          .order("desc")
          .take(20);
        
        const lastMessage = recentMessages.find((m) => m.userId === user._id && m.type !== "system");
        if (lastMessage && lastMessage.createdAt && (Date.now() - lastMessage.createdAt) < interval) {
          throw new Error(`Slow mode is on. Wait ${Math.ceil((interval - (Date.now() - lastMessage.createdAt)) / 1000)}s`);
        }
      }

      if (stream.chatMode === "subscribers") {
        const isSubscribed = await ctx.db
          .query("subscriptions")
          .withIndex("by_subscriber_and_creator", (q) =>
            q.eq("subscriberId", user._id).eq("creatorId", stream.creatorId)
          )
          .first();
        
        const isActiveSubscriber = isSubscribed && isSubscribed.status === "active" && (isSubscribed.expiresAt ?? 0) > Date.now();
        
        if (!isActiveSubscriber) {
          throw new Error("Subscribers-only chat");
        }
      }
    }

    await ctx.db.insert("messages", {
      streamId: args.streamId,
      userId: user._id,
      content: args.content,
      type: "text",
      createdAt: Date.now(),
      isSubscriber: false,
      isMuted: false,
    });

    return null;
  },
});

export const sendReaction = mutation({
  args: {
    streamId: v.id("streams"),
    reaction: v.string(),
    isPremium: v.boolean(),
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

    const stream = await ctx.db.get(args.streamId);
    if (!stream) throw new Error("Stream not found");

    // Creator can always react
    if (stream.creatorId !== user._id) {
      // Check follow status (required for basic reactions)
      const isFollowing = await ctx.db
        .query("follows")
        .withIndex("by_follower_and_creator", (q) =>
          q.eq("followerId", user._id).eq("creatorId", stream.creatorId)
        )
        .first();

      if (!isFollowing) {
        throw new Error("Must follow to react");
      }

      // Check subscription status (required for premium reactions)
      if (args.isPremium) {
        const isSubscribed = await ctx.db
          .query("subscriptions")
          .withIndex("by_subscriber_and_creator", (q) =>
            q.eq("subscriberId", user._id).eq("creatorId", stream.creatorId)
          )
          .first();
        
        const isActiveSubscriber = isSubscribed && isSubscribed.status === "active" && (isSubscribed.expiresAt ?? 0) > Date.now();
        
        if (!isActiveSubscriber) {
          throw new Error("Subscribers-only reaction");
        }
      }
    }

    await ctx.db.insert("messages", {
      streamId: args.streamId,
      userId: user._id,
      content: args.reaction,
      type: "reaction",
      createdAt: Date.now(),
      isSubscriber: args.isPremium,
      isMuted: false,
    });

    return null;
  },
});

// --- Pulse Pack Words (Subscriber/Creator Only) ---
const PULSE_PACKS = [
  "PULSE🔥", "LETSGOOOO", "W STREAM", "NAHHH💀", "GOAT🐐",
  "EZ CLAP", "SHEESH", "NO CAP", "FIRE🔥", "BASED",
  "MASSIVE W", "DOWN BAD", "VIBES✨", "LFGGG", "HYPE🎯",
];

export const getMemes = query({
  args: { creatorId: v.optional(v.id("users")) },
  returns: v.any(),
  handler: async (ctx, args) => {
    const pulsePack = [...PULSE_PACKS];
    const creatorPack: string[] = [];

    if (args.creatorId) {
      // Legacy memeWords (stream-submitted)
      const custom = await ctx.db
        .query("memeWords")
        .withIndex("by_creator_and_approved", (q) =>
          q.eq("creatorId", args.creatorId!).eq("approved", true)
        )
        .collect();
      for (const m of custom) {
        if (!pulsePack.includes(m.word)) pulsePack.push(m.word);
      }

      // New creator custom memes
      const creatorMemes = await ctx.db
        .query("creatorMemes")
        .withIndex("by_creator", (q) => q.eq("creatorId", args.creatorId!))
        .collect();
      for (const m of creatorMemes) {
        creatorPack.push(m.text);
      }
    }

    return { pulsePack, creatorPack };
  },
});

export const sendMeme = mutation({
  args: {
    streamId: v.id("streams"),
    meme: v.string(),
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

    const stream = await ctx.db.get(args.streamId);
    if (!stream) throw new Error("Stream not found");

    const isCreator = stream.creatorId === user._id;

    if (!isCreator) {
      // Must follow
      const isFollowing = await ctx.db
        .query("follows")
        .withIndex("by_follower_and_creator", (q) =>
          q.eq("followerId", user._id).eq("creatorId", stream.creatorId)
        )
        .first();

      if (!isFollowing) {
        throw new Error("Must follow to send Pulse Packs");
      }

      // Must be subscriber
      const sub = await ctx.db
        .query("subscriptions")
        .withIndex("by_subscriber_and_creator", (q) =>
          q.eq("subscriberId", user._id).eq("creatorId", stream.creatorId!)
        )
        .unique();

      const isActiveSubscriber = !!sub && sub.status === "active" && (sub.expiresAt ?? 0) > Date.now();
      if (!isActiveSubscriber) {
        throw new Error("Subscribe to send Pulse Packs");
      }
    }

    // Validate it's a real Pulse Pack
    const customMemes = await ctx.db
      .query("memeWords")
      .withIndex("by_creator_and_approved", (q) =>
        q.eq("creatorId", stream.creatorId!).eq("approved", true)
      )
      .collect();
    const creatorMemes = await ctx.db
      .query("creatorMemes")
      .withIndex("by_creator", (q) => q.eq("creatorId", stream.creatorId!))
      .collect();
    const allPacks = [
      ...PULSE_PACKS,
      ...customMemes.map((m) => m.word),
      ...creatorMemes.map((m) => m.text),
    ];
    if (!allPacks.includes(args.meme)) {
      throw new Error("Invalid Pulse Pack");
    }

    await ctx.db.insert("messages", {
      streamId: args.streamId,
      userId: user._id,
      content: args.meme,
      type: "meme",
      createdAt: Date.now(),
      isSubscriber: true,
      isMuted: false,
    });

    return null;
  },
});

export const listMessages = query({
  args: { streamId: v.id("streams") },
  returns: v.array(v.any()),
  handler: async (ctx, args) => {
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_stream", (q) => q.eq("streamId", args.streamId))
      .order("desc")
      .take(50);

    const stream = await ctx.db.get(args.streamId);
    if (!stream) return [];

    // Calculate top gifter for this stream
    const allTips = await ctx.db
      .query("tips")
      .withIndex("by_stream", (q) => q.eq("streamId", args.streamId))
      .collect();

    const tipsByUser: Record<string, number> = {};
    for (const tip of allTips) {
      const key = tip.tipperId as unknown as string;
      tipsByUser[key] = (tipsByUser[key] || 0) + (tip.amount || 0);
    }
    
    let topGifterId: string | null = null;
    let topGifterAmount = 0;
    for (const [uid, amount] of Object.entries(tipsByUser)) {
      if (amount > topGifterAmount) {
        topGifterAmount = amount;
        topGifterId = uid;
      }
    }

    const messagesWithUser = await Promise.all(
      messages
        .filter((m) => m.isMuted !== true) // Hide muted messages
        .map(async (msg) => {
          const user = msg.userId ? await ctx.db.get(msg.userId) : null;
          let isSubscriber = false;
          let isCreator = false;
          let isTopGifter = false;
          let subTier: string | null = null;

          if (user && stream.creatorId) {
            isCreator = user._id === stream.creatorId;
            isTopGifter = topGifterId === (user._id as string) && topGifterAmount > 0;
            if (isCreator) {
              isSubscriber = true;
            } else {
              const sub = await ctx.db
                .query("subscriptions")
                .withIndex("by_subscriber_and_creator", (q) =>
                  q.eq("subscriberId", user._id).eq("creatorId", stream.creatorId!)
                )
                .unique();
              isSubscriber = !!sub && sub.status === "active" && (sub.expiresAt ?? 0) > Date.now();
              if (isSubscriber && sub) {
                subTier = sub.tier || "core_monthly";
              }
            }
          }

          return {
            ...msg,
            user: user ? {
              _id: user._id,
              name: user.name,
              image: user.image,
              isVerified: user.isVerified,
              isBrandEligible: user.isBrandEligible,
              isSubscriber,
              isCreator,
              isTopGifter,
              subTier,
            } : null,
          };
        })
    );

    return messagesWithUser;
  },
});
