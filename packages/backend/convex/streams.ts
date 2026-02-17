import { query, mutation, internalMutation, internalQuery } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";
import { internal } from "./_generated/api";

export const create = mutation({
  args: {
    title: v.string(),
    category: v.string(),
    isMembersOnly: v.boolean(),
    chatMode: v.optional(v.union(v.literal("public"), v.literal("followers"), v.literal("subscribers"), v.literal("emoji_only"))),
    slowMode: v.optional(v.boolean()),
    tipGoal: v.optional(v.number()),
    playbackId: v.optional(v.string()),
    rtmpUrl: v.optional(v.string()),
    streamKey: v.optional(v.string()),
    muxLiveStreamId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Unauthenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) throw new Error("User not found");

    const streamId = await ctx.db.insert("streams", {
      creatorId: user._id,
      title: args.title,
      category: args.category,
      status: "starting",
      chatMode: args.chatMode,
      slowMode: args.slowMode,
      startedAt: Date.now(),
      playbackId: args.playbackId,
      rtmpUrl: args.rtmpUrl,
      streamKey: args.streamKey,
      muxLiveStreamId: args.muxLiveStreamId,
      type: args.isMembersOnly ? "members_only" : "public",
      viewerCount: 0,
      tipGoal: args.tipGoal,
    });

    // Notify followers
    const followers = await ctx.db
      .query("follows")
      .withIndex("by_creator", (q) => q.eq("creatorId", user._id))
      .collect();
    
    for (const follow of followers) {
      await ctx.db.insert("notifications", {
        userId: follow.followerId,
        type: "stream_live",
        title: `${user.name} is going LIVE!`,
        body: args.title,
        data: { streamId },
        isRead: false,
        createdAt: Date.now(),
      });
    }

    return streamId;
  },
});

export const internalCreate = internalMutation({
  args: {
    userId: v.id("users"),
    title: v.string(),
    category: v.string(),
    isMembersOnly: v.boolean(),
    chatMode: v.union(v.literal("public"), v.literal("followers"), v.literal("subscribers"), v.literal("emoji_only")),
    playbackId: v.string(),
    rtmpUrl: v.string(),
    streamKey: v.string(),
    muxLiveStreamId: v.string(),
  },
  handler: async (ctx, args) => {
    const streamId = await ctx.db.insert("streams", {
      creatorId: args.userId,
      title: args.title,
      category: args.category,
      status: "starting",
      chatMode: args.chatMode,
      startedAt: Date.now(),
      playbackId: args.playbackId,
      rtmpUrl: args.rtmpUrl,
      streamKey: args.streamKey,
      muxLiveStreamId: args.muxLiveStreamId,
      type: args.isMembersOnly ? "members_only" : "public",
      viewerCount: 0,
    });
    return streamId;
  },
});

export const end = mutation({
  args: { streamId: v.id("streams") },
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
    if (stream.creatorId !== user._id && user.role !== "admin") throw new Error("Not authorized");

    const now = Date.now();
    const durationMinutes = stream.startedAt
      ? Math.floor((now - (stream.startedAt as number)) / (1000 * 60))
      : 0;

    await ctx.db.patch(args.streamId, {
      status: "ended",
      endedAt: now,
      durationMinutes,
    });

    // Update creator daily + lifetime streaming minutes
    if (stream.creatorId) {
      const creator = await ctx.db.get(stream.creatorId);
      if (creator) {
        const today = new Date().toISOString().split("T")[0];
        const usedToday = creator.dailyStreamMinutesDate === today
          ? (creator.dailyStreamMinutesUsed || 0)
          : 0;

        await ctx.db.patch(stream.creatorId, {
          dailyStreamMinutesUsed: usedToday + durationMinutes,
          dailyStreamMinutesDate: today,
          totalLifetimeStreamMinutes: (creator.totalLifetimeStreamMinutes || 0) + durationMinutes,
        });
      }
    }
  },
});

export const listByCategory = query({
  args: {
    category: v.string(),
  },
  handler: async (ctx, args) => {
    const liveStreams = await ctx.db
      .query("streams")
      .withIndex("by_category_status_startedAt", (q) => 
        q.eq("category", args.category).eq("status", "live")
      )
      .order("desc")
      .collect();

    const startingStreams = await ctx.db
      .query("streams")
      .withIndex("by_category_status_startedAt", (q) => 
        q.eq("category", args.category).eq("status", "starting")
      )
      .order("desc")
      .collect();

    const streams = [...liveStreams, ...startingStreams];

    return await Promise.all(
      streams.map(async (stream) => {
        const creator = stream.creatorId ? await ctx.db.get(stream.creatorId) : null;
        const { streamKey, rtmpUrl, ...safeStream } = stream;
        return { ...safeStream, creator };
      })
    );
  },
});

export const listLive = query({
  args: {},
  handler: async (ctx) => {
    const liveStreams = await ctx.db
      .query("streams")
      .withIndex("by_status_startedAt", (q) => q.eq("status", "live"))
      .order("desc")
      .collect();

    const startingStreams = await ctx.db
      .query("streams")
      .withIndex("by_status_startedAt", (q) => q.eq("status", "starting"))
      .order("desc")
      .collect();

    const streams = [...liveStreams, ...startingStreams];

    return await Promise.all(
      streams.map(async (stream) => {
        const creator = stream.creatorId ? await ctx.db.get(stream.creatorId) : null;
        const { streamKey, rtmpUrl, ...safeStream } = stream;
        return { ...safeStream, creator };
      })
    );
  },
});

// Trending: Always returns live streams sorted by most real-time viewers (highest first)
export const listTrending = query({
  args: {},
  handler: async (ctx) => {
    const liveStreams = await ctx.db
      .query("streams")
      .withIndex("by_status_startedAt", (q) => q.eq("status", "live"))
      .collect();

    const startingStreams = await ctx.db
      .query("streams")
      .withIndex("by_status_startedAt", (q) => q.eq("status", "starting"))
      .collect();

    const streams = [...liveStreams, ...startingStreams];

    // Compute real-time viewer count from streamViewers table for each stream
    const now = Date.now();
    const staleThreshold = 60 * 1000; // 60s
    const streamsWithViewers = await Promise.all(
      streams.map(async (stream) => {
        const viewers = await ctx.db
          .query("streamViewers")
          .withIndex("by_stream", (q) => q.eq("streamId", stream._id))
          .collect();
        const activeViewers = viewers.filter(
          (v) => !v.lastHeartbeat || now - v.lastHeartbeat < staleThreshold
        );
        const creator = stream.creatorId ? await ctx.db.get(stream.creatorId) : null;
        const { streamKey, rtmpUrl, ...safeStream } = stream;
        return {
          ...safeStream,
          creator,
          liveViewerCount: activeViewers.length,
        };
      })
    );

    // Sort by live viewer count descending, take top 10
    streamsWithViewers.sort((a, b) => b.liveViewerCount - a.liveViewerCount);
    return streamsWithViewers.slice(0, 10);
  },
});

export const listUpcoming = query({
  args: {},
  returns: v.any(),
  handler: async () => {
    // Scheduling removed — return empty array for backwards compatibility
    return [];
  },
});

export const listByCreator = query({
  args: { creatorId: v.id("users") },
  handler: async (ctx, args) => {
    const streams = await ctx.db
      .query("streams")
      .withIndex("by_creator", (q) => q.eq("creatorId", args.creatorId))
      .order("desc")
      .collect();

    return streams.map((stream) => {
      const { streamKey, rtmpUrl, ...safeStream } = stream;
      return safeStream;
    });
  },
});

export const get = query({
  args: { streamId: v.id("streams") },
  handler: async (ctx, args) => {
    const stream = await ctx.db.get(args.streamId);
    if (!stream) return null;
    
    let identity = null;
    try {
      identity = await auth.getAuthUser(ctx);
    } catch (e) {
      // Ignore auth errors in public query
    }
    
    let isCreator = false;
    let isSubscriber = false;
    let isAdmin = false;
    
    if (identity) {
      const user = await ctx.db
        .query("users")
        .withIndex("by_userId", (q) => q.eq("userId", identity._id))
        .unique();
      
      if (user) {
        isCreator = user._id === stream.creatorId;
        isAdmin = user.role === "admin";

        if (!isCreator && stream.creatorId) {
          const sub = await ctx.db
            .query("subscriptions")
            .withIndex("by_subscriber_and_creator", (q) =>
              q.eq("subscriberId", user._id).eq("creatorId", stream.creatorId!)
            )
            .unique();
          isSubscriber = !!sub && sub.status === "active" && (sub.expiresAt ?? 0) > Date.now();
        }
      }
    }

    const creator = stream.creatorId ? await ctx.db.get(stream.creatorId) : null;
    
    // Fetch active sponsorships if any
    let pinnedSponsorship = null;
    if (stream.pinnedSponsorshipId) {
      pinnedSponsorship = await ctx.db.get(stream.pinnedSponsorshipId);
    }
    
    let overlaySponsorship = null;
    if (stream.overlaySponsorshipId) {
      overlaySponsorship = await ctx.db.get(stream.overlaySponsorshipId);
    }

    // Redact sensitive info if not creator
    const streamData = { ...stream };
    if (!isCreator) {
      delete streamData.streamKey;
      delete streamData.rtmpUrl; // Optional: hide RTMP URL too if desired
    }

    // Redact playbackId for members-only streams if not authorized
    if (stream.type === "members_only" && !isCreator && !isSubscriber && !isAdmin) {
      delete streamData.playbackId;
    }

    return {
      ...streamData,
      creator,
      pinnedSponsorship,
      overlaySponsorship,
      creatorName: creator?.name ?? null,
      creatorImage: creator?.image ?? null,
      creatorVerified: creator?.isVerified ?? false,
      hdSubsOnly: stream.hdSubsOnly ?? false,
    };
  },
});

export const setPinnedSponsorship = mutation({
  args: { streamId: v.id("streams"), sponsorshipId: v.optional(v.id("sponsorships")) },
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
    if (stream.creatorId !== user._id) throw new Error("Not authorized");

    await ctx.db.patch(args.streamId, { pinnedSponsorshipId: args.sponsorshipId });
  },
});

export const setOverlaySponsorship = mutation({
  args: { streamId: v.id("streams"), sponsorshipId: v.optional(v.id("sponsorships")) },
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
    if (stream.creatorId !== user._id) throw new Error("Not authorized");

    await ctx.db.patch(args.streamId, { overlaySponsorshipId: args.sponsorshipId });
  },
});

export const updateStatus = mutation({
  args: {
    streamId: v.id("streams"),
    status: v.union(v.literal("live"), v.literal("ended"), v.literal("starting")),
  },
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Unauthenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) throw new Error("User not found");

    const stream = await ctx.db.get(args.streamId);
    if (!stream || stream.creatorId !== user._id) {
      throw new Error("Unauthorized");
    }

    await ctx.db.patch(args.streamId, {
      status: args.status,
      ...(args.status === "live" ? { startedAt: Date.now() } : {}),
      ...(args.status === "ended" ? { endedAt: Date.now() } : {}),
    });

    if (args.status === "live" && stream.status !== "live") {
       // Notify followers
       const followers = await ctx.db
         .query("follows")
         .withIndex("by_creator", (q) => q.eq("creatorId", user._id))
         .collect();
       
       for (const follow of followers) {
         await ctx.db.insert("notifications", {
           userId: follow.followerId,
           type: "stream_live",
           title: `${user.name} is LIVE!`,
           body: stream.title,
           data: { streamId: args.streamId },
           isRead: false,
           createdAt: Date.now(),
         });
       }
    }
  },
});

export const updateGoals = mutation({
  args: {
    streamId: v.id("streams"),
    tipGoal: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Unauthenticated");

    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();

    if (!user) throw new Error("User not found");

    const stream = await ctx.db.get(args.streamId);
    if (!stream || stream.creatorId !== user._id) {
      throw new Error("Unauthorized");
    }

    await ctx.db.patch(args.streamId, {
      tipGoal: args.tipGoal,
    });
  },
});

export const updatePlaybackId = internalMutation({
  args: {
    streamId: v.id("streams"),
    playbackId: v.string(),
    streamKey: v.string(),
    rtmpUrl: v.string(),
    muxLiveStreamId: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.streamId, {
      playbackId: args.playbackId,
      streamKey: args.streamKey,
      rtmpUrl: args.rtmpUrl,
      muxLiveStreamId: args.muxLiveStreamId,
    });
  },
});

export const updateChatSettings = mutation({
  args: {
    streamId: v.id("streams"),
    chatMode: v.optional(v.union(v.literal("public"), v.literal("followers"), v.literal("subscribers"), v.literal("emoji_only"))),
    slowMode: v.optional(v.boolean()),
    slowModeInterval: v.optional(v.number()), // seconds
  },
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
    if (stream.creatorId !== user._id) throw new Error("Unauthorized");

    await ctx.db.patch(args.streamId, {
      chatMode: args.chatMode ?? stream.chatMode,
      slowMode: args.slowMode ?? stream.slowMode,
      slowModeInterval: args.slowModeInterval ?? stream.slowModeInterval,
    });
  },
});

// Mark stream as trending (admin only)
export const setTrending = mutation({
  args: {
    streamId: v.id("streams"),
    isTrending: v.boolean(),
  },
  handler: async (ctx, args) => {
    const identity = await auth.getAuthUser(ctx);
    if (!identity) throw new Error("Unauthenticated");
    const user = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", identity._id))
      .unique();
    if (!user || user.role !== "admin") throw new Error("Unauthorized");

    await ctx.db.patch(args.streamId, { isTrending: args.isTrending });
  },
});

export const getStreamById = internalQuery({
  args: { streamId: v.id("streams") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.streamId);
  },
});

// Set stream to "live" from webhook (by Mux Live Stream ID)
export const internalSetLiveByMuxId = internalMutation({
  args: { muxLiveStreamId: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const stream = await ctx.db
      .query("streams")
      .withIndex("by_muxLiveStreamId", (q) => q.eq("muxLiveStreamId", args.muxLiveStreamId))
      .first();
    if (!stream) return null;
    if (stream.status === "starting" || stream.status === "upcoming") {
      await ctx.db.patch(stream._id, { status: "live", startedAt: Date.now() });

      // Notify followers
      if (stream.creatorId) {
        const creator = await ctx.db.get(stream.creatorId);
        const followers = await ctx.db
          .query("follows")
          .withIndex("by_creator", (q) => q.eq("creatorId", stream.creatorId!))
          .collect();
        for (const follow of followers) {
          await ctx.db.insert("notifications", {
            userId: follow.followerId,
            type: "stream_live",
            title: `${creator?.name || "Creator"} is LIVE!`,
            body: stream.title || "Watch now",
            data: { streamId: stream._id },
            isRead: false,
            createdAt: Date.now(),
          });
        }

        // Auto-activate any approved brand sponsorships for this stream
        await ctx.scheduler.runAfter(0, internal.promotions.activateApprovedForStream, {
          creatorId: stream.creatorId,
          streamId: stream._id,
        });
      }
    }
    return null;
  },
});

// Set stream to "ended" from webhook (by Mux Live Stream ID)
export const internalSetEndedByMuxId = internalMutation({
  args: { muxLiveStreamId: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const stream = await ctx.db
      .query("streams")
      .withIndex("by_muxLiveStreamId", (q) => q.eq("muxLiveStreamId", args.muxLiveStreamId))
      .first();
    if (!stream) return null;
    if (stream.status === "live" || stream.status === "starting") {
      await ctx.db.patch(stream._id, { status: "ended", endedAt: Date.now() });
    }
    return null;
  },
});

// Viewer presence: join (or heartbeat)
export const joinStream = mutation({
  args: {
    streamId: v.id("streams"),
    visitorId: v.string(), // unique per device — authenticated userId or random UUID
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const stream = await ctx.db.get(args.streamId);
    if (!stream) return null;

    const now = Date.now();

    // Try to get authenticated user for enrichment
    let userId: string | undefined;
    try {
      const identity = await auth.getAuthUser(ctx);
      if (identity) {
        const user = await ctx.db
          .query("users")
          .withIndex("by_userId", (q) => q.eq("userId", identity._id))
          .unique();
        if (user) userId = user._id;
      }
    } catch {
      // anonymous viewer — that's fine
    }

    // Check if visitor already present
    const existing = await ctx.db
      .query("streamViewers")
      .withIndex("by_stream_and_visitor", (q) =>
        q.eq("streamId", args.streamId).eq("visitorId", args.visitorId)
      )
      .first();

    if (existing) {
      // Just update heartbeat
      await ctx.db.patch(existing._id, { lastHeartbeat: now });
      return null;
    }

    // New visitor
    await ctx.db.insert("streamViewers", {
      streamId: args.streamId,
      visitorId: args.visitorId,
      userId,
      joinedAt: now,
      lastHeartbeat: now,
    });

    return null;
  },
});

// Viewer presence: leave
export const leaveStream = mutation({
  args: {
    streamId: v.id("streams"),
    visitorId: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("streamViewers")
      .withIndex("by_stream_and_visitor", (q) =>
        q.eq("streamId", args.streamId).eq("visitorId", args.visitorId)
      )
      .first();

    if (existing) {
      await ctx.db.delete(existing._id);
    }
    return null;
  },
});

// Real-time viewer count (only counts fresh heartbeats within last 60s)
export const getViewerCount = query({
  args: { streamId: v.id("streams") },
  returns: v.number(),
  handler: async (ctx, args) => {
    const viewers = await ctx.db
      .query("streamViewers")
      .withIndex("by_stream", (q) => q.eq("streamId", args.streamId))
      .collect();
    const cutoff = Date.now() - 60_000; // 60s stale threshold
    return viewers.filter((v) => (v.lastHeartbeat ?? v.joinedAt) > cutoff).length;
  },
});

// Internal: cleanup stale viewer records (heartbeat older than 60s)
export const cleanupStaleViewers = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const cutoff = Date.now() - 60_000;
    // Get all live streams
    const liveStreams = await ctx.db
      .query("streams")
      .withIndex("by_status", (q) => q.eq("status", "live"))
      .collect();

    for (const stream of liveStreams) {
      const viewers = await ctx.db
        .query("streamViewers")
        .withIndex("by_stream", (q) => q.eq("streamId", stream._id))
        .collect();

      for (const viewer of viewers) {
        if ((viewer.lastHeartbeat ?? viewer.joinedAt) < cutoff) {
          await ctx.db.delete(viewer._id);
        }
      }
    }
    return null;
  },
});

export const recordTip = mutation({
  args: {
    streamId: v.id("streams"),
    amount: v.number(),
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
    const stream = await ctx.db.get(args.streamId);
    if (!stream) throw new Error("Stream not found");
    // Send tip message in chat
    await ctx.db.insert("messages", {
      streamId: args.streamId,
      userId: user._id,
      content: `💰 tipped $${args.amount}!`,
      type: "tip",
      createdAt: Date.now(),
      isSubscriber: false,
      isMuted: false,
    });
    return null;
  },
});

// ── Infra Safety: Check stream health and issue warnings ──

export const checkStreamHealth = mutation({
  args: { streamId: v.id("streams") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const stream = await ctx.db.get(args.streamId);
    if (!stream || stream.status === "ended" || !stream.creatorId) return null;

    const now = Date.now();
    const startedAt = stream.startedAt as number;
    if (!startedAt) return null;
    const durationMinutes = Math.floor((now - startedAt) / (1000 * 60));
    const viewerCount = stream.viewerCount ?? 0;

    // Rule 1: Stream exceeds 4 hours with less than 3 viewers → warning
    if (durationMinutes > 240 && viewerCount < 3) {
      await ctx.db.insert("infraWarnings", {
        streamId: args.streamId,
        creatorId: stream.creatorId,
        type: "low_viewers_long_stream",
        message: `Your stream has been live for ${Math.floor(durationMinutes / 60)}h with only ${viewerCount} viewer(s). Consider wrapping up or promoting your stream.`,
        severity: "warning",
        acknowledged: false,
        createdAt: now,
      });
    }

    // Rule 2: No viewers for an extended period → suggest end
    if (viewerCount === 0 && durationMinutes > 10) {
      await ctx.db.insert("infraWarnings", {
        streamId: args.streamId,
        creatorId: stream.creatorId,
        type: "no_viewers",
        message: "No viewers for over 10 minutes. Want to end the stream to save bandwidth?",
        severity: "info",
        acknowledged: false,
        createdAt: now,
      });
    }

    return null;
  },
});

export const getInfraWarnings = query({
  args: { streamId: v.id("streams") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("infraWarnings")
      .withIndex("by_stream", (q) => q.eq("streamId", args.streamId))
      .collect();
  },
});

export const acknowledgeWarning = mutation({
  args: { warningId: v.id("infraWarnings") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await ctx.db.patch(args.warningId, { acknowledged: true });
    return null;
  },
});

// Check daily streaming limit for a creator (non-approved creators: 240 min/day)
export const getStreamingLimit = query({
  args: { creatorId: v.id("users") },
  handler: async (ctx, args) => {
    const creator = await ctx.db.get(args.creatorId);
    if (!creator) return null;

    const isApproved = creator.isCreatorApproved === true;
    const dailyLimitMinutes = isApproved ? 1440 : 240; // Approved: 24h, Non-approved: 4h

    const today = new Date().toISOString().split("T")[0];
    const usedToday = creator.dailyStreamMinutesDate === today
      ? (creator.dailyStreamMinutesUsed || 0)
      : 0;

    return {
      dailyLimitMinutes,
      usedTodayMinutes: usedToday,
      remainingMinutes: Math.max(0, dailyLimitMinutes - usedToday),
      isApproved,
      canStream: usedToday < dailyLimitMinutes,
    };
  },
});

export const toggleHdSubsOnly = mutation({
  args: {
    streamId: v.id("streams"),
    hdSubsOnly: v.boolean(),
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
    const stream = await ctx.db.get(args.streamId);
    if (!stream) throw new Error("Stream not found");
    if (stream.creatorId !== user._id) throw new Error("Not authorized");
    await ctx.db.patch(args.streamId, { hdSubsOnly: args.hdSubsOnly });
    return null;
  },
});
